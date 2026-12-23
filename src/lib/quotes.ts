/** Lignes de devis et calculs (TVA, remise, acompte). */
export type QuoteLine = {
  label: string;
  description?: string;
  quantity: number;
  unitPrice: number; // HT
  vatRate: number; // 20, 10, 5.5, 2.1 ou 0
  unit?: string;
  discount?: number; // remise de la ligne, en %
  optional?: boolean; // ligne proposée en option : hors total tant qu'elle n'est pas retenue
  chosen?: boolean; // option retenue (par le client avant signature, ou saisie par l'équipe)
};

/** La ligne compte-t-elle dans le total ? (une option seulement si elle est retenue) */
export const isIncluded = (l: QuoteLine) => !l.optional || !!l.chosen;
/** Lignes réellement commandées, sans les marques d'option (pour une facture). */
export const includedLines = (lines: QuoteLine[]): QuoteLine[] => lines.filter(isIncluded).map(({ optional: _o, chosen: _c, ...l }) => l);
/** Options proposées, avec leur position dans le devis. */
export const optionLines = (lines: QuoteLine[]) => lines.map((l, index) => ({ ...l, index })).filter((l) => l.optional);

export const UNITS: [string, string][] = [["forfait", "Forfait"], ["piece", "Unité"], ["hour", "Heure"], ["day", "Jour"], ["km", "Km"], ["person", "Personne"]];
export const unitLabel = (u?: string) => UNITS.find(([k]) => k === u)?.[1] ?? u ?? "";

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Remise de ligne bornée entre 0 et 100 %. */
export const lineDiscount = (l: QuoteLine) => Math.max(0, Math.min(100, Number(l.discount) || 0));
/** Prix unitaire après remise de ligne (arrondi au centime, pour rester cohérent avec la facture électronique). */
export const netUnit = (l: QuoteLine) => r2(l.unitPrice * (1 - lineDiscount(l) / 100));
/** Montant HT de la ligne après sa remise. */
export const lineNet = (l: QuoteLine) => r2(l.quantity * netUnit(l));
/** Montant HT de la ligne avant remise. */
export const lineGross = (l: QuoteLine) => r2(l.quantity * l.unitPrice);

/** Totaux : remises de ligne, puis remise globale HT répartie proportionnellement sur les taux de TVA. */
export function totals(all: QuoteLine[], discount = 0) {
  const lines = all.filter(isIncluded);
  const gross = lines.reduce((a, l) => a + lineNet(l), 0);
  const lineDiscounts = lines.reduce((a, l) => a + lineGross(l) - lineNet(l), 0);
  const ratio = gross > 0 ? Math.max(0, gross - discount) / gross : 1;
  let ht = 0;
  let ttc = 0;
  for (const l of lines) {
    const lineHT = lineNet(l) * ratio;
    ht += lineHT;
    ttc += lineHT * (1 + l.vatRate / 100);
  }
  return { grossHT: r2(gross), lineDiscounts: r2(lineDiscounts), totalHT: r2(ht), totalTTC: r2(ttc), vat: r2(ttc - ht) };
}

export const depositOf = (totalTTC: number, percent: number) => r2((totalTTC * percent) / 100);

export function parseLines(json: string): QuoteLine[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
