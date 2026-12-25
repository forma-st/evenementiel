"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { assertDossierVisible } from "@/lib/permissions";
import { defaults, stageGear } from "@/lib/stage/load";
import { cleanData, cleanVisit, parsePhotos } from "@/lib/stage/types";
import { parseTechState } from "@/lib/sono";

export type SaveResult = { ok: true; rev: number } | { ok: false; conflict?: boolean; error: string };

/** Enregistre le plan. Refuse d'écraser une version plus récente faite par un collègue (sauf force). */
export async function saveStage(dossierId: string, rev: number, data: unknown, visit: unknown, force = false): Promise<SaveResult> {
  const u = await requireStaff();
  await assertDossierVisible(u, dossierId);
  const d = await db.dossier.findUnique({ where: { id: dossierId }, select: { id: true, eventType: true, guests: true, eventStart: true, eventEnd: true } });
  if (!d) return { ok: false, error: "Prestation introuvable." };
  const clean = JSON.stringify(cleanData(data, defaults(d, await stageGear(d))));
  const v = JSON.stringify(cleanVisit(visit));
  if (clean.length > 150_000) return { ok: false, error: "Plan trop volumineux." };
  await db.stagePlan.upsert({ where: { dossierId }, update: {}, create: { dossierId } });
  const r = await db.stagePlan.updateMany({ where: { dossierId, ...(force ? {} : { rev }) }, data: { data: clean, visit: v, updatedBy: u.name, rev: { increment: 1 } } });
  if (!r.count) {
    const p = await db.stagePlan.findUnique({ where: { dossierId }, select: { updatedBy: true } });
    return { ok: false, conflict: true, error: `${p?.updatedBy ?? "Un collègue"} a modifié ce plan entre-temps.` };
  }
  const p = await db.stagePlan.findUniqueOrThrow({ where: { dossierId }, select: { rev: true } });
  return { ok: true, rev: p.rev };
}

export async function captionPhoto(dossierId: string, photoId: string, caption: string) {
  const u = await requireStaff();
  await assertDossierVisible(u, dossierId);
  await db.$transaction(async (tx) => {
    const p = await tx.stagePlan.findUnique({ where: { dossierId }, select: { photos: true } });
    if (p) await tx.stagePlan.update({ where: { dossierId }, data: { photos: JSON.stringify(parsePhotos(p.photos).map((x) => (x.id === photoId ? { ...x, caption: caption.slice(0, 200) } : x))) } });
  });
  revalidatePath(`/prestations/${dossierId}/installation`);
}

/**
 * Transmet la configuration à l'assistant technique (/technique) : type, public, enceintes, caissons, projecteurs, DMX.
 * Les branchements, voies et cases déjà cochés sur place sont conservés.
 */
export async function sendToField(dossierId: string, raw: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const u = await requireStaff();
  await assertDossierVisible(u, dossierId);
  const d = await db.dossier.findUnique({ where: { id: dossierId }, select: { id: true, eventType: true, guests: true, eventStart: true, eventEnd: true, techState: true } });
  if (!d) return { ok: false, error: "Prestation introuvable." };
  const gear = await stageGear(d), s = cleanData(raw, defaults(d, gear));
  const st: Record<string, unknown> = { ...(parseTechState(d.techState) ?? {}), type: s.use, pers: s.guests <= 80 ? 80 : s.guests <= 200 ? 200 : s.guests <= 300 ? 300 : s.guests <= 400 ? 400 : 800, lieu: s.out ? "dehors" : "salle", console: s.use === "groupe" ? "x32" : "flow8", rappels: s.items.some((i) => i.kind === "rappel") ? "oui" : "non" };
  // l'assistant ne connaît que les fiches qui ont un rôle technique
  const known = new Set((await db.equipment.findMany({ where: { active: true, techRole: { not: null } }, select: { id: true } })).map((e) => e.id));
  const sel = gear.filter((g) => s.gear[g.id] && known.has(g.id));
  const top = sel.find((g) => g.role === "top"), subs = sel.filter((g) => g.role === "sub").sort((a, b) => s.gear[b.id] - s.gear[a.id]);
  if (top) { st.tops = `e${top.id}`; st.subs = subs[0] ? `e${subs[0].id}` : "none"; st.nsub = subs[0] ? Math.min(2, s.gear[subs[0].id]) : 1; }
  if (known.size) {
    const lights = sel.filter((g) => ["lyre", "wash", "par", "pix", "fog"].includes(g.role));
    st.lq = Object.fromEntries(lights.map((g) => [`e${g.id}`, s.gear[g.id]]));
    st.dmx = { ...((st.dmx as object | undefined) ?? {}), ...Object.fromEntries(lights.filter((g) => s.ch[g.id]).map((g) => [`e${g.id}`, s.ch[g.id]])) };
  }
  await db.dossier.update({ where: { id: dossierId }, data: { techState: JSON.stringify(st), techSavedAt: new Date() } });
  revalidatePath(`/prestations/${dossierId}`);
  return { ok: true };
}
