"use server";
import { createHash, randomInt } from "crypto";
import { rateLimit, requestInfo, safeEqual, tooMany } from "@/lib/security";
import { isMailConfigured, sendMail } from "@/lib/mail";
import { getCompany } from "@/lib/company";
import { sha256 } from "@/lib/signature";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { notify } from "@/lib/notify";
import { finalizeIfComplete } from "@/lib/signatureFlow";
import { applyQuoteOptions, optionsEditableForSigner } from "@/lib/quoteOptions";

export type SignState = { error?: string; done?: "SIGNE" | "REFUSE" } | null;
export type CodeState = { error?: string; sentTo?: string; fallback?: boolean } | null;

const OTP_TTL = 10 * 60e3;
const OTP_MAX_TRIES = 5;
/** Le code est lié au lien personnel : son empreinte seule est stockée. */
const otpDigest = (token: string, code: string) => createHash("sha256").update(`${token}:${code}`).digest("hex");
/** « jean.dupont@exemple.fr » -> « je•••@exemple.fr » */
const maskEmail = (e: string) => e.replace(/^(.{1,2})[^@]*(@.*)$/, (_, a, b) => `${a}•••${b}`);

/** Envoie un code à 6 chiffres sur l'e-mail du signataire : il prouve qu'il en a le contrôle au moment de signer. */
export async function sendSignCode(token: string, _: CodeState): Promise<CodeState> {
  const o = await openSigner(token);
  if ("error" in o) return { error: o.error };
  if (!o.s.email) return { error: "Aucune adresse e-mail n'est associée à ce lien." };
  const lim = await rateLimit(`sign-otp:${o.s.id}`, 5, 60 * 60e3);
  if (!lim.ok) return { error: tooMany(lim.retryAfter) };
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.signatureSigner.update({ where: { id: o.s.id }, data: { otpHash: otpDigest(token, code), otpExpiresAt: new Date(Date.now() + OTP_TTL), otpAttempts: 0, otpSentAt: new Date() } });
  const c = await getCompany();
  const log = await sendMail({
    to: o.s.email,
    subject: `${code} : votre code pour signer « ${o.s.request.title} »`,
    text: `Bonjour ${o.s.name},\n\nVotre code de signature : ${code}\n\nIl est valable 10 minutes et ne sert qu'à signer « ${o.s.request.title} ». Ne le communiquez à personne.\nSi vous n'êtes pas à l'origine de cette demande, ignorez ce message.\n\n${c.name}`,
    dossierId: o.s.request.dossierId, clientId: o.s.request.clientId,
  });
  if (log.status !== "ENVOYE") {
    // messagerie indisponible : on ne bloque pas le client, la preuve le mentionnera
    await db.signatureSigner.update({ where: { id: o.s.id }, data: { otpHash: null, otpUnavailableAt: new Date() } });
    return { fallback: true, error: "Le code n'a pas pu être envoyé. Vous pouvez signer directement : votre lien personnel suffit." };
  }
  return { sentTo: maskEmail(o.s.email) };
}

async function context() {
  const { ip, userAgent } = await requestInfo();
  return { ip: ip === "inconnue" ? null : ip, userAgent: userAgent || null };
}

async function openSigner(token: string) {
  const s = await db.signatureSigner.findUnique({ where: { token }, include: { request: true } });
  if (!s) return { error: "Lien invalide." };
  if (s.request.status === "ANNULE") return { error: "Cette demande de signature a été annulée." };
  if (s.status !== "EN_ATTENTE") return { error: "Vous avez déjà répondu à cette demande." };
  if (s.request.status !== "EN_ATTENTE") return { error: "Cette demande n'est plus en attente de signature." };
  if (s.request.expiresAt < new Date()) return { error: "Ce lien de signature a expiré. Contactez-nous pour en recevoir un nouveau." };
  return { s };
}

