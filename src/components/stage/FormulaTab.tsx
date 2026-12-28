"use client";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { applySuggestion } from "@/app/(staff)/prestations/gear-suggest-actions";
import { LEVELS, adviseGear, alerts, applySound, autoPlan, defaultRoom, facadeOf, formulaLines, isDance, setQty, soundCap, soundChoices, soundOptions, type Cat } from "@/lib/stage/advise";
import { LOOKS, REAL_PHOTOS } from "@/lib/stage/looks";
import { USES, defaultOpts, type Gear, type Opts, type StageData, type Use, type Visit } from "@/lib/stage/types";
import { eur } from "@/lib/format";
import { pickPack } from "@/lib/packs";
import { toast } from "@/lib/toast";
import { SceneView } from "./SceneView";
import type { Setter } from "./InstallationApp";

const chip = (on: boolean) => `min-h-11 rounded-xl px-4 text-sm font-medium ring-1 ${on ? "bg-brand-600 text-[#fff] ring-brand-600" : "bg-white text-slate-700 ring-slate-200 hover:bg-slate-50"}`;

const TONE = { bad: "bg-rose-500", warn: "bg-amber-500", info: "bg-sky-500" };
const GROUPS: [string, string[]][] = [["Enceintes et caissons", ["top", "sub"]], ["Régie et micros", ["mixer", "deck", "mic", "booth", "dmx"]], ["Lumière", ["wash", "lyre", "pix", "par", "fog"]]];

function Choice<T extends string | number | boolean>({ label, value, options, onPick }: { label: string; value: T; options: [T, string][]; onPick: (v: T) => void }) {
  return <div role="group" aria-label={label}><span className="label">{label}</span><div className="flex flex-wrap gap-2">{options.map(([v, l]) => <button key={String(v)} type="button" aria-pressed={v === value} className={chip(v === value)} onClick={() => onPick(v)}>{l}</button>)}</div></div>;
}
function Num({ label, value, min, max, unit, onSet }: { label: string; value: number; min: number; max: number; unit?: string; onSet: (n: number) => void }) {
  return <label className="block"><span className="label">{label}</span><span className="flex items-center gap-2"><input type="number" min={min} max={max} inputMode="numeric" key={value} defaultValue={value} className="input min-h-11 w-24" onBlur={(e) => { const v = Math.min(max, Math.max(min, Math.round(Number(e.target.value) || value))); if (v !== value) onSet(v); else e.target.value = String(value); }} />{unit}</span></label>;
}

