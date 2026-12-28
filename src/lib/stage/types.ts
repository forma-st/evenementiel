/** Installation d'une prestation : formule, visite, plan de scène et de feux. Mesures en mètres. */
export type Use = "dj" | "ceremonie" | "groupe" | "conference";
export type Role = "top" | "sub" | "mixer" | "deck" | "mic" | "lyre" | "wash" | "par" | "pix" | "fog" | "dmx" | "booth" | "autre";
export type Kind = "regie" | "scene" | "piste" | "table" | "porte" | "prise" | "obstacle" | "rappel" | "retour" | "top" | "sub" | "lyre" | "wash" | "par" | "pix" | "fog";

/** Article du parc, compris par le module. */
export type Gear = { id: string; name: string; brand: string | null; category: string; role: Role; free: number; stock: number; unit: number; watts: number; cap: number; dmx: number };
/** Élément posé sur le plan. x, y : centre, depuis le coin en haut à gauche (le haut = mur de la régie). */
export type Item = { id: string; kind: Kind; name: string; eq?: string; x: number; y: number; w: number; d: number; rot: number; h?: number; group?: string; uni?: number; addr?: number };
export type Room = { w: number; d: number; h: number };
/** Réponses de la préparation : elles décident de la console, des micros, des retours et des rappels. */
export type Opts = { mics: number; kind: "hf" | "fil"; live: boolean; ret: number; rap: "auto" | "oui" | "non"; lines: number; battery: boolean; hours: number };
export const defaultOpts = (u: Use): Opts => ({ mics: u === "groupe" ? 12 : u === "conference" ? 4 : 2, kind: u === "groupe" ? "fil" : "hf", live: false, ret: u === "groupe" ? 3 : 0, rap: "auto", lines: 2, battery: false, hours: u === "dj" ? 6 : 4 });
export type StageData = {
  v: 1; use: Use; level: number; guests: number; out: boolean; room: Room;
  gear: Record<string, number>; items: Item[]; ch: Record<string, number>; mood: number; opts: Opts;
};
export type Visit = { power: string; access: string; limits: string; smoke: "" | "ok" | "non"; notes: string };
export type Photo = { id: string; url: string; caption: string };
export type Placement = { role: Kind; x: number; y: number; rot: number; h: number; pourquoi: string };
export type Analysis = { at: string; by: string; resume: string; mur_regie: string; salle: Room & { fiabilite: "mesure" | "estimee" }; placements: Placement[]; son: string[]; lumiere: string[]; alertes: string[]; a_verifier: string[] };

export const USES: { id: Use; label: string; icon: string }[] = [
  { id: "dj", label: "Soirée DJ", icon: "🎧" }, { id: "ceremonie", label: "Cérémonie", icon: "🕊" },
  { id: "groupe", label: "Groupe live", icon: "🎸" }, { id: "conference", label: "Conférence", icon: "🎤" },
];
export const useOf = (eventType: string): Use => (eventType === "CONCERT" ? "groupe" : "dj");
export const EMPTY_VISIT: Visit = { power: "", access: "", limits: "", smoke: "", notes: "" };
export const isLight = (k: Kind) => k === "lyre" || k === "wash" || k === "par" || k === "pix" || k === "fog";
export const isSound = (k: Kind) => k === "top" || k === "sub" || k === "rappel" || k === "retour";

const num = (v: unknown, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n * 100) / 100)) : d; };
const str = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");
const KINDS: Kind[] = ["regie", "scene", "piste", "table", "porte", "prise", "obstacle", "rappel", "retour", "top", "sub", "lyre", "wash", "par", "pix", "fog"];
export const isKind = (k: unknown): k is Kind => KINDS.includes(k as Kind);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const counts = (v: unknown, hi: number) => Object.fromEntries(Object.entries(obj(v)).slice(0, 200).map(([k, n]) => [k.slice(0, 60), Math.round(num(n, 0, hi, 0))]).filter(([, n]) => (n as number) > 0)) as Record<string, number>;

function cleanOpts(v: unknown, use: Use): Opts {
  const r = obj(v), d = defaultOpts(use);
  return {
    mics: Math.round(num(r.mics, 1, 32, d.mics)), kind: r.kind === "hf" || r.kind === "fil" ? r.kind : d.kind, live: r.live === true, ret: Math.round(num(r.ret, 0, 8, d.ret)),
    rap: r.rap === "oui" || r.rap === "non" ? r.rap : "auto", lines: Math.round(num(r.lines, 1, 9, d.lines)), battery: r.battery === true, hours: Math.round(num(r.hours, 1, 24, d.hours)),
  };
}
export function cleanRoom(v: unknown, d: Room): Room {
  const r = obj(v);
  return { w: num(r.w, 3, 80, d.w), d: num(r.d, 3, 80, d.d), h: num(r.h, 2, 20, d.h) };
}

/** Données venues du navigateur ou de la base : bornées et complétées, jamais de confiance aveugle. */
export function cleanData(raw: unknown, def: StageData): StageData {
  const r = obj(raw);
  const room = cleanRoom(r.room, def.room);
  const use = USES.some((u) => u.id === r.use) ? (r.use as Use) : def.use;
  return {
    v: 1,
    use,
    level: Math.round(num(r.level, 0, 3, def.level)),
    guests: Math.round(num(r.guests, 1, 5000, def.guests)),
    out: typeof r.out === "boolean" ? r.out : def.out,
    room,
    gear: r.gear ? counts(r.gear, 99) : def.gear,
    items: Array.isArray(r.items) ? r.items.slice(0, 200).map(obj).filter((i) => isKind(i.kind)).map((i, n) => ({
      id: str(i.id, 40) || `i${n}`, kind: i.kind as Kind, name: str(i.name, 80), ...(i.eq ? { eq: str(i.eq, 60) } : {}),
      x: num(i.x, 0, room.w, room.w / 2), y: num(i.y, 0, room.d, room.d / 2), w: num(i.w, 0.1, 40, 0.5), d: num(i.d, 0.1, 40, 0.5), rot: Math.round(num(i.rot, -360, 360, 0)),
      ...(i.h != null ? { h: num(i.h, 0, 20, 2) } : {}), ...(i.group ? { group: str(i.group, 2) } : {}), ...(i.uni ? { uni: num(i.uni, 1, 4, 1) } : {}), ...(i.addr ? { addr: Math.round(num(i.addr, 1, 512, 1)) } : {}),
    })) : def.items,
    ch: counts(r.ch, 512),
    mood: Math.round(num(r.mood, 0, 20, 0)),
    opts: cleanOpts(r.opts, use),
  };
}
export function cleanVisit(v: unknown): Visit {
  const r = obj(v);
  return { power: str(r.power, 1000), access: str(r.access, 1000), limits: str(r.limits, 1000), smoke: r.smoke === "ok" || r.smoke === "non" ? r.smoke : "", notes: str(r.notes, 4000) };
}
export const parse = (s: string | null | undefined): unknown => { try { return s ? JSON.parse(s) : null; } catch { return null; } };
export const parsePhotos = (s: string | null | undefined): Photo[] => { const p = parse(s); return Array.isArray(p) ? (p as Photo[]).filter((x) => x && typeof x.url === "string") : []; };
