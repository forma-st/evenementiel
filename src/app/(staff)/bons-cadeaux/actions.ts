"use server";
import { mailProblem } from "@/lib/mail";
import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { fromParis } from "@/lib/format";
import { activateGiftCard, confirmBooking, DEFAULT_SLOTS, getSlotSettings, newGiftCode, newGiftToken, sendGiftCard, type SlotSettings } from "@/lib/gifts";

export type Res = { ok?: string; error?: string } | null;
const s = (f: FormData, k: string, max = 300) => { const v = String(f.get(k) ?? "").trim(); return v ? v.slice(0, max) : null; };
const n = (f: FormData, k: string) => { const v = s(f, k); if (v == null) return null; const x = Number(v.replace(",", ".")); return Number.isFinite(x) ? x : null; };
const hm = (v: string | null) => !!v && /^\d{2}:\d{2}$/.test(v);

/** Modèles et réglages : gérants seulement. */
async function requireManager() {
  const u = await requireStaff();
  if (u.role !== "ADMIN" && u.role !== "MANAGER") throw new Error("Réservé aux gérants.");
  return u;
}

export async function saveTemplate(id: string | null, _: Res, f: FormData): Promise<Res> {
  try { await requireManager(); } catch (e) { return { error: (e as Error).message }; }
  const title = s(f, "title", 120), price = n(f, "price");
  if (!title || price == null || price < 0) return { error: "Intitulé et prix requis." };
  const data = { title, description: s(f, "description", 600), price, durationMin: Math.max(15, Math.min(600, Math.round(n(f, "durationMin") ?? 60))), sessions: Math.max(1, Math.min(20, Math.round(n(f, "sessions") ?? 1))), validityMonths: Math.max(1, Math.min(36, Math.round(n(f, "validityMonths") ?? 12))), bookingMode: s(f, "bookingMode") === "DEMANDE" ? "DEMANDE" : "CRENEAU", emoji: (s(f, "emoji", 8) ?? "🎁"), color: /^#[0-9a-f]{6}$/i.test(s(f, "color") ?? "") ? s(f, "color")! : "#1d5fd6", position: Math.round(n(f, "position") ?? 0), includes: s(f, "includes", 2000), slug: (s(f, "slug", 60) ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || null };
  if (data.slug && (await db.giftTemplate.findFirst({ where: { slug: data.slug, ...(id ? { NOT: { id } } : {}) } }))) return { error: "Cette adresse courte est déjà prise par un autre modèle." };
  if (id) await db.giftTemplate.update({ where: { id }, data }); else await db.giftTemplate.create({ data });
  revalidatePath("/bons-cadeaux");
  return { ok: "Modèle enregistré." };
}
export async function toggleTemplate(id: string) {
  await requireManager();
  const t = await db.giftTemplate.findUniqueOrThrow({ where: { id } });
  await db.giftTemplate.update({ where: { id }, data: { active: !t.active } });
  revalidatePath("/bons-cadeaux");
}

export async function saveSlots(_: Res, f: FormData): Promise<Res> {
  try { await requireManager(); } catch (e) { return { error: (e as Error).message }; }
  const days: SlotSettings["days"] = {};
  for (let d = 1; d <= 7; d++) {
    const ranges: [string, string][] = [];
    for (let i = 0; i < 2; i++) { const a = s(f, `d${d}a${i}`), b = s(f, `d${d}b${i}`); if (hm(a) && hm(b) && a! < b!) ranges.push([a!, b!]); }
    if (ranges.length) days[String(d)] = ranges;
  }
  const v: SlotSettings = { days, leadHours: Math.max(0, Math.round(n(f, "leadHours") ?? DEFAULT_SLOTS.leadHours)), horizonDays: Math.max(7, Math.min(365, Math.round(n(f, "horizonDays") ?? 60))), stepMin: [15, 30, 60].includes(n(f, "stepMin") ?? 0) ? n(f, "stepMin")! : 30, autoConfirm: f.get("autoConfirm") === "on" };
  await db.setting.upsert({ where: { key: "gift.slots" }, update: { value: JSON.stringify(v) }, create: { key: "gift.slots", value: JSON.stringify(v) } });
  revalidatePath("/bons-cadeaux");
  return { ok: "Disponibilités enregistrées." };
}

/** Vente au bureau / sur un salon : le bon est créé directement (payé ou à régler). */
export async function sellGift(_: Res, f: FormData): Promise<Res> {
  await requireStaff();
  const t = await db.giftTemplate.findUnique({ where: { id: s(f, "templateId") ?? "" } });
  if (!t) return { error: "Choisissez un modèle." };
  const buyerName = s(f, "buyerName", 120), buyerEmail = s(f, "buyerEmail", 160)?.toLowerCase(), recipientName = s(f, "recipientName", 120);
  if (!buyerName || !buyerEmail || !recipientName) return { error: "Acheteur (nom, e-mail) et bénéficiaire requis." };
  const price = n(f, "price") ?? t.price;
  const expiresAt = new Date(); expiresAt.setMonth(expiresAt.getMonth() + t.validityMonths);
  let code = newGiftCode();
  while (await db.giftCard.findUnique({ where: { code } })) code = newGiftCode();
  const g = await db.giftCard.create({ data: { code, token: newGiftToken(), templateId: t.id, title: t.title, description: t.description, amount: price, durationMin: t.durationMin, bookingMode: t.bookingMode, sessions: t.sessions, buyerName, buyerEmail, buyerPhone: s(f, "buyerPhone", 30), recipientName, recipientEmail: s(f, "recipientEmail", 160)?.toLowerCase() ?? null, message: s(f, "message", 600), sendTo: s(f, "sendTo") === "BENEFICIAIRE" ? "BENEFICIAIRE" : "ACHETEUR", expiresAt, source: "BUREAU" } });
  await db.payment.create({ data: { giftCardId: g.id, label: `Bon cadeau ${g.code} — ${t.title}`, amount: price, token: randomBytes(18).toString("base64url"), dueDate: new Date() } });
  const method = s(f, "method");
  if (method) await activateGiftCard(g.id, method);
  redirect(`/bons-cadeaux/${g.id}`);
}

export async function markGiftPaid(id: string, _: Res, f: FormData): Promise<Res> {
  await requireStaff();
  const ok = await activateGiftCard(id, s(f, "method") ?? "Virement");
  revalidatePath(`/bons-cadeaux/${id}`);
  if (!ok) return { error: "Ce bon est déjà réglé." };
  const g = await db.giftCard.findUnique({ where: { id }, select: { sentAt: true } });
  return g?.sentAt ? { ok: "Règlement enregistré : le bon est valable et vient d'être envoyé." } : { error: "Règlement enregistré et bon activé, mais l'e-mail n'est pas parti : voir « Envoi par e-mail » plus bas." };
}

export async function resendGift(id: string, _: Res, __: FormData): Promise<Res> {
  await requireStaff();
  const r = await sendGiftCard(id);
  revalidatePath(`/bons-cadeaux/${id}`);
  const why = mailProblem(r);
  return why ? { error: why } : { ok: `Bon envoyé à ${r.to}.` };
}

export async function extendGift(id: string, _: Res, f: FormData): Promise<Res> {
  await requireStaff();
  const d = s(f, "until");
  if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return { error: "Date invalide." };
  await db.giftCard.update({ where: { id }, data: { expiresAt: fromParis(d, "23:59") } });
  revalidatePath(`/bons-cadeaux/${id}`);
  return { ok: "Validité prolongée." };
}

export async function cancelGift(id: string) {
  await requireStaff();
  await db.giftCard.update({ where: { id }, data: { status: "ANNULE" } });
  revalidatePath(`/bons-cadeaux/${id}`);
}

/** Confirmation d'une demande, ou rendez-vous fixé au téléphone. */
export async function confirmGiftBooking(cardId: string, bookingId: string | null, _: Res, f: FormData): Promise<Res> {
  const u = await requireStaff();
  const day = s(f, "day"), at = s(f, "time");
  if (!day || !hm(at)) return { error: "Date et heure requises." };
  const start = fromParis(day, at!);
  const g = await db.giftCard.findUniqueOrThrow({ where: { id: cardId } });
  if (g.status !== "ACTIF") return { error: "Le bon n'est pas valable (paiement en attente ou annulé)." };
  const id = bookingId ?? (await db.giftBooking.create({ data: { cardId, name: g.recipientName, email: g.recipientEmail, status: "DEMANDE", message: "Pris au téléphone / au bureau" } })).id;
  await confirmBooking(id, start, u.id);
  revalidatePath(`/bons-cadeaux/${cardId}`);
  return { ok: "Rendez-vous confirmé et ajouté à l'agenda." };
}

/** Séance réalisée : une séance du bon est consommée. */
export async function markBookingDone(bookingId: string) {
  await requireStaff();
  const b = await db.giftBooking.update({ where: { id: bookingId }, data: { status: "FAIT" } });
  const g = await db.giftCard.update({ where: { id: b.cardId }, data: { used: { increment: 1 } } });
  if (g.used >= g.sessions) await db.giftCard.update({ where: { id: g.id }, data: { status: "UTILISE" } });
  revalidatePath(`/bons-cadeaux/${b.cardId}`);
}

export async function cancelBooking(bookingId: string) {
  await requireStaff();
  const b = await db.giftBooking.update({ where: { id: bookingId }, data: { status: "ANNULE" } });
  if (b.eventId) await db.event.deleteMany({ where: { id: b.eventId } });
  revalidatePath(`/bons-cadeaux/${b.cardId}`);
}

export async function getSlotsForForm() { await requireStaff(); return getSlotSettings(); }

/** Lien de paiement (Revolut, SumUp, PayPal…) proposé sur la boutique. */
export async function savePayLink(_: Res, f: FormData): Promise<Res> {
  try { await requireManager(); } catch (e) { return { error: (e as Error).message }; }
  const v = s(f, "payLink", 500) ?? "";
  if (v && !/^https:\/\/[^\s]+$/.test(v)) return { error: "Le lien doit commencer par https://" };
  await db.setting.upsert({ where: { key: "gift.payLink" }, update: { value: v }, create: { key: "gift.payLink", value: v } });
  revalidatePath("/bons-cadeaux");
  return { ok: v ? "Lien de paiement enregistré." : "Lien de paiement retiré." };
}
