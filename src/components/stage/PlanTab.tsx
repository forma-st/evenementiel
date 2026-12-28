"use client";
import { useState } from "react";
import { lightLines, lightWatts, patch } from "@/lib/stage/advise";
import { LOOKS } from "@/lib/stage/looks";
import { isLight, type Gear, type StageData } from "@/lib/stage/types";
import { SceneView } from "./SceneView";
import { StageEditor } from "./StageEditor";
import type { Setter } from "./InstallationApp";

export function PlanTab({ title, gear, data, set, undo, canUndo }: { title: string; gear: Gear[]; data: StageData; set: Setter; undo: () => void; canUndo: boolean; cap: number | null }) {
  const looks = LOOKS[data.use], look = looks[Math.min(data.mood, looks.length - 1)];
  const [copied, setCopied] = useState(false);
  const lights = data.items.filter((i) => i.eq && isLight(i.kind));
  const eqs = [...new Set(lights.map((i) => i.eq!))].map((e) => ({ g: gear.find((x) => x.id === e), items: lights.filter((i) => i.eq === e).sort((a, b) => (a.uni ?? 9) - (b.uni ?? 9) || (a.addr ?? 999) - (b.addr ?? 999) || a.x - b.x) })).filter((x) => x.g).sort((a, b) => (a.items[0].group ?? "").localeCompare(b.items[0].group ?? ""));
  const over = lights.some((i) => (i.uni ?? 1) > 2);
  const w = lightWatts(gear, data.gear), lines = Math.max(1, lightLines(gear, data.gear).length);
  const text = () => ["Groupe\tAppareil\tN°\tSortie\tAdresse\tCanaux\tGauche (m)\tMur (m)\tHauteur (m)", ...eqs.flatMap(({ g, items }) => items.map((i, n) => [i.group, g!.name, n + 1, i.uni ?? "", i.addr ?? "", data.ch[g!.id] || g!.dmx || "", i.x, i.y, i.h ?? ""].join("\t")))].join("\n");
  return (
    <div className="space-y-6">
      <StageEditor {...{ gear, data, set, undo, canUndo }} />
      <section className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="card overflow-hidden"><SceneView items={data.items} room={data.room} look={look} crowd={data.guests} className="block aspect-video w-full" /><p className="px-4 py-2 text-xs text-slate-500">Rendu dessiné de votre plan. Pour voir l&apos;effet exact, utilisez la vue 3D du Wolfmix.</p></div>
        <div className="space-y-3"><h2 className="font-semibold">Ambiances</h2><div className="grid grid-cols-2 gap-2" role="group" aria-label="Ambiance">{looks.map((l, i) => <button key={l.name} type="button" aria-pressed={i === data.mood} onClick={() => set((d) => ({ ...d, mood: i }), false)} className={`overflow-hidden rounded-xl bg-white text-left text-sm font-semibold ${i === data.mood ? "ring-3 ring-brand-600" : "ring-1 ring-slate-200"}`}><span className="flex h-6">{l.colors.map((c, j) => <i key={j} className="flex-1" style={{ background: c }} />)}</span><span className="block px-3 py-2">{l.name}</span></button>)}</div>
          <dl className="grid grid-cols-[4.5rem_1fr] gap-x-3 gap-y-1 text-sm"><dt className="text-slate-500">Lyres</dt><dd>{look.lyre}</dd><dt className="text-slate-500">Wash</dt><dd>{look.wash}</dd><dt className="text-slate-500">PAR</dt><dd>{look.par}</dd></dl></div>
      </section>
      {eqs.length > 0 && <section className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Fiche Wolfmix</h2><p className="text-sm text-slate-600">Reprenez ces groupes et ces adresses dans le Wolfmix, puis placez les appareils pareil dans sa vue 3D.</p></div><button type="button" className="btn-secondary min-h-11" onClick={async () => { try { await navigator.clipboard.writeText(`${title}\n${text()}`); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch {} }}>{copied ? "Fiche copiée" : "Copier la fiche"}</button></div>
        <ul className="mt-3 divide-y divide-slate-100">{eqs.map(({ g, items }) => <li key={g!.id} className="grid grid-cols-[2.5rem_1fr_auto] items-center gap-x-3 gap-y-1 py-3"><b className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-lg">{items[0].group}</b><div className="min-w-0"><div className="font-medium">{g!.name}</div><div className="text-sm text-slate-600">{items.length} appareil{items.length > 1 ? "s" : ""}{items[0].addr ? `, adresses ${items.map((i) => ((i.uni ?? 1) > 1 ? `${i.uni}.${i.addr}` : i.addr)).join(", ")}` : ""}</div></div><label className="flex items-center gap-2 text-sm"><input type="number" min="0" max="512" inputMode="numeric" className="input min-h-11 w-20 text-center" placeholder="?" key={data.ch[g!.id] ?? g!.dmx} defaultValue={data.ch[g!.id] || g!.dmx || ""} aria-label={`Nombre de canaux DMX, ${g!.name}`} onBlur={(e) => { const v = Math.min(512, Math.max(0, Math.round(Number(e.target.value) || 0))); if (v !== (data.ch[g!.id] ?? g!.dmx)) set((d) => { const ch = { ...d.ch, [g!.id]: v }; if (!v) delete ch[g!.id]; return { ...d, ch, items: patch(gear, d.items, ch) }; }); }} />canaux</label></li>)}</ul>
        <p className="mt-2 text-sm text-slate-600">Le nombre de canaux est affiché dans le menu de chaque appareil. Bouchon DMX sur le dernier, pas de câble en Y.</p>
        {over && <p className="mt-2 text-sm font-medium text-amber-700">Plus de deux sorties DMX nécessaires : réduisez le mode de certains appareils.</p>}
        <p className="mt-2 text-sm">{w ? <><b>Courant lumière :</b> environ {w.toLocaleString("fr-FR")} W, soit {lines === 1 ? "une prise dédiée" : `${lines} prises sur des disjoncteurs différents`}, à part du son.</> : <><b>Sur batterie :</b> chargez tout la veille.</>}</p>
        {data.items.some((i) => i.kind === "fog") && <p className="mt-1 text-sm text-amber-700">Fumée : demandez au lieu si la détection incendie le permet.</p>}
      </section>}
    </div>
  );
}
