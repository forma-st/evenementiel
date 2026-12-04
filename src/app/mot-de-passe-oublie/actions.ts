"use server";
import { randomBytes } from "crypto";
import { hashResetToken } from "@/lib/resetToken";
import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { getCompany } from "@/lib/company";
import { baseUrl } from "@/lib/merge";
import { rateLimit, requestInfo, tooMany } from "@/lib/security";

export type ForgotState = { sent?: boolean; error?: string } | null;

/**
 * Envoie un lien de réinitialisation (valable 1 heure, utilisable une fois).
 * La réponse est la même que le compte existe ou non : on ne révèle pas quelles adresses sont inscrites.
 */
export async function requestReset(_: ForgotState, f: FormData): Promise<ForgotState> {
  const email = String(f.get("email") || "").trim().toLowerCase().slice(0, 200);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Indiquez une adresse e-mail valide." };
  const { ip } = await requestInfo();
  const byIp = await rateLimit(`reset:ip:${ip}`, 10, 60 * 60e3);
  const byEmail = await rateLimit(`reset:email:${email}`, 3, 60 * 60e3);
  if (!byIp.ok) return { error: tooMany(byIp.retryAfter) };
  const user = await db.user.findUnique({ where: { email } });
  if (user?.active && byEmail.ok) {
    const token = randomBytes(32).toString("base64url");
    await db.user.update({ where: { id: user.id }, data: { resetTokenHash: hashResetToken(token), resetExpires: new Date(Date.now() + 60 * 60e3) } });
    const c = await getCompany();
    await sendMail({
      to: user.email,
      subject: `${c.name} : réinitialisation de votre mot de passe`,
      text: `Bonjour ${user.name.split(" ")[0]},\n\nVous avez demandé à changer votre mot de passe. Choisissez-en un nouveau ici (lien valable 1 heure, utilisable une seule fois) :\n${baseUrl()}/reinitialiser/${token}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez ce message : votre mot de passe actuel reste valable.\n\n${c.name}`,
    });
    await db.loginEvent.create({ data: { email, userId: user.id, success: true, reason: "lien de réinitialisation envoyé", ip, userAgent: (await requestInfo()).userAgent } });
  }
  return { sent: true };
}
