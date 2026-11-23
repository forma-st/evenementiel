import { db } from "./db";
import { getEntity } from "./entities";
import { textToPdf } from "./pdf";
import { buildQuotePdf } from "./quotePdf";
import { documentStyle } from "./pdfStyle";

/** PDF du contrat, avec le devis en annexe si demandé. */
export async function buildContractPdf(title: string, body: string, quoteId: string | null, dossierId?: string | null) {
  const annex = quoteId ? (await buildQuotePdf(quoteId)).pdf : null;
  // en-tête au nom de l'associé qui facture (devis, sinon prestation)
  const q = quoteId ? await db.quote.findUnique({ where: { id: quoteId }, select: { entityId: true } }) : null;
  const d = !q?.entityId && dossierId ? await db.dossier.findUnique({ where: { id: dossierId }, select: { entityId: true } }) : null;
  const e = await getEntity(q?.entityId ?? d?.entityId ?? null);
  return textToPdf(title, body, e, e.logo, annex, await documentStyle());
}
