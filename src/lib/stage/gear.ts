import { capFromSpl } from "@/lib/sonoCalc";
import type { Gear, Role } from "./types";

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Rôle d'un article du parc, d'après sa désignation et sa catégorie. */
export function roleOf(name: string, brand: string | null, category: string): Role {
  const t = norm(`${name} ${brand ?? ""}`);
  if (category === "LUMIERE") {
    if (/wolfmix|dmx/.test(t)) return "dmx";
    if (/video|ecran/.test(t)) return "autre";
    if (/brouillard|hazer|fum/.test(t)) return "fog";
    if (/quad|pix/.test(t)) return "pix";
    if (/\bpars?\b/.test(t)) return "par";
    if (/wash/.test(t)) return "wash";
    if (/lyre|beam|spot/.test(t)) return "lyre";
    return "autre";
  }
  if (category === "SONO") {
    if (/barre|pied|cable/.test(t)) return "autre";
    if (/caisson|subwoofer/.test(t)) return "sub";
    if (/console|x32|flow ?8/.test(t)) return "mixer";
    if (/micro|\bhf\b/.test(t)) return "mic";
    if (/enceinte|colonne/.test(t)) return "top";
    return "autre";
  }
  if (category === "DJ" && /controleur|platine/.test(t)) return "deck";
  if (category === "STRUCTURE" && /facade|booth/.test(t)) return "booth";
  return "autre";
}

/**
 * Repères de capacité (personnes), pas des mesures : pour une tête, la paire en salle ;
 * pour un caisson, une unité seule. D'après la puissance et la taille indiquées dans le nom.
 */
function capacity(role: Role, t: string, w: number) {
  if (role === "top") return w <= 250 ? 60 : w <= 600 ? 120 : /mackie|rcf|\bev\b|qsc|nexo/.test(t) ? 400 : 250;
  if (role === "sub") return /18"|18 pouces/.test(t) ? 195 : w && w <= 350 ? 110 : w <= 700 ? 165 : 180;
  return 0;
}

/** Fiche technique saisie dans Matériel › Réglages techniques : elle l'emporte sur la lecture du nom. */
export type Tech = { techRole?: string | null; techSpl?: number | null; techCapacity?: number | null; techWatts?: number | null; techDmx?: number | null; techUnits?: number | null };
const TECH: Record<string, Role> = { TOP: "top", SUB: "sub", PAR: "par", WASH: "wash", LYRE: "lyre", PIX: "pix", FUM: "fog" };
export const techRoleOf = (r: Role) => Object.entries(TECH).find(([, v]) => v === r)?.[0] ?? null;
/** Marge sur la puissance de la lampe (moteurs, alimentation), appliquée aussi par l'assistant technique. */
export const MARGIN = 1.4;
export type EquipmentRow = Tech & { id: string; name: string; brand: string | null; category: string; stock: number; free: number };
export function toGear(e: EquipmentRow): Gear {
  const role = TECH[e.techRole ?? ""] ?? roleOf(e.name, e.brand, e.category);
  const t = norm(`${e.name} ${e.brand ?? ""}`);
  const mult = t.match(/(\d+)\s*x\s*(\d+)\s*w/);
  const w = mult ? Number(mult[1]) * Number(mult[2]) : Number(t.match(/(\d{2,4})\s*w\b/)?.[1] ?? (role === "lyre" ? t.match(/spot (\d{2,3})\b/)?.[1] : 0) ?? 0) || 0;
  const lot = e.techUnits ? e.techUnits : role === "par" ? Number(t.match(/\bx\s?(\d{1,2})\b/)?.[1] ?? 1) : 1;
  // consommation : lampe annoncée + 40 % (moteurs, alimentation) ; projecteurs sur batterie : rien à brancher
  const watts = /batterie|ez box/.test(t) ? 0 : role === "fog" ? 800 : role === "par" ? w || 40 : role === "pix" ? w || 60 : Math.round((w || 100) * MARGIN);
  return { id: e.id, name: e.name.trim(), brand: e.brand, category: e.category, role, free: e.free, stock: e.stock, unit: Math.max(1, lot), watts: ["lyre", "wash", "par", "pix", "fog"].includes(role) ? (e.techWatts == null ? watts : Math.round(e.techWatts * (role === "fog" ? 1 : MARGIN))) : 0, cap: e.techCapacity || capFromSpl(e.techSpl, e.techRole) || capacity(role, t, w || 1000), dmx: e.techDmx ?? 0 };
}
export const isHeavyFog = (g: Gear) => g.role === "fog" && /lourde|cirrus/.test(norm(`${g.name} ${g.brand ?? ""}`));
export const isHaze = (g: Gear) => g.role === "fog" && /brouillard|hazer/.test(norm(`${g.name} ${g.brand ?? ""}`));
export const mixerKind = (g: Gear) => (/x32|wing/.test(norm(g.name)) ? "x32" : "flow8") as "x32" | "flow8";
/** Deux caissons collés n'additionnent pas tout à fait leur capacité. */
const COUPLING = [1, 1, 0.91, 0.84, 0.8, 0.77, 0.75];
export const subsCap = (units: number[]) => units.reduce((a, b) => a + b, 0) * (COUPLING[Math.min(units.length, 6)] ?? 0.75);
