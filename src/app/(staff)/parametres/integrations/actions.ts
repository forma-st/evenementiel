"use server";
import { requireStaff } from "@/lib/auth";
import { mailProblem, sendMail } from "@/lib/mail";

type Res = { ok?: string; error?: string } | null;

/** E-mail d'essai envoyé à l'utilisateur connecté, pour vérifier la configuration Resend. */
export async function sendTestMail(_: Res, __: FormData): Promise<Res> {
  const u = await requireStaff();
  if (!u.email) return { error: "Votre compte n'a pas d'adresse e-mail." };
  const r = await sendMail({ to: u.email, subject: "Test d'envoi depuis le CRM", text: "Bonjour,\n\nSi vous lisez ce message, l'envoi des e-mails fonctionne : devis, bons cadeaux et rappels partiront bien.\n\nBonne journée !" });
  const why = mailProblem(r);
  return why ? { error: why } : { ok: `E-mail d'essai envoyé à ${u.email}. Regardez aussi dans les indésirables.` };
}
