import { db } from "./db";
import { getCompany } from "./company";

/**
 * Envoi d'e-mails aux clients.
 * - RESEND_API_KEY + MAIL_FROM : envoi réel via Resend (https://resend.com, offre gratuite 3 000 e-mails/mois).
 * - sinon : mode simulation, l'e-mail est seulement enregistré dans l'historique de la prestation.
 */
export const isMailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Texte brut -> HTML simple (paragraphes, liens cliquables). */
export function textToHtml(text: string, signature: string) {
  const body = escapeHtml(text)
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#1d5fd6">$1</a>')
    .split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px">${p.replace(/\n/g, "<br>")}</p>`).join("");
  return `<div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.55;color:#14213d;max-width:600px">${body}<p style="margin-top:24px;color:#71717a;font-size:13px">${escapeHtml(signature)}</p></div>`;
}

export async function sendMail(m: { to: string; subject: string; text: string; dossierId?: string | null; clientId?: string | null; replyTo?: string | null; attachments?: { filename: string; content: Buffer }[] }) {
  const c = await getCompany();
  const to = m.to.trim();
  let status = "SIMULE";
  let error: string | null = null;
  if (!to) {
    status = "ERREUR";
    error = "Le client n'a pas d'adresse e-mail.";
  } else if (isMailConfigured()) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: process.env.MAIL_FROM,
          to: [to],
          reply_to: m.replyTo || c.email || undefined,
          subject: m.subject,
          text: m.text,
          html: textToHtml(m.text, [c.name, c.phone, c.web].filter(Boolean).join(" · ")),
          attachments: m.attachments?.map((a) => ({ filename: a.filename, content: a.content.toString("base64") })),
        }),
      });
      if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
      status = "ENVOYE";
    } catch (e) {
      status = "ERREUR";
      error = (e as Error).message.slice(0, 500);
    }
  }
  const log = await db.emailLog.create({ data: { to: to || "—", subject: m.subject, body: m.text + (m.attachments?.length ? `\n\n[Pièce(s) jointe(s) : ${m.attachments.map((a) => a.filename).join(", ")}]` : ""), status, error, dossierId: m.dossierId ?? null, clientId: m.clientId ?? null } });
  return log;
}

/** Explication en clair d'un envoi qui n'est pas parti (résultat de sendMail). */
export function mailProblem(log: { status: string; error: string | null }): string | null {
  if (log.status === "ENVOYE") return null;
  if (log.status === "SIMULE") return "L'envoi d'e-mails n'est pas activé : il manque RESEND_API_KEY et/ou MAIL_FROM dans Vercel (Settings › Environment Variables), puis un redéploiement. Voir Paramètres › Intégrations.";
  const e = log.error ?? "";
  const dom = /The ([a-z0-9.-]+) domain is not verified/i.exec(e)?.[1];
  if (dom) return `Resend refuse l'envoi : MAIL_FROM utilise le domaine « ${dom} », qui n'est pas validé chez Resend${/^(gmail|yahoo|hotmail|outlook|live|icloud|orange|free|sfr|laposte|wanadoo)\./i.test(dom) ? " (une adresse de messagerie personnelle ne peut pas servir d'expéditeur)" : ""}. Dans Vercel, mettez MAIL_FROM = « Votre nom <contact@votre-domaine-validé> », puis redéployez.`;
  if (/testing emails|verify a domain|not verified|domain is not verified/i.test(e)) return "Resend refuse l'envoi : le nom de domaine de MAIL_FROM n'est pas encore validé chez Resend (Domains › ajoutez-le et créez les enregistrements DNS indiqués). Sans domaine validé, Resend n'envoie qu'à votre propre adresse.";
  if (/^401|api key is invalid|invalid api key|missing api key/i.test(e)) return "Resend refuse la clé : RESEND_API_KEY est invalide ou a été supprimée. Créez une nouvelle clé chez Resend, mettez-la dans Vercel et redéployez.";
  if (/^422|from.*(invalid|format)|invalid `from`/i.test(e)) return "MAIL_FROM est mal écrit. Format attendu : Studio Nuit Blanche <contact@votre-domaine.fr> (adresse du domaine validé chez Resend).";
  if (/^429/.test(e)) return "Trop d'envois d'un coup chez Resend : réessayez dans une minute.";
  if (!e || /adresse e-mail/.test(e)) return e || "Envoi impossible.";
  return `Envoi refusé : ${e.slice(0, 220)}`;
}
