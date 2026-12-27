/** Calculs purs de l'assistant technique (utilisables côté navigateur). */

/** Rôles techniques d'une fiche matériel, utilisés par l'assistant sono & lumière. */
export const TECH_ROLES = [
  { id: "TOP", label: "Enceinte de façade (tête)", sound: true },
  { id: "SUB", label: "Caisson de basses", sound: true },
  { id: "PAR", label: "PAR (couleur sur les murs)", sound: false },
  { id: "WASH", label: "Wash (bain de couleur)", sound: false },
  { id: "LYRE", label: "Lyre (faisceaux, motifs)", sound: false },
  { id: "PIX", label: "Effet pixel / barre LED", sound: false },
  { id: "FUM", label: "Fumée / brouillard", sound: false },
] as const;
export const techRoleLabel = (r: string | null | undefined) => TECH_ROLES.find((x) => x.id === r)?.label ?? "";

/** Public couvert estimé d'après le niveau max constructeur (SPL crête à 1 m).
 *  Repère soirée dansante : 128 dB ≈ 300 personnes pour une paire de têtes, 130 dB ≈ 200 personnes par caisson ;
 *  +3 dB double la surface couverte (le son perd 6 dB à chaque doublement de distance). */
export function capFromSpl(spl: number | null | undefined, role: string | null | undefined) {
  if (!spl || spl < 90 || spl > 160) return null;
  const [ref, base] = role === "SUB" ? [130, 200] : [128, 300];
  const n = base * Math.pow(10, (spl - ref) / 10);
  const step = n < 100 ? 5 : 10;
  return Math.max(10, Math.round(n / step) * step);
}

/** Rendement indicatif (dB à 1 W, 1 m) : SPL max − 10·log10(puissance RMS). Approché : le SPL max est souvent donné en crête. */
export function sensitivity(spl: number | null | undefined, watts: number | null | undefined) {
  return spl && watts && watts > 0 ? Math.round(spl - 10 * Math.log10(watts)) : null;
}

