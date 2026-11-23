"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { assertDossierVisible } from "@/lib/permissions";
import { fromParis } from "@/lib/format";
import { INTERNAL_CLIENT } from "@/lib/presta";
import { parseGear } from "@/lib/gearPick";
import { nextReference } from "@/lib/reference";
import { buildPrepList } from "@/lib/prep";
import { syncPrestationEvent } from "@/lib/prestaSync";
import { equipmentAvailability } from "@/lib/equipment";
import { notify } from "@/lib/notify";

const s = (f: FormData, k: string, n = 300) => { const v = f.get(k); return v == null || String(v).trim() === "" ? null : String(v).trim().slice(0, n); };
const day = /^\d{4}-\d{2}-\d{2}$/, hm = /^\d{2}:\d{2}$/;
const deciders = async () => (await db.user.findMany({ where: { role: { in: ["ADMIN", "MANAGER"] }, active: true }, select: { id: true } })).map((u) => u.id);

/** Un membre demande du matériel (pour une prestation ou pour lui) : les responsables sont prévenus. */
export async function requestGear(_: unknown, f: FormData): Promise<{ error?: string }> {
  const u = await requireStaff();
  const sd = s(f, "startDate") ?? "", ed = s(f, "endDate") ?? "", st = s(f, "startTime") ?? "10:00", et = s(f, "endTime") ?? "18:00";
  if (!day.test(sd) || !day.test(ed) || !hm.test(st) || !hm.test(et)) return { error: "Indiquez les dates de sortie et de retour." };
  const start = fromParis(sd, st), end = fromParis(ed, et);
  if (end <= start) return { error: "Le retour doit être après la sortie." };
  const dossierId = s(f, "dossierId", 40);
  if (dossierId) await assertDossierVisible(u, dossierId);
  const picked = await parseGear(f, start, end, dossierId ?? "");
  if ("error" in picked) return { error: picked.error };
  if (!picked.items.length) return { error: "Choisissez au moins un matériel." };
  const r = await db.gearRequest.create({ data: { requesterId: u.id, dossierId, purpose: s(f, "purpose", 160), startDate: sd, startTime: st, endDate: ed, endTime: et, items: JSON.stringify(picked.items), notes: s(f, "notes", 2000) } });
  const units = picked.items.reduce((a, i) => a + i.qty, 0);
  await notify(await deciders(), { type: "TASK", title: `📨 ${u.name} demande du matériel (${units} unité${units > 1 ? "s" : ""})`, body: r.purpose ?? undefined, link: `/materiel#demandes` }, u.id);
  revalidatePath("/materiel");
  redirect("/materiel/demande?envoye=1");
}

/** Accepter : le matériel est réservé (sur la prestation ou dans un prêt au membre) et la liste de préparation créée. */
export async function answerGearRequest(id: string, accept: boolean, note?: string) {
  const u = await requireStaff();
  if (u.role !== "ADMIN" && u.role !== "MANAGER") return { error: "Réservé aux responsables." };
  const r = await db.gearRequest.findUnique({ where: { id } });
  if (!r || r.status !== "DEMANDE") return { error: "Demande déjà traitée." };
  const requester = await db.user.findUnique({ where: { id: r.requesterId }, select: { id: true, name: true } });
  const answer = note?.trim().slice(0, 500) || null;
  if (!accept) {
    await db.gearRequest.update({ where: { id }, data: { status: "REFUSEE", answer, answeredAt: new Date() } });
    await notify([r.requesterId], { type: "TASK", title: `❌ Demande de matériel refusée${answer ? ` : ${answer}` : ""}`, link: "/materiel/demande" }, u.id);
    revalidatePath("/materiel");
    return { ok: true };
  }
  const items = (JSON.parse(r.items) as { id: string; qty: number }[]).filter((x) => typeof x.id === "string" && x.qty > 0);
  const start = fromParis(r.startDate, r.startTime), end = fromParis(r.endDate, r.endTime);
  let dossierId = r.dossierId;
  if (!dossierId) {
    const ex = await db.client.findFirst({ where: { name: INTERNAL_CLIENT }, select: { id: true } });
    const clientId = ex?.id ?? (await db.client.create({ data: { type: "COMPANY", name: INTERNAL_CLIENT, notes: "Fiche technique : prêts de matériel à l'équipe.", ownerId: u.id } })).id;
    const d = await db.dossier.create({ data: { reference: await nextReference(), title: `Prêt — ${requester?.name ?? "équipe"}${r.purpose ? ` (${r.purpose})` : ""}`, eventType: "PRET", status: "CONFIRME", clientId, assigneeId: r.requesterId, eventStart: start, eventEnd: end, description: r.notes, depositPercent: 0, services: "" } });
    dossierId = d.id;
  }
  const av = await equipmentAvailability(dossierId, start, end);
  const short: string[] = [];
  for (const it of items) {
    const a = av.find((x) => x.id === it.id);
    if (!a) continue;
    const want = it.qty + (r.dossierId ? a.mine : 0);
    const qty = Math.min(want, a.stock - a.elsewhere);
    if (qty < want) short.push(a.name);
    if (qty > 0) await db.dossierEquipment.upsert({ where: { dossierId_equipmentId: { dossierId, equipmentId: it.id } }, update: { quantity: qty }, create: { dossierId, equipmentId: it.id, quantity: qty } });
  }
  await buildPrepList(dossierId, u.name);
  await syncPrestationEvent(dossierId);
  await db.activity.create({ data: { dossierId, userId: u.id, kind: "STATUS", body: `📨 Demande de matériel de ${requester?.name ?? "l'équipe"} acceptée${short.length ? ` (limitée par le stock : ${short.join(", ")})` : ""} — liste de préparation à jour` } });
  await db.gearRequest.update({ where: { id }, data: { status: "ACCEPTEE", answer: answer ?? (short.length ? `Stock limité : ${short.join(", ")}` : null), answeredAt: new Date(), resultDossierId: dossierId } });
  await notify([r.requesterId], { type: "TASK", title: `✅ Demande de matériel acceptée${short.length ? " (en partie)" : ""}`, body: answer ?? "Le matériel est réservé et sera préparé.", link: `/preparer/${dossierId}` }, u.id);
  revalidatePath("/materiel");
  return { ok: true, dossierId };
}
