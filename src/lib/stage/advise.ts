import { isHaze, isHeavyFog, mixerKind, subsCap } from "./gear";
import type { Gear, Item, Kind, Room, StageData, Use } from "./types";

export const isDance = (u: Use) => u === "dj" || u === "groupe";
const OUT = 0.6; // en extérieur, sans murs, la même sono couvre moins de monde

export type SoundPick = { gear: Record<string, number>; cap: number; ok: boolean; label: string };

/** Capacité (personnes) de la sono choisie. null : pas de paire de têtes. */
export function soundCap(all: Gear[], sel: Record<string, number>, use: Use, out: boolean): number | null {
  const tops = all.filter((g) => g.role === "top" && (sel[g.id] ?? 0) >= 2);
  if (!tops.length) return null;
  const top = Math.max(...tops.map((g) => g.cap));
  const subs = all.filter((g) => g.role === "sub").flatMap((g) => Array.from({ length: sel[g.id] ?? 0 }, () => g.cap));
  const low = !isDance(use) ? Infinity : subs.length ? subsCap(subs) : 60;
  return Math.floor((Math.min(top, low) * (out ? OUT : 1)) / 10 + 0.01) * 10;
}

/** Toutes les sonos possibles avec le parc libre, de la plus légère à la plus lourde. */
export function soundOptions(all: Gear[], use: Use, out: boolean): (SoundPick & { subs: number; cost: number })[] {
  const tops = all.filter((g) => g.role === "top" && g.free >= 2);
  const subs = all.filter((g) => g.role === "sub" && g.free > 0).sort((a, b) => a.cap - b.cap);
  const combos: Record<string, number>[] = [{}];
  if (isDance(use)) {
    combos.length = 0;
    for (const s of subs) for (let n = 1; n <= Math.min(2, s.free); n++) combos.push({ [s.id]: n });
    // mélange de modèles : seulement entre gros caissons
    const big = subs.filter((s) => s.cap >= 160);
    if (big.length > 1) { const m: Record<string, number> = {}; let left = 4; for (const s of [...big].reverse()) { const n = Math.min(left, 2, s.free); if (n) m[s.id] = n; left -= n; } combos.push(m); }
    if (!combos.length) combos.push({});
  }
  const out_: (SoundPick & { subs: number; cost: number })[] = [];
  for (const t of tops) for (const c of combos) {
    const gear = { [t.id]: 2, ...c };
    const n = Object.values(c).reduce((a, b) => a + b, 0);
    const cap = soundCap(all, gear, use, out) ?? 0;
    const names = Object.entries(c).map(([id, q]) => `${q} × ${all.find((g) => g.id === id)!.name}`);
    out_.push({ gear, cap, ok: true, subs: n, cost: t.cap / 100 + Object.entries(c).reduce((a, [id, q]) => a + (q * all.find((g) => g.id === id)!.cap) / 50, 0) + (Object.keys(c).length > 1 ? 1 : 0), label: [`2 × ${t.name}`, ...names].join(" + ") });
  }
  return out_.sort((a, b) => a.cost - b.cost);
}
export function adviseSound(all: Gear[], use: Use, guests: number, out: boolean): SoundPick | null {
  const o = soundOptions(all, use, out);
  if (!o.length) return null;
  const hit = o.find((x) => x.cap >= guests);
  return hit ?? { ...o.reduce((a, b) => (b.cap > a.cap ? b : a)), ok: false };
}

