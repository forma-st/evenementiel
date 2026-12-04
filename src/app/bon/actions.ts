"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { bookWithCard, normalizeCode } from "@/lib/gifts";
import { rateLimit, requestInfo, tooMany } from "@/lib/security";

export type CodeState = { error?: string } | null;
export type BookState = { error?: string; ok?: string } | null;
const s = (f: FormData, k: string, max = 300) => { const v = String(f.get(k) ?? "").trim(); return v ? v.slice(0, max) : null; };

/** Code recopié depuis la carte → page du bon. Tentatives limitées (pas de devinette de codes). */
export async function openByCode(_: CodeState, f: FormData): Promise<CodeState> {
  const lim = await rateLimit(`gift-code:${(await requestInfo()).ip}`, 10, 60 * 60e3);
  if (!lim.ok) return { error: tooMany(lim.retryAfter) };
  const code = normalizeCode(s(f, "code", 30) ?? "");
  const g = await db.giftCard.findUnique({ where: { code } });
  if (!g) return { error: "Code inconnu. Vérifiez-le (il commence par CAD-) ou contactez-nous." };
  redirect(`/bon/${g.token}`);
}

/** Réservation d'un créneau, ou envoi de dates souhaitées. */
export async function bookSlot(token: string, _: BookState, f: FormData): Promise<BookState> {
  const lim = await rateLimit(`gift-book:${(await requestInfo()).ip}`, 15, 60 * 60e3);
  if (!lim.ok) return { error: tooMany(lim.retryAfter) };
  const g = await db.giftCard.findUnique({ where: { token } });
  if (!g) return { error: "Bon introuvable." };
  const name = s(f, "name", 120), email = s(f, "email", 160)?.toLowerCase() ?? null, phone = s(f, "phone", 30);
  if (!name || (!email && !phone)) return { error: "Indiquez votre nom et un e-mail ou un téléphone pour la confirmation." };
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "E-mail invalide." };
  const slot = s(f, "slot", 40), wishes = s(f, "wishes", 800);
  const start = slot ? new Date(slot) : null;
  if (slot && isNaN(+start!)) return { error: "Créneau invalide." };
  if (!start && !wishes) return { error: g.bookingMode === "DEMANDE" ? "Indiquez quelques dates ou moments qui vous conviennent." : "Choisissez un créneau." };
  try {
    const b = await bookWithCard(g.id, { start, wishes, name, email, phone, message: s(f, "message", 600) });
    revalidatePath(`/bon/${token}`);
    return { ok: b.status === "CONFIRME" ? "C'est réservé ! Une confirmation vous a été envoyée." : "Demande envoyée : nous vous confirmons le créneau très vite." };
  } catch (e) { return { error: (e as Error).message }; }
}

/** Annulation par le bénéficiaire (au plus tard 48 h avant). */
export async function cancelMyBooking(token: string, bookingId: string) {
  const b = await db.giftBooking.findFirst({ where: { id: bookingId, card: { token }, status: { in: ["DEMANDE", "CONFIRME"] } } });
  if (!b) return;
  if (b.start && b.start.getTime() - Date.now() < 48 * 3600e3) return;
  await db.giftBooking.update({ where: { id: b.id }, data: { status: "ANNULE" } });
  if (b.eventId) await db.event.deleteMany({ where: { id: b.eventId } });
  revalidatePath(`/bon/${token}`);
}
