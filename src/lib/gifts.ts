import { randomBytes, randomInt } from "crypto";
import { db } from "./db";
import { getCompany } from "./company";
import { sendMail } from "./mail";
import { baseUrl } from "./merge";
import { notify } from "./notify";
import { date, eur, fromParis, longDate, parisParts, time } from "./format";

/**
 * Bons cadeaux : un modèle (séance portrait, initiation DJ…) est vendu sous forme de bon,
 * puis le bénéficiaire choisit un créneau libre de l'agenda, ou propose ses dates.
 */

export const GIFT_STATUSES: Record<string, { label: string; color: string }> = {
  EN_ATTENTE: { label: "En attente de paiement", color: "bg-amber-100 text-amber-800" },
  ACTIF: { label: "Valable", color: "bg-emerald-100 text-emerald-700" },
  UTILISE: { label: "Utilisé", color: "bg-slate-100 text-slate-600" },
  ANNULE: { label: "Annulé", color: "bg-rose-100 text-rose-700" },
};
export const BOOKING_STATUSES: Record<string, { label: string; color: string }> = {
  DEMANDE: { label: "À confirmer", color: "bg-amber-100 text-amber-800" },
  CONFIRME: { label: "Confirmée", color: "bg-sky-100 text-sky-800" },
  FAIT: { label: "Séance faite", color: "bg-emerald-100 text-emerald-700" },
  ANNULE: { label: "Annulée", color: "bg-slate-100 text-slate-500" },
};

/** Code à recopier : sans 0/O ni 1/I pour éviter les confusions. */
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function newGiftCode() {
  const pick = (n: number) => Array.from({ length: n }, () => ALPHA[randomInt(ALPHA.length)]).join("");
  return `CAD-${pick(4)}-${pick(4)}`;
}
export const newGiftToken = () => randomBytes(24).toString("base64url");
export const normalizeCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^CAD/, "").replace(/^(.{4})(.{4}).*$/, "CAD-$1-$2");

export const isExpired = (c: { expiresAt: Date }) => c.expiresAt < new Date();
export const remaining = (c: { sessions: number; used: number }) => Math.max(0, c.sessions - c.used);

/* ---------------------------------------------------------------- créneaux */

export type SlotSettings = {
  days: Record<string, [string, string][]>; // 1 = lundi … 7 = dimanche : plages horaires
  leadHours: number;    // délai minimum avant la séance
  horizonDays: number;  // jusqu'où on propose
  stepMin: number;      // pas entre deux débuts de créneau
  autoConfirm: boolean; // créneau choisi = réservation confirmée directement
};
export const DEFAULT_SLOTS: SlotSettings = {
  days: { "3": [["14:00", "19:00"]], "6": [["10:00", "12:30"], ["14:00", "18:00"]] },
  leadHours: 48, horizonDays: 60, stepMin: 30, autoConfirm: true,
};
export async function getSlotSettings(): Promise<SlotSettings> {
  const row = await db.setting.findUnique({ where: { key: "gift.slots" } });
  try { return { ...DEFAULT_SLOTS, ...(row ? JSON.parse(row.value) : {}) }; } catch { return DEFAULT_SLOTS; }
}