export async function signDocument(token: string, _: SignState, f: FormData): Promise<SignState> {
  const lim = await rateLimit(`sign:${(await requestInfo()).ip}`, 20, 15 * 60e3);
  if (!lim.ok) return { error: tooMany(lim.retryAfter) };
  const o = await openSigner(token);
  if ("error" in o) return { error: o.error };
  if (f.get("agree") !== "on") return { error: "Cochez la case « J'ai lu et j'approuve le document »." };
  const image = String(f.get("signature") ?? "");
  if (!image.startsWith("data:image/png;base64,") || image.length < 1500) return { error: "Tracez votre signature dans le cadre." };
  if (image.length > 400_000) return { error: "Signature trop volumineuse, effacez et recommencez." };
  // identification : code reçu par e-mail (si le signataire a une adresse)
  let otpVerifiedAt: Date | null = null;
  if (o.s.email && isMailConfigured() && !o.s.otpUnavailableAt) {
    const code = String(f.get("code") ?? "").replace(/\D/g, "");
    if (!o.s.otpHash || !o.s.otpExpiresAt) return { error: "Demandez d'abord votre code de vérification par e-mail." };
    if (o.s.otpExpiresAt < new Date()) return { error: "Ce code a expiré : demandez-en un nouveau." };
    if (o.s.otpAttempts >= OTP_MAX_TRIES) return { error: "Trop d'essais : demandez un nouveau code." };
    if (code.length !== 6 || !safeEqual(otpDigest(token, code), o.s.otpHash)) {
      await db.signatureSigner.update({ where: { id: o.s.id }, data: { otpAttempts: { increment: 1 } } });
      return { error: "Code incorrect. Vérifiez le dernier e-mail reçu." };
    }
    otpVerifiedAt = new Date();
  }
  // intégrité : le document signé est bien celui déposé à l'origine
  const docHash = sha256(o.s.request.original);
  if (docHash !== o.s.request.originalHash) return { error: "Le document a été modifié depuis son envoi : la signature est bloquée. Contactez-nous." };
  const { ip, userAgent } = await context();
  const upd = await db.signatureSigner.updateMany({
    where: { id: o.s.id, status: "EN_ATTENTE" },
    data: { status: "SIGNE", signedAt: new Date(), signatureImage: image, ip, userAgent, viewedAt: o.s.viewedAt ?? new Date(), otpVerifiedAt, otpHash: null, docHash },
  });
  if (!upd.count) return { error: "Vous avez déjà répondu à cette demande." };
  await finalizeIfComplete(o.s.requestId);
  revalidatePath(`/signer/${token}`);
  return { done: "SIGNE" };
}

export async function declineDocument(token: string, _: SignState, f: FormData): Promise<SignState> {
  const lim = await rateLimit(`sign:${(await requestInfo()).ip}`, 20, 15 * 60e3);
  if (!lim.ok) return { error: tooMany(lim.retryAfter) };
  const o = await openSigner(token);
  if ("error" in o) return { error: o.error };
  const reason = String(f.get("reason") ?? "").trim().slice(0, 1000);
  const { ip, userAgent } = await context();
  await db.signatureSigner.update({ where: { id: o.s.id }, data: { status: "REFUSE", declineReason: reason || null, ip, userAgent } });
  const r = await db.signatureRequest.update({ where: { id: o.s.requestId }, data: { status: "REFUSE" }, include: { client: true, dossier: true } });
  if (r.dossierId) await db.activity.create({ data: { dossierId: r.dossierId, kind: "QUOTE", body: `✍ ${o.s.name} a refusé de signer « ${r.title} »${reason ? ` : ${reason}` : ""}` } });
  await notify([r.createdById, r.client.ownerId, r.dossier?.assigneeId], {
    type: "SYSTEM", title: `${o.s.name} (${r.client.name}) a refusé de signer « ${r.title} »`, body: reason || null, link: `/signatures/${r.id}`,
  });
  revalidatePath(`/signer/${token}`);
  return { done: "REFUSE" };
}

/** Devis à signer : le signataire coche les options qu'il retient, le document à signer est régénéré. */
export async function chooseSignOptions(token: string, chosen: number[]): Promise<{ error?: string }> {
  const lim = await rateLimit(`sign-opt:${token.slice(0, 16)}`, 120, 60 * 60e3);
  if (!lim.ok) return { error: tooMany(lim.retryAfter) };
  if (!Array.isArray(chosen) || chosen.some((i) => !Number.isInteger(i) || i < 0 || i > 500)) return { error: "Choix invalide." };
  const o = await optionsEditableForSigner(token);
  if (!o) return { error: "Les options ne peuvent plus être modifiées sur ce document." };
  await applyQuoteOptions(o.quote.id, chosen, `${o.signer.name}, avant signature`);
  revalidatePath(`/signer/${token}`);
  return {};
}