export function FormulaTab({ visit, setVisit, id, gear, data, set, cap, catalog, eventType, canQuote, reserved, next }: { visit: Visit; setVisit: (v: Partial<Visit>) => void; id: string; gear: Gear[]; data: StageData; set: Setter; cap: number | null; catalog: Cat[]; eventType: string; canQuote: boolean; reserved: Record<string, number>; next: () => void }) {
  const [pending, run] = useTransition();
  const [look, setLook] = useState(0);
  const looks = LOOKS[data.use], L = looks[Math.min(look, looks.length - 1)];
  const { use, guests, out, opts } = data;
  const noFog = visit.smoke === "non";
  const [full, setFull] = useState(false);
  const pack = useMemo(() => pickPack(catalog.filter((c) => c.category === "PACK"), eventType, guests), [catalog, eventType, guests]);
  const cards = useMemo(() => LEVELS.map((l) => {
    const room = data.room;
    const g = adviseGear(gear, { use, level: l.id, guests, out, opts, room, noFog });
    const lines = formulaLines(catalog, pack, use, l.id);
    return { ...l, gear: g, room, items: autoPlan(gear, { gear: g, room, use, ch: {}, opts }), lines, price: lines.reduce((a, x) => a + x.unitPrice, 0), cap: soundCap(gear, g, use, out) };
  }), [gear, use, guests, out, catalog, pack, opts, data.room, noFog]);
  const choose = (c: (typeof cards)[number]) => set((d) => ({ ...d, level: c.id, gear: c.gear, items: autoPlan(gear, { gear: c.gear, room: d.room, use: d.use, ch: d.ch, opts: d.opts }) }));
  const change = (p: Partial<StageData>) => set((d) => { const room = p.guests ? defaultRoom(p.guests) : d.room, n = { ...d, ...p, room, opts: p.use ? { ...defaultOpts(p.use), lines: d.opts.lines, battery: d.opts.battery } : d.opts }; const g = adviseGear(gear, { ...n, noFog }); return { ...n, room, gear: g, items: autoPlan(gear, { gear: g, room, use: n.use, ch: n.ch, opts: n.opts }), mood: 0 }; });
  /** Réponse qui ne concerne que le son : les lumières et le plan déplacé à la main restent en place. */
  const answer = (p: Partial<Opts>) => set((d) => applySound(gear, { ...d, opts: { ...d.opts, ...p } }));
  const choices = useMemo(() => soundChoices(gear, use, guests, out), [gear, use, guests, out]);
  const todo = useMemo(() => alerts(gear, data, visit.smoke), [gear, data, visit.smoke]);
  const options = useMemo(() => soundOptions(gear, use, out), [gear, use, out]);
  const top = facadeOf(gear, data.gear);
  // un ou deux caissons : même tête, même modèle
  const sub = gear.find((g) => g.role === "sub" && data.gear[g.id]);
  const duel = top && sub && isDance(use) ? [1, 2].filter((n) => n <= sub.free).map((n) => { const g = { [top.id]: 2, [sub.id]: n }; return { n, g, cap: soundCap(gear, g, use, out) ?? 0 }; }) : [];
  const swapSound = (g: Record<string, number>) => set((d) => applySound(gear, d, g));
  const same = (g: Record<string, number>) => gear.filter((x) => x.role === "sub").every((x) => (g[x.id] ?? 0) === (data.gear[x.id] ?? 0)) && !!top && (g[top.id] ?? 0) >= 2;
  const list = gear.filter((g) => data.gear[g.id]);
  const diff = list.some((g) => reserved[g.id] !== data.gear[g.id]);
  const verdict = (c: number) => (c >= guests * 1.15 ? { t: "À l'aise", c: "text-emerald-700" } : c >= guests ? { t: "Juste", c: "text-amber-700" } : { t: "Trop petit", c: "text-rose-700" });

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end gap-x-6 gap-y-4">
        <div><span className="label">Type d&apos;installation</span><div className="flex flex-wrap gap-2">{USES.map((u) => <button key={u.id} type="button" aria-pressed={use === u.id} className={chip(use === u.id)} onClick={() => { setLook(0); change({ use: u.id as Use }); }}>{u.icon} {u.label}</button>)}</div></div>
        <label className="block"><span className="label">Personnes</span><input type="number" min="1" max="5000" inputMode="numeric" key={guests} defaultValue={guests} className="input min-h-11 w-28" onBlur={(e) => { const v = Math.min(5000, Math.max(1, Number(e.target.value) || guests)); if (v !== guests) change({ guests: v }); }} /></label>
        <div><span className="label">Où</span><div className="flex gap-2">{[false, true].map((o) => <button key={String(o)} type="button" aria-pressed={out === o} className={chip(out === o)} onClick={() => change({ out: o })}>{o ? "Dehors" : "En salle"}</button>)}</div></div>
        <Num label="Profondeur à couvrir" value={Math.round(data.room.d)} min={3} max={80} unit="m" onSet={(v) => set((d) => applySound(gear, { ...d, room: { ...d.room, d: v }, items: d.items.map((i) => (i.y > v ? { ...i, y: v } : i)) }))} />
        <Num label={use === "groupe" ? "Entrées sur scène" : "Micros"} value={opts.mics} min={1} max={32} onSet={(v) => answer({ mics: v })} />
        {use === "groupe" ? <Num label="Retours de scène" value={opts.ret} min={0} max={8} onSet={(v) => answer({ ret: v })} /> : <Choice label="Type de micro" value={opts.kind} options={[["hf", "Sans fil"], ["fil", "Filaire"]]} onPick={(v) => answer({ kind: v })} />}
        {use === "dj" && <Choice label="Artiste en direct" value={opts.live} options={[[false, "Non"], [true, "Oui"]]} onPick={(v) => answer({ live: v })} />}
        <Choice label="Enceintes de rappel" value={opts.rap} options={[["auto", "Conseil"], ["oui", "Oui"], ["non", "Non"]]} onPick={(v) => answer({ rap: v })} />
        <Choice label="Fumée" value={visit.smoke} options={[["ok", "Accord reçu"], ["", "À demander"], ["non", "Interdite"]]} onPick={(v) => setVisit({ smoke: v })} />
        <Choice label="Courant" value={opts.battery ? 0 : Math.min(3, opts.lines)} options={[[1, "1 ligne"], [2, "2 lignes"], [3, "3 ou plus"], [0, "Batterie"]]} onPick={(v) => set((d) => ({ ...d, opts: { ...d.opts, battery: v === 0, lines: v || d.opts.lines } }))} />
        {opts.battery && <Num label="Durée" value={opts.hours} min={1} max={24} unit="h" onSet={(v) => set((d) => ({ ...d, opts: { ...d.opts, hours: v } }))} />}
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">Trois formules, avec votre matériel</h2><div className="flex max-w-full gap-1 overflow-x-auto" role="group" aria-label="Ambiance du rendu">{looks.slice(0, 5).map((l, i) => <button key={l.name} type="button" aria-pressed={i === look} onClick={() => setLook(i)} className={`flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-sm ${i === look ? "bg-white font-semibold shadow-sm ring-1 ring-slate-200" : "text-slate-600"}`}><span className="flex overflow-hidden rounded-full">{l.colors.map((c, j) => <i key={j} className="h-3.5 w-2.5" style={{ background: c }} />)}</span>{l.name}</button>)}</div></div>
        <div className="grid gap-4 lg:grid-cols-3">
          {cards.map((c) => {
            const on = data.level === c.id;
            const lights = gear.filter((g) => c.gear[g.id] && ["lyre", "wash", "par", "pix", "fog"].includes(g.role));
            return (
              <article key={c.id} className={`card flex flex-col overflow-hidden ${on ? "ring-3 ring-brand-600" : ""}`}>
                <SceneView items={c.items} room={c.room} look={L} crowd={guests} className="block aspect-video w-full" label={`Rendu dessiné de la formule ${c.name}, ambiance ${L.name}`} />
                <div className="flex flex-1 flex-col gap-3 p-5">
                  <div className="flex items-baseline justify-between gap-2"><h3 className="text-xl font-semibold">{c.name}</h3>{catalog.length > 0 && <span className="text-xl font-semibold">{c.price ? eur(c.price) : <span className="text-sm font-normal text-slate-500">à chiffrer</span>}</span>}</div>
                  <p className="text-sm text-slate-600">{c.text[use]}</p>
                  <ul className="space-y-1 text-sm">{[...gear.filter((g) => c.gear[g.id] && (g.role === "top" || g.role === "sub")), ...lights].map((g) => <li key={g.id} className="flex gap-2"><b className="w-6 shrink-0 text-right">{c.gear[g.id]}</b><span>{g.name}</span></li>)}</ul>
                  {c.cap != null && c.cap < guests && <p className="text-sm font-medium text-amber-700">Son juste pour {guests} personnes : prévoyez un renfort.</p>}
                  {c.lines.length > 0 && <details className="text-sm"><summary className="cursor-pointer py-1 text-link-600">Détail du prix</summary><ul className="mt-1 space-y-1 text-slate-600">{c.lines.map((l) => <li key={l.id} className="flex justify-between gap-3"><span>{l.label}</span><span className="shrink-0">{eur(l.unitPrice)}</span></li>)}</ul></details>}
                  <div className="mt-auto flex flex-wrap gap-2 pt-1"><button type="button" onClick={() => choose(c)} aria-pressed={on} className={`${on ? "btn-secondary" : "btn-primary"} min-h-11 flex-1`}>{on ? "Formule choisie" : "Choisir"}</button>{canQuote && c.lines.length > 0 && <Link href={`/devis/nouveau?dossierId=${id}&lignes=${c.lines.map((l) => l.id).join(",")}`} className="btn-secondary min-h-11">Devis</Link>}</div>
                </div>
              </article>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-slate-500">Images : rendus dessinés à partir du plan, pas des photos. Prix : lignes actives de votre Catalogue.</p>
      </section>

      {todo.length > 0 && <section className="card p-5"><h2 className="font-semibold">À régler avant</h2><ul className="mt-2 divide-y divide-slate-100">{todo.map((a) => <li key={a.title} className="flex gap-3 py-3 text-sm"><i className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${TONE[a.tone]}`} /><span><b className="block">{a.title}</b><span className="text-slate-600">{a.text}</span></span></li>)}</ul></section>}

      <section><h2 className="mb-3 text-lg font-semibold">Photos de vos évènements</h2><div className="flex gap-3 overflow-x-auto pb-1">{REAL_PHOTOS[use].map((u) => <img key={u} src={u} alt="Évènement photographié par votre équipe" loading="lazy" className="h-40 w-auto rounded-xl" />)}</div></section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card space-y-4 p-5">
          <h2 className="font-semibold">Sono</h2>
          {!choices.length ? <p className="text-sm text-amber-700">Aucune paire d&apos;enceintes libre ce jour-là.</p> : <div className="grid gap-3 sm:grid-cols-3" role="group" aria-label="Sono proposée">{choices.map(({ tag, pick }) => { const on = same(pick.gear); return <button key={tag} type="button" aria-pressed={on} onClick={() => swapSound(pick.gear)} className={`rounded-xl bg-white p-4 text-left ${on ? "ring-3 ring-brand-600" : "ring-1 ring-slate-200"}`}><span className="block text-xs text-slate-500">{tag}</span><span className="block text-sm font-semibold">{pick.label}</span><span className={`block text-xs font-medium ${verdict(pick.cap).c}`}>jusqu&apos;à {pick.cap} pers. environ</span></button>; })}</div>}
          {cap != null && <div className="relative h-3 rounded bg-slate-100" role="img" aria-label={`Sono pour environ ${cap} personnes, ${guests} attendues`}><i className={`block h-full rounded ${cap >= guests * 1.15 ? "bg-emerald-500" : cap >= guests ? "bg-amber-500" : "bg-rose-500"}`} style={{ width: `${(100 * cap) / (Math.max(cap, guests) * 1.1)}%` }} /><i className="absolute -inset-y-1 w-0.5 bg-slate-900" style={{ left: `${(100 * guests) / (Math.max(cap, guests) * 1.1)}%` }} /></div>}
          {duel.length > 1 && gear.filter((g) => g.role === "sub" && data.gear[g.id]).length === 1 && <div className="grid grid-cols-2 gap-3" role="group" aria-label="Un ou deux caissons">{duel.map((x) => { const v = verdict(x.cap), on = data.gear[sub!.id] === x.n; return <button key={x.n} type="button" aria-pressed={on} onClick={() => swapSound(x.g)} className={`rounded-xl bg-white p-4 text-left ${on ? "ring-3 ring-brand-600" : "ring-1 ring-slate-200"}`}><span className="block font-semibold">{x.n === 1 ? "1 caisson" : "2 caissons"}</span><span className={`block text-lg font-semibold ${v.c}`}>{v.t}</span><span className="block text-xs text-slate-500">jusqu&apos;à {x.cap} pers. environ</span></button>; })}</div>}
          <label className="block"><span className="label">Autre combinaison</span><select className="input min-h-11" value="" onChange={(e) => { const o = options[Number(e.target.value)]; if (o) swapSound(o.gear); }}><option value="">Choisir…</option>{options.map((o, i) => <option key={i} value={i}>{o.label} (environ {o.cap} pers.)</option>)}</select></label>
          {cap != null && <p className="text-sm">Sélection actuelle : <b className={verdict(cap).c}>{verdict(cap).t.toLowerCase()}</b>, environ {cap} personnes. <span className="text-slate-500">Repère d&apos;après les fiches, pas une mesure.</span></p>}
        </section>
        <section className="card space-y-3 p-5">
          <h2 className="font-semibold">Matériel retenu</h2>
          {GROUPS.map(([label, roles]) => { const rows = gear.filter((g) => roles.includes(g.role) && (full ? g.free > 0 || data.gear[g.id] : data.gear[g.id])); return rows.length > 0 && <div key={label}><h3 className="text-xs font-semibold text-slate-500">{label}</h3><ul className="divide-y divide-slate-100 text-sm">{rows.map((g) => { const n = data.gear[g.id] ?? 0, as = [...new Set(data.items.filter((i) => i.eq === g.id && (i.kind === "rappel" || i.kind === "retour")).map((i) => (i.kind === "rappel" ? "en rappel" : "en retour")))].join(", "); return <li key={g.id} className="flex items-center gap-3 py-1.5"><span className="min-w-0 flex-1">{g.name}{as && <span className="block text-xs text-slate-500">{as}</span>}</span>{n > g.free && <span className="badge bg-rose-100 text-rose-800">{g.free} libre</span>}<span className="flex shrink-0 items-center"><button type="button" aria-label={`Moins, ${g.name}`} disabled={n < 1} onClick={() => set((d) => setQty(gear, d, g.id, n - 1))} className="h-11 w-11 rounded-lg text-lg ring-1 ring-slate-200 disabled:opacity-40">−</button><b className="w-9 text-center" aria-live="polite">{n}</b><button type="button" aria-label={`Plus, ${g.name}`} disabled={n >= g.free} onClick={() => set((d) => setQty(gear, d, g.id, n + 1))} className="h-11 w-11 rounded-lg text-lg ring-1 ring-slate-200 disabled:opacity-40">+</button></span></li>; })}</ul></div>; })}
          <button type="button" className="min-h-11 text-sm font-medium text-link-600" onClick={() => setFull(!full)}>{full ? "Seulement le retenu" : "Ajouter depuis tout le parc"}</button>
          <button type="button" disabled={pending || !diff} className="btn-primary min-h-11 w-full" onClick={() => run(async () => { const r = await applySuggestion(id, [...list.map((g) => ({ id: g.id, qty: data.gear[g.id] })), ...gear.filter((g) => reserved[g.id] && !data.gear[g.id]).map((g) => ({ id: g.id, qty: 0 }))]); toast("Matériel réservé", { body: `${r.ok} article(s)${r.skipped.length ? `, limité par le stock : ${r.skipped.join(", ")}` : ""}`, tone: "success" }); })}>{pending ? "Réservation…" : diff ? "Réserver ce matériel" : "Déjà réservé"}</button>
          <p className="text-xs text-slate-500">La réservation met à jour la fiche de la prestation et la liste de chargement.</p>
        </section>
      </div>
      <button type="button" onClick={next} className="btn-secondary min-h-11">Continuer vers la visite</button>
    </div>
  );
}