/** Éclairage conseillé selon l'ampleur (0 aucun, 1 léger, 2 normal, 3 grand), limité au parc libre. */
export function adviseLight(all: Gear[], use: Use, level: number, out: boolean): Record<string, number> {
  const r: Record<string, number> = {};
  if (!level) return r;
  const by = (role: string) => all.filter((g) => g.role === role && g.free > 0);
  const take = (g: Gear | undefined, n: number) => { if (g) { const q = Math.min(n, g.free - (r[g.id] ?? 0)); if (q > 0) r[g.id] = (r[g.id] ?? 0) + q; } };
  const pars = (units: number) => { for (const g of by("par").sort((a, b) => a.watts - b.watts || a.free - b.free)) { if (units <= 0) break; const q = Math.min(g.free, Math.ceil(units / g.unit)); take(g, q); units -= q * g.unit; } };
  const lyres = by("lyre").filter((g) => g.free >= 2).sort((a, b) => a.watts - b.watts);
  const wash = by("wash")[0];
  if (!isDance(use)) {
    pars(level * 6);
    if (use === "conference" && level === 3) take(wash, 2);
    return r;
  }
  pars(level === 3 ? 12 : 6);
  if (level === 1) take(use === "dj" ? lyres[0] : wash, 2);
  if (level >= 2) take(wash, 4);
  if (level === 2) take([...lyres].sort((a, b) => Math.abs(a.watts - 210) - Math.abs(b.watts - 210))[0], 2);
  if (level === 3) { for (const g of [...lyres].reverse().slice(0, 2)) take(g, 2); take(by("pix")[0], 1); if (use === "dj") take(all.find((g) => isHeavyFog(g) && g.free > 0), 1); }
  if (level >= 2 && !out) take(all.find((g) => isHaze(g) && g.free > 0), 1);
  return r;
}

/** Matériel complet d'une formule. */
export function adviseGear(all: Gear[], o: { use: Use; level: number; guests: number; out: boolean }): Record<string, number> {
  const s = adviseSound(all, o.use, o.guests, o.out)?.gear ?? {};
  const light = adviseLight(all, o.use, o.level, o.out);
  const r = { ...s, ...light };
  const one = (g: Gear | undefined, n = 1) => { if (g && g.free > 0) r[g.id] = Math.min(n, g.free); };
  one(all.find((g) => g.role === "mixer" && mixerKind(g) === (o.use === "groupe" ? "x32" : "flow8")) ?? all.find((g) => g.role === "mixer"));
  if (o.use === "dj") { one(all.find((g) => g.role === "deck")); one(all.find((g) => g.role === "booth")); }
  one(all.filter((g) => g.role === "mic" && g.free > 0).sort((a, b) => b.free - a.free)[0], 2);
  if (all.some((g) => light[g.id] && g.watts > 0)) one(all.find((g) => g.role === "dmx"));
  return r;
}

export function defaultRoom(guests: number): Room {
  const w = Math.round(Math.min(30, Math.max(7, Math.sqrt(guests * 1.7) * 1.05)) * 2) / 2;
  return { w, d: Math.round(w * 1.35 * 2) / 2, h: guests > 150 ? 4 : 3 };
}

const SIZE: Partial<Record<Kind, [number, number]>> = { top: [0.4, 0.4], sub: [0.5, 0.6], lyre: [0.35, 0.35], wash: [0.35, 0.35], par: [0.25, 0.25], pix: [1, 0.2], fog: [0.45, 0.35], regie: [1.6, 0.8], scene: [6, 3.5], piste: [5, 4], table: [1.8, 1.8], porte: [1.2, 0.2], prise: [0.3, 0.3], obstacle: [0.6, 0.6], rappel: [0.4, 0.4], retour: [0.6, 0.4] };
export const sizeOf = (k: Kind) => SIZE[k] ?? [0.5, 0.5];
let seq = 0;
export const uid = () => `${Date.now().toString(36)}${(seq++).toString(36)}`;
export const make = (kind: Kind, name: string, x: number, y: number, p: Partial<Item> = {}): Item => { const [w, d] = sizeOf(kind); return { id: uid(), kind, name, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, w, d, rot: 0, ...p }; };

