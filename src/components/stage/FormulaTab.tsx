"use client";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { applySuggestion } from "@/app/(staff)/prestations/gear-suggest-actions";
import { LEVELS, adviseGear, adviseSound, autoPlan, defaultRoom, formulaLines, isDance, soundCap, soundOptions, type Cat } from "@/lib/stage/advise";
import { LOOKS, REAL_PHOTOS } from "@/lib/stage/looks";
import { USES, type Gear, type StageData, type Use } from "@/lib/stage/types";
import { eur } from "@/lib/format";
import { pickPack } from "@/lib/packs";
import { toast } from "@/lib/toast";
import { SceneView } from "./SceneView";
import type { Setter } from "./InstallationApp";

const chip = (on: boolean) => `min-h-11 rounded-xl px-4 text-sm font-medium ring-1 ${on ? "bg-brand-600 text-[#fff] ring-brand-600" : "bg-white text-slate-700 ring-slate-200 hover:bg-slate-50"}`;

export function FormulaTab({ id, gear, data, set, cap, catalog, eventType, canQuote, reserved, next }: { id: string; gear: Gear[]; data: StageData; set: Setter; cap: number | null; catalog: Cat[]; eventType: string; canQuote: boolean; reserved: Record<string, number>; next: () => void }) {
  const [pending, run] = useTransition();
  const [look, setLook] = useState(0);
  const looks = LOOKS[data.use], L = looks[Math.min(look, looks.length - 1)];
  const { use, guests, out } = data;
  const pack = useMemo(() => pickPack(catalog.filter((c) => c.category === "PACK"), eventType, guests), [catalog, eventType, guests]);
  const cards = useMemo(() => LEVELS.map((l) => {
    const g = adviseGear(gear, { use, level: l.id, guests, out });
    const room = defaultRoom(guests);
    const lines = formulaLines(catalog, pack, use, l.id);
    return { ...l, gear: g, room, items: autoPlan(gear, { gear: g, room, use, ch: {} }), lines, price: lines.reduce((a, x) => a + x.unitPrice, 0), cap: soundCap(gear, g, use, out) };
  }), [gear, use, guests, out, catalog, pack]);
  const choose = (c: (typeof cards)[number]) => set((d) => ({ ...d, level: c.id, gear: c.gear, items: autoPlan(gear, { gear: c.gear, room: d.room, use: d.use, ch: d.ch }), done: {} }));
  const change = (p: Partial<StageData>) => set((d) => { const n = { ...d, ...p }; const g = adviseGear(gear, n); const room = p.guests ? defaultRoom(p.guests) : n.room; return { ...n, room, gear: g, mixer: n.use === "groupe" ? "x32" : n.mixer === "x32" ? "flow8" : n.mixer, items: autoPlan(gear, { gear: g, room, use: n.use, ch: n.ch }), mood: 0 }; });
  const advice = adviseSound(gear, use, guests, out);
  const options = useMemo(() => soundOptions(gear, use, out), [gear, use, out]);
  const top = gear.find((g) => g.role === "top" && data.gear[g.id]);
  // un ou deux caissons : même tête, même modèle
  const sub = gear.find((g) => g.role === "sub" && data.gear[g.id]);
  const duel = top && sub && isDance(use) ? [1, 2].filter((n) => n <= sub.free).map((n) => { const g = { [top.id]: 2, [sub.id]: n }; return { n, g, cap: soundCap(gear, g, use, out) ?? 0 }; }) : [];
  const swapSound = (g: Record<string, number>) => set((d) => { const keep = Object.fromEntries(Object.entries(d.gear).filter(([k]) => !["top", "sub"].includes(gear.find((x) => x.id === k)?.role ?? ""))); const all = { ...keep, ...g }; return { ...d, gear: all, items: autoPlan(gear, { ...d, gear: all }) }; });
  const list = gear.filter((g) => data.gear[g.id]);
  const diff = list.some((g) => reserved[g.id] !== data.gear[g.id]);
  const verdict = (c: number) => (c >= guests ? { t: "À l'aise", c: "text-emerald-700" } : c >= guests * 0.7 ? { t: "Juste", c: "text-amber-700" } : { t: "Trop petit", c: "text-rose-700" });

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end gap-x-6 gap-y-4">
        <div><span className="label">Type d&apos;installation</span><div className="flex flex-wrap gap-2">{USES.map((u) => <button key={u.id} type="button" aria-pressed={use === u.id} className={chip(use === u.id)} onClick={() => { setLook(0); change({ use: u.id as Use }); }}>{u.icon} {u.label}</button>)}</div></div>
        <label className="block"><span className="label">Personnes</span><input type="number" min="1" max="5000" inputMode="numeric" key={guests} defaultValue={guests} className="input min-h-11 w-28" onBlur={(e) => { const v = Math.min(5000, Math.max(1, Number(e.target.value) || guests)); if (v !== guests) change({ guests: v }); }} /></label>
        <div><span className="label">Où</span><div className="flex gap-2">{[false, true].map((o) => <button key={String(o)} type="button" aria-pressed={out === o} className={chip(out === o)} onClick={() => change({ out: o })}>{o ? "Dehors" : "En salle"}</button>)}</div></div>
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

      <section><h2 className="mb-3 text-lg font-semibold">Photos de vos évènements</h2><div className="flex gap-3 overflow-x-auto pb-1">{REAL_PHOTOS[use].map((u) => <img key={u} src={u} alt="Évènement photographié par votre équipe" loading="lazy" className="h-40 w-auto rounded-xl" />)}</div></section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card space-y-4 p-5">
          <h2 className="font-semibold">Sono</h2>
          {advice ? <p className="text-sm">{advice.ok ? "Le plus léger qui tient pour ce public : " : "Rien dans le parc libre ne couvre ce public. Le plus proche : "}<b>{advice.label}</b>.{!advice.ok && " Louez du renfort et ajoutez des rappels."}</p> : <p className="text-sm text-amber-700">Aucune paire d&apos;enceintes libre ce jour-là.</p>}
          {duel.length > 1 && <div className="grid grid-cols-2 gap-3" role="group" aria-label="Un ou deux caissons">{duel.map((x) => { const v = verdict(x.cap), on = data.gear[sub!.id] === x.n; return <button key={x.n} type="button" aria-pressed={on} onClick={() => swapSound(x.g)} className={`rounded-xl bg-white p-4 text-left ${on ? "ring-3 ring-brand-600" : "ring-1 ring-slate-200"}`}><span className="block font-semibold">{x.n === 1 ? "1 caisson" : "2 caissons"}</span><span className={`block text-lg font-semibold ${v.c}`}>{v.t}</span><span className="block text-xs text-slate-500">jusqu&apos;à {x.cap} pers. environ</span></button>; })}</div>}
          <label className="block"><span className="label">Autre combinaison</span><select className="input min-h-11" value="" onChange={(e) => { const o = options[Number(e.target.value)]; if (o) swapSound(o.gear); }}><option value="">Choisir…</option>{options.map((o, i) => <option key={i} value={i}>{o.label} (environ {o.cap} pers.)</option>)}</select></label>
          {cap != null && <p className="text-sm">Sélection actuelle : <b className={verdict(cap).c}>{verdict(cap).t.toLowerCase()}</b>, environ {cap} personnes. <span className="text-slate-500">Repère d&apos;après les fiches, pas une mesure.</span></p>}
        </section>
        <section className="card space-y-3 p-5">
          <h2 className="font-semibold">Matériel retenu</h2>
          <ul className="divide-y divide-slate-100 text-sm">{list.map((g) => <li key={g.id} className="flex items-center gap-3 py-2"><span className="flex-1">{g.name}</span>{(data.gear[g.id] ?? 0) > g.free && <span className="badge bg-rose-100 text-rose-800">{g.free} libre</span>}<b>{data.gear[g.id]}</b></li>)}</ul>
          <button type="button" disabled={pending || !diff} className="btn-primary min-h-11 w-full" onClick={() => run(async () => { const r = await applySuggestion(id, [...list.map((g) => ({ id: g.id, qty: data.gear[g.id] })), ...gear.filter((g) => reserved[g.id] && !data.gear[g.id]).map((g) => ({ id: g.id, qty: 0 }))]); toast("Matériel réservé", { body: `${r.ok} article(s)${r.skipped.length ? `, limité par le stock : ${r.skipped.join(", ")}` : ""}`, tone: "success" }); })}>{pending ? "Réservation…" : diff ? "Réserver ce matériel" : "Déjà réservé"}</button>
          <p className="text-xs text-slate-500">La réservation met à jour la fiche de la prestation et la liste de chargement.</p>
        </section>
      </div>
      <button type="button" onClick={next} className="btn-secondary min-h-11">Continuer vers la visite</button>
    </div>
  );
}
