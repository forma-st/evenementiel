"use server";
import { rateLimit, requestInfo, tooMany } from "@/lib/security";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { notify } from "@/lib/notify";
import { acceptQuote } from "@/lib/quoteAccept";
import { applyQuoteOptions } from "@/lib/quoteOptions";

export async function answerQuote(token: string, _: unknown, f: FormData): Promise<{ error?: string; ok?: boolean }> {
  const lim = await rateLimit(`quote:${(await requestInfo()).ip}`, 15, 60 * 60e3);
  if (!lim.ok) return { error: tooMany(lim.retryAfter) };
  const q = await db.quote.findUnique({ where: { token }, include: { client: true, dossier: true } });
  if (!q || !["ENVOYE"].includes(q.status)) return { error: "Ce devis ne peut plus être modifié." };
  if (q.validUntil < new Date()) return { error: "Ce devis a expiré." };
  const name = String(f.get("name") ?? "").trim().slice(0, 120);
  const answer = String(f.get("answer") ?? "");
  if (answer === "accept") {
    if (!name) return { error: "Indiquez votre nom." };
    if (f.get("agree") !== "on") return { error: "Cochez la case « bon pour accord »." };
    const { ip } = await requestInfo();
    await acceptQuote(q.id, null, `en ligne par ${name} (IP ${ip}, ${new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris" })})`);
    await notify([q.dossier?.assigneeId, q.client.ownerId], { type: "SYSTEM", title: `✅ ${q.client.name} a accepté le devis ${q.number ?? ""}`, body: "Générez le contrat depuis la prestation.", link: q.dossierId ? `/prestations/${q.dossierId}` : `/devis/${q.id}` });
  } else if (answer === "refuse") {
    const reason = String(f.get("reason") ?? "").trim().slice(0, 2000);
    await db.quote.update({ where: { id: q.id }, data: { status: "REFUSE", answeredAt: new Date() } });
    if (q.dossierId) await db.activity.create({ data: { dossierId: q.dossierId, kind: "QUOTE", body: `❌ Devis ${q.number ?? ""} décliné en ligne${reason ? ` : « ${reason} »` : ""}` } });
    await notify([q.dossier?.assigneeId, q.client.ownerId], { type: "SYSTEM", title: `❌ ${q.client.name} a décliné le devis ${q.number ?? ""}`, body: reason || null, link: `/devis/${q.id}` });
  }
  revalidatePath(`/d/${token}`);
  return { ok: true };
}

/** Le client coche ou décoche des options avant d'accepter le devis. */
export async function chooseQuoteOptions(token: string, chosen: number[]): Promise<{ error?: string }> {
  const lim = await rateLimit(`quote-opt:${(await requestInfo()).ip}`, 120, 60 * 60e3);
  if (!lim.ok) return { error: tooMany(lim.retryAfter) };
  const q = await db.quote.findUnique({ where: { token }, select: { id: true, status: true, validUntil: true, client: { select: { name: true } } } });
  if (!q || q.status !== "ENVOYE") return { error: "Ce devis ne peut plus être modifié." };
  if (q.validUntil < new Date()) return { error: "Ce devis a expiré." };
  if (!Array.isArray(chosen) || chosen.some((i) => !Number.isInteger(i) || i < 0 || i > 500)) return { error: "Choix invalide." };
  await applyQuoteOptions(q.id, chosen, `le client (${q.client.name}), en ligne`);
  revalidatePath(`/d/${token}`);
  return {};
}
