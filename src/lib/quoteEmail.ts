import { randomBytes } from "crypto";
import { db } from "./db";
import { baseUrl, render, varsForDossier } from "./merge";
import { getEntity } from "./entities";

/** E-mail d'envoi d'un devis (le même pour l'aperçu et l'envoi réel). Crée le lien public s'il manque. */
export async function quoteEmail(id: string) {
  let q = await db.quote.findUniqueOrThrow({ where: { id }, include: { client: true } });
  if (!q.token) q = await db.quote.update({ where: { id }, data: { token: randomBytes(18).toString("base64url") }, include: { client: true } });
  const tpl = await db.emailTemplate.findFirst({ where: { name: "Envoi du devis" } });
  const vars = q.dossierId ? await varsForDossier(q.dossierId) : {};
  const link = `${baseUrl()}/d/${q.token}`;
  const c = await getEntity(q.entityId);
  const all = { "societe.nom": c.name, "societe.telephone": c.phone, "societe.email": c.email, responsable: c.name, ...vars, "client.nom": vars["client.nom"] ?? q.client.name, "devis.numero": q.number ?? "", "lien.devis": link };
  // devis sans prestation : les variables de prestation inconnues sont retirées proprement
  const strip = (s: string) => render(s, all).replace(/\{\{\s*[\w.]+\s*\}\}/g, "").replace(/[ \t]{2,}/g, " ").replace(/ +([,.!?])/g, "$1");
  const tidy = (s: string) => strip(s).trim().replace(/( (—|-|du|pour|le))+$/g, "").trim();
  return {
    to: q.client.email ?? "",
    subject: tidy(tpl?.subject ?? "Votre devis {{devis.numero}}"),
    body: strip(tpl?.body ?? `Bonjour,\n\nVoici notre proposition : ${link}\n\nBien cordialement`),
    link, token: q.token!,
  };
}