const addDays = (key: string, n: number) => { const d = new Date(`${key}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const isoDow = (key: string) => { const w = new Date(`${key}T12:00:00Z`).getUTCDay(); return w === 0 ? 7 : w; };

/**
 * Créneaux libres pour une séance de `durationMin` : plages d'ouverture des bons cadeaux,
 * moins tout ce qui est déjà dans l'agenda (rendez-vous, indisponibilités, prestations, autres séances cadeau).
 */
export async function freeSlots(durationMin: number) {
  const s = await getSlotSettings();
  const now = new Date();
  const from = new Date(now.getTime() + s.leadHours * 3600e3);
  const firstKey = parisParts(from).key;
  const lastKey = addDays(parisParts(now).key, s.horizonDays);
  const rangeEnd = fromParis(addDays(lastKey, 1));
  const [events, dossiers, bookings] = await Promise.all([
    db.event.findMany({ where: { start: { lt: rangeEnd }, end: { gt: from } }, select: { start: true, end: true, allDay: true } }),
    db.dossier.findMany({ where: { status: { notIn: ["PERDU"] }, eventStart: { lt: rangeEnd, gte: new Date(from.getTime() - 2 * 864e5) } }, select: { eventStart: true, eventEnd: true } }),
    db.giftBooking.findMany({ where: { status: { in: ["DEMANDE", "CONFIRME"] }, start: { lt: rangeEnd }, end: { gt: from } }, select: { start: true, end: true } }),
  ]);
  const busy: [number, number][] = [
    ...events.map((e) => (e.allDay ? [fromParis(parisParts(e.start).key).getTime(), fromParis(addDays(parisParts(e.end).key, 1)).getTime()] : [e.start.getTime(), e.end.getTime()]) as [number, number]),
    // une prestation (mariage, soirée) bloque toute sa journée
    ...dossiers.map((d) => [fromParis(parisParts(d.eventStart!).key).getTime(), Math.max(fromParis(addDays(parisParts(d.eventStart!).key, 1)).getTime(), d.eventEnd?.getTime() ?? 0)] as [number, number]),
    ...bookings.map((b) => [b.start!.getTime(), b.end!.getTime()] as [number, number]),
  ];
  const days: { day: string; slots: Date[] }[] = [];
  for (let k = firstKey; k <= lastKey; k = addDays(k, 1)) {
    const ranges = s.days[String(isoDow(k))] ?? [];
    const slots: Date[] = [];
    for (const [a, b] of ranges) {
      const end = fromParis(k, b).getTime();
      for (let t = fromParis(k, a).getTime(); t + durationMin * 60e3 <= end; t += s.stepMin * 60e3) {
        const st = t, en = t + durationMin * 60e3;
        if (st < from.getTime()) continue;
        if (busy.some(([x, y]) => st < y && en > x)) continue;
        slots.push(new Date(st));
      }
    }
    if (slots.length) days.push({ day: k, slots });
  }
  return days;
}

/** Lien de paiement externe (Revolut, SumUp, PayPal…) : {montant} et {code} sont remplacés. */
export async function getPayLink() { return (await db.setting.findUnique({ where: { key: "gift.payLink" } }))?.value ?? ""; }
export const fillPayLink = (tpl: string, amount: number, code: string) => tpl.replace(/\{montant\}/g, amount.toFixed(2)).replace(/\{code\}/g, encodeURIComponent(code));

/* ---------------------------------------------------------------- cycle de vie */

const managers = async () => (await db.user.findMany({ where: { role: { in: ["ADMIN", "MANAGER"] }, active: true }, select: { id: true } })).map((u) => u.id);

/** E-mail avec le bon (à l'acheteur ou directement au bénéficiaire). */
export async function sendGiftCard(cardId: string) {
  const g = await db.giftCard.findUniqueOrThrow({ where: { id: cardId } });
  const c = await getCompany();
  const link = `${baseUrl()}/bon/${g.token}`;
  const toRecipient = g.sendTo === "BENEFICIAIRE" && g.recipientEmail;
  const to = toRecipient ? g.recipientEmail! : g.buyerEmail;
  const text = toRecipient
    ? `Bonjour ${g.recipientName},\n\n${g.buyerName} vous offre « ${g.title} » chez ${c.name} !${g.message ? `\n\n« ${g.message} »` : ""}\n\nVotre bon cadeau, et le choix de votre créneau, sont ici :\n${link}\n\nCode du bon : ${g.code}\nValable jusqu'au ${date(g.expiresAt)}.\n\nÀ très bientôt,\n${c.name}`
    : `Bonjour ${g.buyerName.split(" ")[0]},\n\nMerci pour votre achat ! Voici le bon cadeau « ${g.title} » pour ${g.recipientName}.\n\nÀ imprimer ou à transférer : ${link}\n(la carte est aussi téléchargeable en PDF depuis cette page)\n\nCode du bon : ${g.code}\nValable jusqu'au ${date(g.expiresAt)}.\nLe bénéficiaire choisit son créneau en ligne avec ce code, ou en nous appelant${c.phone ? ` au ${c.phone}` : ""}.\n\n${c.name}`;
  const r = await sendMail({ to, subject: toRecipient ? `🎁 ${g.buyerName} vous offre un cadeau` : `🎁 Votre bon cadeau ${g.code}`, text });
  if (r.status !== "ERREUR") await db.giftCard.update({ where: { id: g.id }, data: { sentAt: new Date() } });
  return r;
}

/** Bon payé : il devient valable et part par e-mail. Idempotent. */
export async function activateGiftCard(cardId: string, method: string) {
  const upd = await db.giftCard.updateMany({ where: { id: cardId, status: "EN_ATTENTE" }, data: { status: "ACTIF", paidAt: new Date(), method } });
  if (!upd.count) return false;
  const g = await db.giftCard.findUniqueOrThrow({ where: { id: cardId } });
  await db.payment.updateMany({ where: { giftCardId: g.id, paidAt: null }, data: { paidAt: new Date(), method } });
  await sendGiftCard(g.id);
  await notify(await managers(), { type: "SYSTEM", title: `🎁 Bon cadeau payé : ${g.title}`, body: `${g.buyerName} pour ${g.recipientName} · ${eur(g.amount)}`, link: `/bons-cadeaux/${g.id}` });
  return true;
}

/** Fiche client du bénéficiaire (retrouvée par e-mail, sinon créée). */
async function clientFor(name: string, email: string | null, phone: string | null) {
  if (email) { const ex = await db.client.findFirst({ where: { email: { equals: email, mode: "insensitive" } } }); if (ex) return ex.id; }
  return (await db.client.create({ data: { type: "INDIVIDUAL", name, email, phone, notes: "Créé à la réservation d'un bon cadeau.", tags: "bon cadeau" } })).id;
}

/** Rendez-vous dans l'agenda pour une réservation confirmée. */
export async function confirmBooking(bookingId: string, start: Date, organizerId?: string | null) {
  const b = await db.giftBooking.findUniqueOrThrow({ where: { id: bookingId }, include: { card: true } });
  const end = new Date(start.getTime() + b.card.durationMin * 60e3);
  const clientId = b.card.clientId ?? (await clientFor(b.name, b.email, b.phone));
  const ev = b.eventId
    ? await db.event.update({ where: { id: b.eventId }, data: { start, end } })
    : await db.event.create({ data: { title: `🎁 ${b.card.title} — ${b.name}`, type: "RDV", start, end, clientId, organizerId: organizerId ?? null, description: `Bon cadeau ${b.card.code} offert par ${b.card.buyerName}.${b.message ? `\nMessage : ${b.message}` : ""}${b.phone ? `\nTél. : ${b.phone}` : ""}` } });
  await db.giftBooking.update({ where: { id: b.id }, data: { status: "CONFIRME", start, end, eventId: ev.id } });
  await db.giftCard.update({ where: { id: b.cardId }, data: { clientId } });
  if (b.email) {
    const c = await getCompany();
    await sendMail({ to: b.email, subject: `Votre séance est confirmée : ${longDate(start)} à ${time(start)}`, text: `Bonjour ${b.name.split(" ")[0]},\n\nC'est noté ! Votre séance « ${b.card.title} » est confirmée le ${longDate(start)} à ${time(start)}.\n\nPour la déplacer ou nous poser une question : ${baseUrl()}/bon/${b.card.token}${c.phone ? ` ou ${c.phone}` : ""}.\n\nÀ très bientôt,\n${c.name}` });
  }
  return ev;
}

/** Le bénéficiaire réserve un créneau (ou envoie ses dates souhaitées). */
export async function bookWithCard(cardId: string, input: { start?: Date | null; wishes?: string | null; name: string; email: string | null; phone: string | null; message: string | null }) {
  const g = await db.giftCard.findUniqueOrThrow({ where: { id: cardId }, include: { bookings: { where: { status: { in: ["DEMANDE", "CONFIRME"] } } } } });
  if (g.status !== "ACTIF") throw new Error(g.status === "EN_ATTENTE" ? "Ce bon n'est pas encore réglé." : "Ce bon n'est plus valable.");
  if (isExpired(g)) throw new Error("Ce bon a expiré. Contactez-nous : nous trouverons une solution.");
  if (g.bookings.length >= remaining(g)) throw new Error("Toutes les séances de ce bon sont déjà réservées.");
  const s = await getSlotSettings();
  let start: Date | null = null;
  if (input.start) {
    // le créneau doit toujours être libre (deux personnes peuvent viser le même)
    const free = (await freeSlots(g.durationMin)).some((d) => d.slots.some((x) => x.getTime() === input.start!.getTime()));
    if (!free) throw new Error("Ce créneau vient d'être pris. Choisissez-en un autre.");
    start = input.start;
  }
  if (!g.recipientEmail && input.email) await db.giftCard.update({ where: { id: g.id }, data: { recipientEmail: input.email } });
  const b = await db.giftBooking.create({ data: { cardId: g.id, status: "DEMANDE", start, end: start ? new Date(start.getTime() + g.durationMin * 60e3) : null, wishes: input.wishes, name: input.name, email: input.email, phone: input.phone, message: input.message } });
  if (start && s.autoConfirm) await confirmBooking(b.id, start);
  else await notify(await managers(), { type: "SYSTEM", title: `🎁 Demande de créneau : ${g.title}`, body: start ? `${input.name} souhaite le ${longDate(start)} à ${time(start)}` : `${input.name} : ${input.wishes ?? ""}`.slice(0, 200), link: `/bons-cadeaux/${g.id}` });
  return db.giftBooking.findUniqueOrThrow({ where: { id: b.id } });
}
