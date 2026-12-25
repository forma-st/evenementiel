import { db } from "./db";
import { TZ } from "./format";
import { eventKind, parseServices } from "./presta";
import { MOOD_DEFAULTS, SOS_DEFAULTS, SRC_DEFAULTS } from "./sonoDefaults";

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

/* ---------- réglages personnalisés (Matériel › Réglages techniques) ---------- */

export type TechOverrides = {
  src?: Record<string, { h?: number; b?: [number, number, number][]; c?: string; r?: string; s?: string; f?: string }>;
  sos?: Record<string, [string, string][]>;
  mood?: Record<string, [string, string, string, string][]>; // [moment, lyres, wash, PAR]
};
const OV_KEY = "tech.overrides";

export async function getTechOverrides(): Promise<TechOverrides> {
  const row = await db.setting.findUnique({ where: { key: OV_KEY } });
  try { return row ? JSON.parse(row.value) : {}; } catch { return {}; }
}
export async function saveTechOverrides(o: TechOverrides) {
  const value = JSON.stringify(o);
  await db.setting.upsert({ where: { key: OV_KEY }, create: { key: OV_KEY, value }, update: { value } });
}

/* ---------- parc ---------- */

type Unit = { id: string; name: string; stock: number; cap?: number; watts?: number; dmx?: number; role?: string; units?: number };

/** Parc matériel vu par l'assistant : fiches actives avec un rôle technique, unités en réparation déduites. */
export async function techParc() {
  const items = await db.equipment.findMany({ where: { active: true, techRole: { not: null } }, orderBy: { name: "asc" } });
  const tops: Record<string, Unit> = {}, subs: Record<string, Unit> = {}, fx: Record<string, Unit> = {};
  for (const e of items) {
    const stock = Math.max(0, e.quantity - e.outOfService);
    const name = e.brand && !e.name.toLowerCase().includes(e.brand.toLowerCase()) ? `${e.name} (${e.brand})` : e.name;
    const key = `e${e.id}`;
    if (e.techRole === "TOP") tops[key] = { id: e.id, name, stock, cap: e.techCapacity ?? 150 };
    else if (e.techRole === "SUB") subs[key] = { id: e.id, name, stock, cap: e.techCapacity ?? 150 };
    else if (e.techRole) fx[key] = { id: e.id, name, stock, watts: e.techWatts ?? 0, dmx: e.techDmx ?? 0, role: e.techRole.toLowerCase(), units: e.techUnits ?? 1 };
  }
  return { tops, subs, fx };
}

/* ---------- prestation ---------- */

const persBucket = (g: number | null) => (!g ? null : g < 80 ? 80 : g <= 200 ? 200 : g <= 300 ? 300 : g <= 400 ? 400 : 800);

/** Réglages de départ déduits de la fiche prestation (type d'événement, invités, prestations cochées). */
export function techPrefill(d: { eventType: string; guests: number | null; services: string }) {
  const type = d.eventType === "CONCERT" ? "groupe" : "dj";
  const pre: Record<string, unknown> = { type };
  const pers = persBucket(d.guests);
  if (pers) pre.pers = pers;
  const services = parseServices(d.services);
  if (services.length && !services.includes("LUMIERE")) pre.lvl = 0;
  const note = [
    `${eventKind(d.eventType).label}`,
    d.guests ? `${d.guests} invités` : null,
    services.length ? (services.includes("LUMIERE") ? "éclairage prévu" : "pas d'éclairage prévu") : null,
  ].filter(Boolean).join(", ");
  return { pre, note: `Repris de la fiche : ${note}. Pour une cérémonie ou une conférence, choisis-la au-dessus.` };
}

export function parseTechState(s: string | null | undefined): Record<string, unknown> | null {
  if (!s) return null;
  try { const v = JSON.parse(s); return v && typeof v === "object" ? v : null; } catch { return null; }
}

/** Résumé lisible de l'état enregistré (fiche prestation). */
export function techSummary(st: Record<string, unknown> | null) {
  if (!st) return null;
  const TYPES: Record<string, string> = { dj: "Soirée DJ", ceremonie: "Cérémonie", groupe: "Groupe live", conference: "Conférence" };
  const count = (o: unknown) => (o && typeof o === "object" ? Object.keys(o).length : 0);
  return { type: TYPES[String(st.type)] ?? "Soirée DJ", pers: Number(st.pers) || null, plugged: count(st.plug), tuned: count(st.tuned), loaded: count(st.load) };
}

/* ---------- page ---------- */

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
/** JSON sûr dans une balise <script> */
const safeJson = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
const VERSION = (process.env.VERCEL_GIT_COMMIT_SHA ?? "dev").slice(0, 8);

export type SonoConfig = {
  dossier: { id: string; title: string; reference: string; when: string | null } | null;
  backUrl: string;
  parc: Awaited<ReturnType<typeof techParc>>;
  over: TechOverrides;
  state: Record<string, unknown> | null;
  savedAt: number | null;
  prefill?: Record<string, unknown>;
  prefillNote?: string;
  saveUrl?: string;
  reserveUrl?: string;
  prepUrl?: string;
};

export const whenLabel = (d: Date | null) => (d ? new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: TZ }).format(d) : null);

