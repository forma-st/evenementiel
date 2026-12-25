"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { assertDossierVisible } from "@/lib/permissions";
import { defaults, stageGear } from "@/lib/stage/load";
import { cleanData, cleanVisit, parsePhotos } from "@/lib/stage/types";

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
