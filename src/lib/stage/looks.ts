import type { Use } from "./types";

/** Ambiances : couleurs et consigne par famille de projecteurs. */
export type Look = { name: string; colors: string[]; lyre: string; wash: string; par: string; move: "off" | "slow" | "fast" };
const W = "#fff1cf", A = "#ffab2e", R = "#ef3340", B = "#2f63ff", C = "#35c8f0", M = "#e8369f", V = "#8a45ff";
const L = (name: string, colors: string[], move: Look["move"], lyre: string, wash: string, par: string): Look => ({ name, colors, move, lyre, wash, par });
export const LOOKS: Record<Use, Look[]> = {
  dj: [
    L("Dancefloor", [M, C, V], "fast", "Balayage au tempo, motifs", "Une couleur sur deux, alternée", "Chenillard lent"),
    L("Accueil", [A, W], "slow", "Fixes vers le plafond, un motif doux", "Ambre à 30 %", "Ambre fixe sur les murs"),
    L("Repas", [A, "#ff7a3c"], "off", "Éteintes", "Éteintes, ou ambre très bas", "Ambre à 40 %, sans mouvement"),
    L("Discours", [W, A], "off", "Éteintes", "Blanc chaud fixe vers l'orateur, jamais dans ses yeux", "Ambre à 30 %"),
    L("Ouverture de bal", [B, W], "slow", "Blanc, rotation très lente avec prisme", "Bleu fixe sur la piste", "Bleu à 40 %, fumée lourde maintenant"),
    L("Temps fort", [W, R], "fast", "Tout blanc, rapide, sur le refrain", "Flash bref, puis noir", "Rouge plein"),
    L("Slow", [B, V], "slow", "Lentes, croisées au plafond", "Bleu à 40 %", "Violet fixe"),
    L("Fin de soirée", [A, W], "off", "Éteintes", "Blanc chaud à 60 %", "Ambre : on y voit pour partir"),
  ],
  ceremonie: [
    L("Accueil", [A, W], "off", "Aucune", "Aucune", "Ambre fixe derrière l'officiant"),
    L("Cérémonie", [W, W], "off", "Aucune", "Aucune", "Blanc chaud, aucun changement"),
    L("Cocktail", [A, M], "off", "Aucune", "Aucune", "Ambre et rose, fixes"),
  ],
  groupe: [
    L("Morceau rapide", [R, A, W], "fast", "Balayage au tempo", "Rouge et ambre alternés", "Rouge plein"),
    L("Ballade", [B, A], "slow", "Lentes, derrière le chanteur", "Ambre de face à 40 %", "Bleu sur le fond"),
    L("Solo", [W, V], "slow", "Croisées sur le musicien", "Violet bas", "Violet à 30 %"),
    L("Entre deux morceaux", [B, B], "off", "Éteintes", "Bleu à 30 %", "Bleu à 30 %"),
    L("Salut", [W, A], "slow", "Vers le public, au-dessus des têtes", "Blanc chaud plein", "Ambre plein"),
  ],
  conference: [
    L("Accueil", [C, W], "off", "Aucune", "Blanc fixe", "À la couleur du client"),
    L("Prise de parole", [W, C], "off", "Aucune", "Blanc à 45 degrés, de chaque côté", "Couleur du client à 30 %, sans bouger"),
    L("Pause", [A, W], "off", "Aucune", "Blanc chaud bas", "Ambre fixe"),
  ],
};
/** Photos de vos évènements, montrées à côté du rendu dessiné. */
export const REAL_PHOTOS: Record<Use, string[]> = {
  dj: ["/vitrine/evenement-1.jpg", "/vitrine/evenement-2.jpg", "/vitrine/evenement-21.jpg"],
  ceremonie: ["/vitrine/evenement-40.jpg", "/vitrine/mariage-2.jpg"],
  groupe: ["/vitrine/evenement-4.jpg", "/vitrine/evenement-37.jpg", "/vitrine/evenement-9.jpg"],
  conference: ["/vitrine/evenement-39.jpg", "/vitrine/evenement-42.jpg", "/vitrine/evenement-41.jpg"],
};