export function sonoHtml(cfg: SonoConfig) {
  const title = cfg.dossier ? `Technique · ${cfg.dossier.title}` : "Assistant technique";
  const ctx = cfg.dossier ? [cfg.dossier.reference, cfg.dossier.title, cfg.dossier.when].filter(Boolean).join(" · ") : "Sans prestation : enregistré sur cet appareil";
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#101a35">
<title>${esc(title)}</title>
<link rel="stylesheet" href="/sono/app.css?v=${VERSION}">
</head>
<body>
<header class="top">
<a class="ic" href="${esc(cfg.backUrl)}" aria-label="${cfg.dossier ? "Retour à la fiche prestation" : "Retour au matériel"}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a>
<h1><button type="button" class="tape" id="resume" data-a="tab" data-v="preparer"></button><span class="ctx">${esc(ctx)}</span></h1>
<span class="sync" id="sync" role="status"></span>
<button type="button" class="ic" id="theme" aria-label="Passer en affichage nuit ou jour"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/></svg></button>
</header>
<nav aria-label="Étapes de la prestation">
<a href="#preparer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h12v10H3zM15 10h4l2 3v4h-6"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/></svg>Préparer</a>
<a href="#brancher"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4"/></svg>Brancher</a>
<a href="#regler"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3v18M12 3v18M18 3v18"/><path d="M4 15h4M10 8h4M16 13h4" stroke-width="4"/></svg>Régler</a>
<a href="#lumiere"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c1 .9 1.3 1.5 1.3 2.5h5.4c0-1 .3-1.6 1.3-2.5A6 6 0 0 0 12 3z"/></svg>Lumière</a>
<a href="#sos" class="sos"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l10 18H2zM12 10v5M12 18v.1"/></svg>SOS</a>
<a href="#outils"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2"/></svg>Outils</a>
</nav>
<main>
<section id="v-preparer" class="stack" aria-label="Préparer"></section>
<section id="v-brancher" class="stack" aria-label="Brancher" hidden></section>
<section id="v-regler" class="stack" aria-label="Régler" hidden></section>
<section id="v-lumiere" class="stack" aria-label="Lumière" hidden></section>
<section id="v-sos" class="stack" aria-label="SOS" hidden></section>
<section id="v-outils" class="stack" aria-label="Outils" hidden>
<div class="two stack">
<div class="box stack"><h2>Retard des enceintes de rappel</h2>
<p>Mesure au télémètre de l'enceinte de façade jusqu'au rappel du même côté. Les deux regardent dans la même direction.</p>
<div id="dl"></div>
<button type="button" class="alt" data-a="addrap" id="addrap">Ajouter un rappel</button>
<p id="dlinfo" class="sm muted"></p><p id="dlwarn" class="warn" role="status"></p>
<details><summary>Température, marge, liaison sans fil</summary>
<div class="unit"><label for="d-temp">Température de l'air</label><span class="unit"><input type="number" id="d-temp" data-d="temp" inputmode="decimal"> °C</span></div>
<div class="unit"><label for="d-marge">Marge pour garder le son côté scène</label><span class="unit"><input type="number" id="d-marge" data-d="marge" inputmode="decimal"> ms</span></div>
<div class="unit"><label for="d-lat">Latence de la liaison sans fil</label><span class="unit"><input type="number" id="d-lat" data-d="lat" inputmode="decimal"> ms</span></div>
</details></div>
<div class="stack">
<div class="box stack"><h2>Trouver la note qui siffle</h2>
<p>Lance le son, puis glisse jusqu'à entendre la même note que le sifflement.</p>
<p class="hz"><span id="hz">1000</span> Hz</p>
<label for="fq" class="sm muted">Du grave vers l'aigu</label><input type="range" id="fq" min="0" max="1000" value="500" step="1">
<div class="tri"><button type="button" class="alt" data-a="note" data-v="-1">Plus grave</button><button type="button" class="alt" data-a="son" data-v="sinus" id="s-sinus" aria-pressed="false">Écouter</button><button type="button" class="alt" data-a="note" data-v="1">Plus aigu</button></div>
<p id="hzdo" role="status"></p></div>
<div class="box stack"><h2>Tester les enceintes</h2>
<p>Branche ce téléphone sur la voie musique. Monte le volume doucement : le bruit rose est fort.</p>
<div class="tri"><button type="button" class="alt" data-a="son" data-v="gauche" id="s-gauche" aria-pressed="false">Gauche</button><button type="button" class="alt" data-a="son" data-v="droite" id="s-droite" aria-pressed="false">Droite</button><button type="button" class="alt" data-a="son" data-v="rose" id="s-rose" aria-pressed="false">Les deux</button></div>
<p class="sm muted" id="sonmsg" role="status">Pas de son sur iPhone ? Désactive le mode silencieux.</p></div>
</div></div>
</section>
</main>
<div class="toast" id="toast" role="status" hidden><span id="toastt"></span><button type="button" data-a="undo">Annuler</button></div>
<script>window.SONO=${safeJson({ ...cfg, defs: { SRC: SRC_DEFAULTS, SOS: SOS_DEFAULTS, MOOD: MOOD_DEFAULTS } })};</script>
<script src="/sono/app.js?v=${VERSION}"></script>
</body>
</html>`;
}

export const htmlResponse = (html: string) =>
  new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" } });