/** Plan de départ : régie au centre du mur du haut, son de part et d'autre, lumières réparties de façon symétrique. */
export function autoPlan(all: Gear[], s: Pick<StageData, "gear" | "room" | "use" | "ch">): Item[] {
  const { w, d, h } = s.room, cx = w / 2, live = s.use === "groupe";
  const out: Item[] = [];
  const back = live ? 4 : 1.2; // profondeur occupée par la scène ou la régie
  if (live) { const sw = Math.min(w - 2.4, 8); out.push(make("scene", "Scène", cx, 2, { w: Math.max(3, sw), d: 3.2 })); out.push(make("regie", "Régie", w - 1.2, Math.min(d - 1, back + 1.5), { w: 1.2, d: 0.7 })); }
  else out.push(make("regie", s.use === "dj" ? "Régie DJ" : "Pupitre", cx, back));
  if (s.use === "dj") out.push(make("piste", "Piste", cx, Math.min(d - 2, 2.6 + d * 0.2), { w: Math.min(w - 2, Math.max(3, w * 0.5)), d: Math.max(2.5, d * 0.28) }));
  const spread = Math.min(w / 2 - 0.7, live ? 4.6 : Math.max(2, w * 0.3));
  const sel = (role: string) => all.filter((g) => g.role === role && s.gear[g.id]).map((g) => ({ g, n: s.gear[g.id] * g.unit }));
  for (const { g, n } of sel("top")) for (let i = 0; i < n; i++) out.push(i < 2 ? make("top", g.name, cx + (i ? 1 : -1) * spread, live ? back - 0.2 : back + 0.3, { eq: g.id, h: 2, rot: i ? 8 : -8 }) : make("rappel", `Rappel ${g.name}`, i % 2 ? w - 0.8 : 0.8, d * 0.6, { eq: g.id, h: 2 }));
  const subs = sel("sub").flatMap(({ g, n }) => Array.from({ length: n }, () => g));
  subs.forEach((g, i) => out.push(subs.length === 1 ? make("sub", g.name, cx - spread + 0.7, live ? back + 0.1 : back + 0.2, { eq: g.id }) : make("sub", g.name, cx + (i - (subs.length - 1) / 2) * 0.62, live ? back + 0.2 : back + 0.95, { eq: g.id })));
  // lyres : paires symétriques, le premier modèle à l'extérieur
  const ly = sel("lyre").flatMap(({ g, n }) => Array.from({ length: n }, (_, i) => ({ g, i })));
  const L = ly.length;
  const slots = Array.from({ length: L }, (_, i) => (L === 1 ? cx : cx - w * 0.38 + (i * w * 0.76) / (L - 1)));
  const order = Array.from({ length: L }, (_, i) => (i % 2 ? L - 1 - (i - 1) / 2 : i / 2));
  ly.forEach(({ g }, i) => out.push(make("lyre", g.name, slots[order[i]], 0.5, { eq: g.id, h: Math.min(h - 0.5, 2.5) })));
  const corners: [number, number][] = [[0.18, 0.2], [0.82, 0.2], [0.18, 0.55], [0.82, 0.55]];
  sel("wash").flatMap(({ g, n }) => Array.from({ length: n }, () => g)).forEach((g, i) => { const c = corners[i % 4]; out.push(make("wash", g.name, w * c[0], Math.max(live ? 0.6 : 1.8, d * c[1]), { eq: g.id, h: Math.min(h - 0.5, 2.5) })); });
  const pars = sel("par").flatMap(({ g, n }) => Array.from({ length: n }, () => g));
  pars.forEach((g, i) => { const side = i % 2, row = Math.floor(i / 2), rows = Math.ceil(pars.length / 2); out.push(make("par", g.name, side ? w - 0.25 : 0.25, 1 + ((d - 2) * (row + 0.5)) / rows, { eq: g.id, h: 0 })); });
  sel("pix").flatMap(({ g, n }) => Array.from({ length: n }, () => g)).forEach((g, i) => out.push(make("pix", g.name, cx + (i ? 1.1 : L ? -1.1 : 0), back + 0.55, { eq: g.id, h: 1 })));
  sel("fog").flatMap(({ g, n }) => Array.from({ length: n }, () => g)).forEach((g, i) => out.push(make("fog", g.name, cx + (i % 2 ? -1 : 1) * (1.35 + Math.floor(i / 2) * 0.6), back - 0.1, { eq: g.id, h: 0 })));
  return patch(all, out, s.ch);
}

