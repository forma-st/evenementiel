"use server";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { passwordProblem } from "@/lib/passwords";
import { rateLimit, requestInfo, resetRateLimit, tooMany } from "@/lib/security";
import { hashResetToken } from "@/lib/resetToken";

export type ResetState = { error?: string } | null;

/** Nouveau mot de passe : le lien est consommé, toutes les sessions ouvertes sont fermées. */
export async function resetPassword(token: string, _: ResetState, f: FormData): Promise<ResetState> {
  const { ip, userAgent } = await requestInfo();
  const lim = await rateLimit(`reset-use:ip:${ip}`, 20, 60 * 60e3);
  if (!lim.ok) return { error: tooMany(lim.retryAfter) };
  const user = await db.user.findFirst({ where: { resetTokenHash: hashResetToken(String(token).slice(0, 100)), resetExpires: { gt: new Date() }, active: true } });
  if (!user) return { error: "Ce lien n'est plus valable. Demandez-en un nouveau." };
  const next = String(f.get("password") || "");
  const weak = passwordProblem(next, user.email);
  if (weak) return { error: weak };
  if (next !== String(f.get("confirm") || "")) return { error: "Les deux mots de passe ne correspondent pas." };
  // consommation atomique : un même lien ne sert qu'une fois, même envoyé deux fois en même temps
  const done = await db.user.updateMany({ where: { id: user.id, resetTokenHash: user.resetTokenHash }, data: { passwordHash: await bcrypt.hash(next, 12), resetTokenHash: null, resetExpires: null, sessionVersion: { increment: 1 } } });
  if (!done.count) return { error: "Ce lien n'est plus valable. Demandez-en un nouveau." };
  await resetRateLimit(`login:email:${user.email}`);
  await db.loginEvent.create({ data: { email: user.email, userId: user.id, success: true, reason: "mot de passe réinitialisé", ip, userAgent } });
  redirect("/login?reinitialise=1");
}
