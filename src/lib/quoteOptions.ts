import { db } from "./db";
import { buildQuotePdf } from "./quotePdf";
import { parseLines, totals } from "./quotes";
import { sha256 } from "./signature";

/**
 * Le client coche les options qu'il retient (avant d'accepter ou de signer) :
 * totaux du devis recalculés, et document à signer régénéré tant que personne n'a signé.
 */
export async function applyQuoteOptions(quoteId: string, chosen: number[], who: string) {
  const q = await db.quote.findUniqueOrThrow({ where: { id: quoteId } });
  const want = new Set(chosen);
  const before = parseLines(q.lines);
  const lines = before.map((l, i) => (l.optional ? { ...l, chosen: want.has(i) } : l));
  if (lines.every((l, i) => !!l.chosen === !!before[i].chosen)) return false;
  const t = totals(lines, q.discount);
  await db.quote.update({ where: { id: q.id }, data: { lines: JSON.stringify(lines), totalHT: t.totalHT, totalTTC: t.totalTTC } });

  // demandes de signature du devis encore vierges : le document à signer suit le choix des options
  const pending = await db.signatureRequest.findMany({ where: { quoteId: q.id, status: "EN_ATTENTE", signers: { none: { status: "SIGNE" } } }, select: { id: true } });
  if (pending.length) {
    const { pdf } = await buildQuotePdf(q.id);
    await db.signatureRequest.updateMany({ where: { id: { in: pending.map((p) => p.id) } }, data: { original: new Uint8Array(pdf), originalHash: sha256(pdf) } });
  }

  if (q.dossierId) {
    const picked = lines.filter((l) => l.optional && l.chosen).map((l) => l.label);
    await db.activity.create({ data: { dossierId: q.dossierId, kind: "QUOTE", body: `☑ Options du devis ${q.number ?? ""} choisies par ${who} : ${picked.length ? picked.join(", ") : "aucune"}` } });
  }
  return true;
}

/** Une demande de signature permet-elle encore de changer les options ? (personne n'a signé) */
export async function optionsEditableForSigner(signerToken: string) {
  const s = await db.signatureSigner.findUnique({
    where: { token: signerToken },
    include: { request: { include: { signers: { select: { status: true } }, quote: { select: { id: true, status: true, lines: true } } } } },
  });
  if (!s || s.status !== "EN_ATTENTE") return null;
  const r = s.request;
  if (r.status !== "EN_ATTENTE" || r.expiresAt < new Date() || !r.quote || ["ACCEPTE", "REFUSE"].includes(r.quote.status)) return null;
  if (r.signers.some((x) => x.status === "SIGNE")) return null;
  return { signer: s, quote: r.quote };
}