/** Groupes du Wolfmix et adresses DMX à la suite, une sortie (512 canaux) après l'autre. */
export function patch(all: Gear[], items: Item[], ch: Record<string, number>): Item[] {
  const groups = new Map<string, string>(), extra = ["E", "F", "G"];
  let first = true;
  for (const i of items) if (i.eq && isL(i.kind) && !groups.has(i.eq)) groups.set(i.eq, i.kind === "wash" ? "B" : i.kind === "par" ? "C" : i.kind === "fog" ? "D" : i.kind === "pix" ? "H" : first ? ((first = false), "A") : extra.shift() ?? "G");
  let uni = 1, addr = 1;
  const at = new Map<string, { uni: number; addr: number }>();
  for (const eq of groups.keys()) for (const i of items.filter((x) => x.eq === eq && isL(x.kind)).sort((a, b) => a.x - b.x || a.y - b.y)) {
    const n = ch[eq] || all.find((g) => g.id === eq)?.dmx;
    if (!n) continue;
    if (addr + n > 513) { uni++; addr = 1; }
    at.set(i.id, { uni, addr });
    addr += n;
  }
  return items.map((i) => (i.eq && isL(i.kind) ? { ...i, group: i.group && !groups.has(i.eq) ? i.group : groups.get(i.eq), uni: at.get(i.id)?.uni, addr: at.get(i.id)?.addr } : i));
}
const isL = (k: Kind) => k === "lyre" || k === "wash" || k === "par" || k === "pix" || k === "fog";

export const lightWatts = (all: Gear[], sel: Record<string, number>) => Math.round(all.reduce((a, g) => a + (sel[g.id] ?? 0) * g.unit * g.watts, 0) / 50) * 50;

// ---------------- Formules et tarifs ----------------
export type Cat = { id: string; category: string; label: string; unitPrice: number };
export const LEVELS = [
  { id: 1, name: "Essentielle", text: { dj: "Le son qu'il faut, des murs colorés, deux petites lyres.", ceremonie: "Voix claires et une lumière douce.", groupe: "La scène sonorisée, éclairée de face.", conference: "On entend bien, fond de scène coloré." } },
  { id: 2, name: "Ambiance", text: { dj: "Piste baignée de couleur, lyres et brume légère.", ceremonie: "Le lieu entier mis en couleur.", groupe: "Couleurs, faisceaux et brume sur la scène.", conference: "Salle aux couleurs du client." } },
  { id: 3, name: "Grand show", text: { dj: "Faisceaux puissants, effets devant la régie et nuage pour l'ouverture de bal.", ceremonie: "Mise en lumière complète, intérieure et extérieure.", groupe: "Lumière de concert, tous les plans.", conference: "Éclairage de scène complet." } },
] as const;
const nrm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
/** Lignes du catalogue qui composent une formule : le forfait adapté, puis les options selon l'ampleur. */
export function formulaLines(cat: Cat[], pack: Cat | null, use: Use, level: number): Cat[] {
  const find = (c: string, re: RegExp) => cat.find((x) => x.category === c && re.test(nrm(x.label)));
  const base = use === "ceremonie" ? find("SONO", /ceremonie laique/) ?? find("SONO", /ceremonie/) ?? null : pack;
  if (!base) return [];
  const deco = find("LUMIERE", /dancefloor|architectural|ambiance/), fog = find("LUMIERE", /fumee/), mic = find("SONO", /micro sans fil/);
  const extra = level === 1 ? [] : level === 2 ? [deco] : use === "dj" ? [deco, fog, mic] : [deco, mic];
  return [base, ...extra].filter((x): x is Cat => !!x);
}
