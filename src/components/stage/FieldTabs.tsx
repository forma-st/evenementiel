"use client";
import { useMemo, useState } from "react";
import { mixerKind } from "@/lib/stage/gear";
import { CABLES, INSTRUMENTS, SOS, SOURCES, delayMs, wiring, type Src, type Wiring } from "@/lib/stage/sound";
import type { Gear, MixerKind, StageData } from "@/lib/stage/types";
import type { Setter } from "./InstallationApp";

const MIX: [MixerKind, string][] = [["flow8", "Flow 8"], ["deck", "Contrôleur seul"], ["x32", "X32 Rack"]];
const pill = (on: boolean) => `min-h-11 rounded-xl px-4 text-sm font-medium ring-1 ${on ? "bg-brand-600 text-[#fff] ring-brand-600" : "bg-white text-slate-700 ring-slate-200"}`;
function useWiring(gear: Gear[], d: StageData) {
  return useMemo(() => wiring({ use: d.use, mixer: d.mixer, subs: gear.filter((g) => g.role === "sub").flatMap((g) => Array.from({ length: d.gear[g.id] ?? 0 }, () => g.name)), mics: gear.filter((g) => g.role === "mic").reduce((a, g) => a + (d.gear[g.id] ?? 0), 0), live: d.live, monitors: Math.max(1, d.items.filter((i) => i.kind === "retour").length || 2), delays: d.items.some((i) => i.kind === "rappel"), inst: d.inst }), [gear, d]);
}
function Options({ gear, data, set }: { gear: Gear[]; data: StageData; set: Setter }) {
  const setMixer = (m: MixerKind) => set((d) => { const g = { ...d.gear }; for (const x of gear.filter((x) => x.role === "mixer")) delete g[x.id]; const pick = m === "deck" ? null : gear.find((x) => x.role === "mixer" && mixerKind(x) === m && x.free > 0); if (pick) g[pick.id] = 1; return { ...d, mixer: m, gear: g }; }, false);
  return <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
    {data.use !== "groupe" && <div><span className="label">Console</span><div className="flex flex-wrap gap-2">{MIX.filter(([m]) => !(data.use !== "dj" && m === "deck")).map(([m, l]) => <button key={m} type="button" aria-pressed={data.mixer === m} className={pill(data.mixer === m)} onClick={() => setMixer(m)}>{l}</button>)}</div></div>}
    {data.use === "dj" && data.mixer !== "deck" && <div><span className="label">Artiste en direct</span><div className="flex gap-2">{[false, true].map((v) => <button key={String(v)} type="button" aria-pressed={data.live === v} className={pill(data.live === v)} onClick={() => set((d) => ({ ...d, live: v }), false)}>{v ? "Oui" : "Non"}</button>)}</div></div>}
    {data.use === "groupe" && <div><span className="label">Qui joue ?</span><div className="flex flex-wrap gap-2">{INSTRUMENTS.map((i) => <button key={i.id} type="button" aria-pressed={data.inst.includes(i.id)} className={pill(data.inst.includes(i.id))} onClick={() => set((d) => ({ ...d, inst: d.inst.includes(i.id) ? d.inst.filter((x) => x !== i.id) : [...d.inst, i.id] }), false)}>{i.label}</button>)}</div></div>}
  </div>;
}

function Diagram({ w, cur, done }: { w: Wiring; cur: string; done: Record<string, boolean> }) {
  const H = 94, P: Record<string, { x: number; y: number; w: number; t: string[]; row: number }> = {};
  w.rows.forEach((r, y) => { const n = r.length, bw = Math.min(108, (360 - 6 * (n - 1)) / n), g = n > 1 ? (360 - n * bw) / (n - 1) : 0; r.forEach(([k, t], i) => { P[k] = { x: n === 1 ? 180 - bw / 2 : i * (bw + g), y: y * H + 4, w: bw, t: t.split("\n"), row: y }; }); });
  const hot = new Set(w.steps.find((s) => s.id === cur)?.edges.flat() ?? []);
  const E = w.steps.flatMap((s, i) => s.edges.flatMap(([a, b], j) => {
    let A = P[a], B = P[b]; if (!A || !B || !s.cable) return [];
    const c = CABLES[s.cable].color; let d: string, mx: number, my: number;
    if (A.row === B.row) { if (A.x < B.x) [A, B] = [B, A]; d = `M${A.x} ${A.y + 24}L${B.x + B.w} ${B.y + 24}`; mx = (A.x + B.x + B.w) / 2; my = A.y + 24; }
    else { const ax = A.x + A.w / 2, bx = B.x + B.w / 2, ay = A.y + 48, by = B.y, m = (ay + by) / 2; d = `M${ax} ${ay}C${ax} ${m} ${bx} ${m} ${bx} ${by}`; mx = ax + (bx - ax) * 0.32; my = ay + (by - ay) * 0.38; }
    return [{ k: `${s.id}${j}`, d, mx, my, c, n: i + 1, on: s.id === cur, ok: done[s.id] }];
  }));
  return <svg viewBox={`0 0 360 ${w.rows.length * H - 34}`} className="block max-h-[62vh] w-full" role="img" aria-label="Schéma de câblage, détaillé dans la liste des étapes">
    {E.map((e) => <path key={e.k} d={e.d} fill="none" stroke={e.c} strokeWidth={e.on ? 7 : e.ok ? 4 : 3} opacity={e.on || e.ok ? 1 : 0.4} strokeDasharray={e.on ? "12 7" : undefined} />)}
    {Object.entries(P).map(([k, p]) => <g key={k}><rect x={p.x + 1.5} y={p.y} width={p.w - 3} height="48" rx="7" fill="var(--color-white)" stroke={hot.has(k) ? "var(--color-ink)" : "var(--color-slate-300)"} strokeWidth={hot.has(k) ? 3 : 1.5} />{p.t.map((t, i) => <text key={i} x={p.x + p.w / 2} y={p.y + (p.t.length > 1 ? 21 + i * 16 : 29)} textAnchor="middle" fontSize={p.w < 90 ? 12 : 14} fontWeight="600" fill="var(--color-ink)">{t}</text>)}</g>)}
    {E.map((e) => <g key={e.k}><circle cx={e.mx} cy={e.my} r="10" fill={e.c} /><text x={e.mx} y={e.my + 4.5} textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#fff">{e.n}</text></g>)}
  </svg>;
}

export function WiringTab({ gear, data, set, next }: { gear: Gear[]; data: StageData; set: Setter; next: () => void }) {
  const w = useWiring(gear, data);
  const [pick, setPick] = useState<string | null>(null);
  const done = data.done, first = w.steps.find((s) => !done[s.id]);
  const cur = w.steps.find((s) => s.id === pick) ?? first;
  const ix = cur ? w.steps.indexOf(cur) : -1, n = w.steps.filter((s) => done[s.id]).length;
  const mark = (id: string, v: boolean) => { set((d) => { const x = { ...d.done }; if (v) x[id] = true; else delete x[id]; return { ...d, done: x }; }, false); setPick(null); };
  return <div className="space-y-5">
    <Options {...{ gear, data, set }} />
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="card h-fit space-y-3 p-4 lg:sticky lg:top-20"><Diagram w={w} cur={cur?.id ?? ""} done={done} /><ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">{Object.entries(CABLES).filter(([k]) => w.steps.some((s) => s.cable === k)).map(([k, c]) => <li key={k} className="flex items-center gap-1.5"><i className="h-1.5 w-5 rounded-full" style={{ background: c.color }} />{c.label}</li>)}</ul></section>
      <div className="space-y-4">
        {cur ? <section className="card space-y-3 p-5" style={{ borderLeft: `7px solid ${cur.cable ? CABLES[cur.cable].color : "var(--color-slate-300)"}` }}>
          <p className="text-sm text-slate-500">Étape {ix + 1} sur {w.steps.length}</p><h2 className="text-2xl font-semibold">{cur.title}</h2>
          {cur.lead && <p className="inline-block rounded-lg px-3 py-1 font-semibold ring-2" style={{ ["--tw-ring-color" as string]: cur.cable ? CABLES[cur.cable].color : undefined }}>{cur.lead}{(cur.qty ?? 1) > 1 ? ` × ${cur.qty}` : ""}</p>}
          <p>{cur.text}</p>
          <div className="flex gap-2"><button type="button" disabled={ix < 1} className="btn-secondary min-h-14 px-5" onClick={() => { const b = w.steps[ix - 1]; mark(b.id, false); setPick(b.id); }}>Retour</button><button type="button" className="btn-primary min-h-14 flex-1 text-lg" onClick={() => mark(cur.id, true)}>C&apos;est fait</button></div>
        </section> : <section className="card space-y-3 p-5"><h2 className="text-2xl font-semibold text-emerald-700">Tout est branché</h2><p>Faites passer un son de chaque source, puis réglez voie par voie.</p><button type="button" className="btn-primary min-h-14 w-full text-lg" onClick={next}>Passer aux réglages</button></section>}
        {w.notes.map((t) => <p key={t} className="rounded-xl bg-white p-4 text-sm ring-1 ring-slate-200">{t}</p>)}
        <section className="card p-5"><div className="flex justify-between"><h3 className="font-semibold">Toutes les étapes</h3><span className="text-sm text-slate-500">{n} sur {w.steps.length}</span></div>
          <ol className="mt-2 divide-y divide-slate-100">{w.steps.map((s, i) => <li key={s.id}><button type="button" aria-current={s === cur ? "step" : undefined} onClick={() => { if (done[s.id]) mark(s.id, false); setPick(s.id); }} className={`flex min-h-12 w-full items-center gap-3 text-left text-sm ${s === cur ? "font-semibold" : done[s.id] ? "text-slate-500" : ""}`}><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ring-2" style={done[s.id] ? { background: "#059669", color: "#fff" } : { ["--tw-ring-color" as string]: s.cable ? CABLES[s.cable].color : "var(--color-slate-300)" }}>{done[s.id] ? "✓" : i + 1}</span>{s.title}</button></li>)}</ol>
          {n > 0 && <button type="button" className="mt-2 min-h-10 text-sm text-link-600" onClick={() => { set((d) => ({ ...d, done: {} })); setPick(null); }}>Tout décocher</button>}
        </section>
      </div>
    </div>
  </div>;
}

const hz = (f: number) => (f >= 1000 ? `${String(Math.round(f / 100) / 10).replace(".", ",")} kHz` : `${Math.round(f)} Hz`);
function Curve({ s }: { s: Src }) {
  const W = 340, lo = Math.log2(30), hi = Math.log2(16000), X = (f: number) => ((Math.log2(f) - lo) / (hi - lo)) * W, Y = (d: number) => 62 - d * 8;
  let p = "";
  for (let i = 0; i <= W; i += 4) { const f = 2 ** (lo + (i / W) * (hi - lo)); let d = s.eq.reduce((a, [q, g, b]) => a + g * Math.exp(-((Math.log2(f / q) / b) ** 2)), 0); if (s.low) d -= 10 * Math.log10(1 + (s.low / f) ** 4); p += `${i ? "L" : "M"}${i} ${Math.min(118, Y(d)).toFixed(1)}`; }
  return <svg viewBox={`0 0 ${W} 146`} className="mt-2 block w-full max-w-md rounded-xl bg-slate-50" role="img" aria-label="Courbe d'égaliseur de départ">
    {([[30, 120, "Grave"], [120, 600, "Corps"], [600, 2500, "Milieu"], [2500, 7000, "Clarté"], [7000, 16000, "Brillant"]] as [number, number, string][]).map(([a, b, l], i) => <g key={l}>{i > 0 && <path d={`M${X(a)} 8V122`} stroke="var(--color-slate-200)" />}<text x={(X(a) + X(b)) / 2} y="139" fontSize="11.5" textAnchor="middle" fill="var(--color-slate-500)">{l}</text></g>)}
    <path d={`M0 62H${W}`} stroke="var(--color-slate-300)" strokeDasharray="4 4" /><path d={p} fill="none" stroke="var(--color-brand-600)" strokeWidth="4" strokeLinejoin="round" />
    {s.eq.map(([f, g]) => <g key={f}><circle cx={X(f)} cy={Y(g)} r="6" fill="var(--color-brand-600)" /><text x={Math.min(306, Math.max(34, X(f)))} y={g < 0 ? Y(g) + 21 : Y(g) - 12} fontSize="11.5" fontWeight="600" textAnchor="middle" fill="var(--color-ink)">{hz(f)} {g > 0 ? "+" : "−"}{String(Math.abs(g)).replace(".", ",")}</text></g>)}
  </svg>;
}
export function SettingsTab({ gear, data, set }: { gear: Gear[]; data: StageData; set: Setter }) {
  const w = useWiring(gear, data);
  const [ix, setIx] = useState(0);
  const c = w.channels[Math.min(ix, w.channels.length - 1)];
  if (!c) return <p className="card p-5 text-sm">Choisissez au moins une source dans Brancher.</p>;
  const s = SOURCES[c.src], music = c.src === "musique", deck = data.mixer === "deck" && data.use === "dj", key = (x: typeof c) => `voie-${x.n}-${x.name}`;
  const row = (n: number, t: string, big: string, how: string, more?: React.ReactNode) => <li className="grid grid-cols-[2rem_1fr] gap-x-3 py-4"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-sm font-bold">{n}</span><div className="min-w-0"><div className="text-sm text-slate-500">{t}</div><div className="text-xl font-semibold">{big}</div>{how && <p className="text-sm text-slate-600">{how}</p>}{more}</div></li>;
  return <div className="space-y-5"><Options {...{ gear, data, set }} /><div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
    <div role="group" aria-label="Voies" className="flex flex-wrap content-start gap-2 lg:flex-col">{w.channels.map((x, i) => <button key={key(x)} type="button" aria-pressed={x === c} onClick={() => setIx(i)} className={`flex min-h-12 items-center gap-3 rounded-xl bg-white px-4 text-left font-semibold ${x === c ? "ring-3 ring-brand-600" : "ring-1 ring-slate-200"}`}><span className="text-sm text-slate-500">{x.n}</span>{x.name}{data.done[key(x)] && <span className="ml-auto text-emerald-700" aria-label="réglée">✓</span>}</button>)}</div>
    <section className="card p-5"><div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-xl font-semibold">{c.name}</h2><span className="text-sm text-slate-500">{c.input}</span></div>
      <ol className="divide-y divide-slate-100">
        {row(1, "Volume d'entrée (gain)", "Dans le vert, jamais rouge", music ? "Volume normal de soirée, gain presque au minimum." : `Faites parler ou chanter aussi fort que pendant la soirée.${data.mixer === "flow8" && data.use !== "groupe" ? " Sur la Flow 8, EZ-GAIN le fait tout seul." : ""}`, <div className="mt-2 grid max-w-md grid-cols-[55fr_20fr_13fr_12fr] gap-1 text-center text-xs text-slate-600"><span><i className="mb-1 block h-4 rounded bg-slate-200" />trop bas</span><span><i className="mb-1 block h-4 rounded bg-[#10b981]" />−18 dB</span><span><i className="mb-1 block h-4 rounded bg-[#f59e0b]" />−6 dB</span><span><i className="mb-1 block h-4 rounded bg-[#e11d48]" />non</span></div>)}
        {deck && !music ? <>{row(2, "Bouton grave (LOW)", "Baissé d'un quart de tour", "Enlève les « ploc » et la résonance.")}{row(3, "Bouton aigu (HI)", "Au milieu", "Montez un peu si on comprend mal.")}{row(4, "Écho", "Coupé", "")}</> : <>
          {row(2, "Coupe-bas", s.low ? hz(s.low) : "Éteint", s.low ? "Enlève les bruits de main et une partie du larsen." : "On garde tout le grave.")}
          {row(3, "Égaliseur", s.eq.length ? "Formez cette courbe" : "À plat", s.plain, (s.eq.length > 0 || s.low > 0) && <Curve s={s} />)}
          {row(4, "Compresseur", s.comp ? `${s.comp}, ${s.reduc}` : "Éteint", s.comp ? "Seuls les passages forts sont retenus." : "")}</>}
        {row(5, "Pour finir", "Fader vers 0", s.fx)}
      </ol>
      <button type="button" className="btn-primary min-h-14 w-full text-lg" onClick={() => { set((d) => ({ ...d, done: { ...d.done, [key(c)]: true } }), false); setIx((w.channels.indexOf(c) + 1) % w.channels.length); window.scrollTo({ top: 0 }); }}>Voie réglée, suivante</button>
      <p className="mt-2 text-center text-xs text-slate-500">Points de départ : ajustez à l&apos;oreille.</p>
    </section></div></div>;
}

export function FixTab({ data }: { data: StageData }) {
  const [at, setAt] = useState<[string, number] | null>(null);
  const tops = data.items.filter((i) => i.kind === "top"), dl = data.items.filter((i) => i.kind === "rappel");
  const [m, setM] = useState("");
  const cur = at && SOS.find((s) => s.id === at[0]);
  const auto = dl.map((r) => { const t = [...tops].sort((a, b) => Math.hypot(a.x - r.x, a.y - r.y) - Math.hypot(b.x - r.x, b.y - r.y))[0]; return t ? { n: r.name, d: Math.round(Math.hypot(t.x - r.x, t.y - r.y) * 10) / 10 } : null; }).filter((x) => !!x);
  const meters = Number(m.replace(",", ".")) || 0, ms = delayMs(meters);
  return <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
    <section>{cur ? <div className="card space-y-4 p-6"><p className="text-sm text-slate-500">{cur.label}, essai {at[1] + 1} sur {cur.tries.length}</p><h2 className="text-3xl font-semibold">{cur.tries[at[1]][0]}</h2><p className="text-lg">{cur.tries[at[1]][1]}</p><div className="space-y-2 pt-2"><button type="button" className="btn-primary min-h-14 w-full text-lg" onClick={() => setAt(null)}>C&apos;est réglé</button>{at[1] < cur.tries.length - 1 ? <button type="button" className="btn-secondary min-h-14 w-full text-lg" onClick={() => setAt([at[0], at[1] + 1])}>Toujours pareil</button> : <p>Tout a été essayé : changez l&apos;appareil en cause et continuez la soirée.</p>}<button type="button" className="min-h-11 w-full text-sm text-slate-600" onClick={() => setAt(at[1] ? [at[0], at[1] - 1] : null)}>{at[1] ? "Essai précédent" : "Autre problème"}</button></div></div>
      : <><h2 className="mb-3 text-lg font-semibold">Que se passe-t-il ?</h2><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{SOS.map((s) => <button key={s.id} type="button" onClick={() => setAt([s.id, 0])} className="min-h-24 rounded-2xl bg-white p-3 text-lg font-semibold ring-2 ring-rose-300 hover:bg-rose-50">{s.label}</button>)}</div></>}</section>
    <section className="card h-fit space-y-3 p-5"><h2 className="font-semibold">Retard des rappels</h2>
      {auto.length > 0 && <ul className="divide-y divide-slate-100 text-sm">{auto.map((a, i) => <li key={i} className="flex justify-between gap-3 py-2"><span>{a.n}, à {String(a.d).replace(".", ",")} m sur le plan</span><b>{delayMs(a.d)} ms</b></li>)}</ul>}
      <label className="block"><span className="label">Distance mesurée, façade vers rappel (m)</span><input inputMode="decimal" className="input min-h-12 text-lg" value={m} onChange={(e) => setM(e.target.value)} placeholder="Ex. 18,5" /></label>
      <p className="text-3xl font-semibold" role="status">{ms ? `${ms} ms` : "–"}</p><p className="text-xs text-slate-500">À 20 °C, avec 10 ms de marge pour que le son vienne de la scène. Liaison sans fil : retirez sa latence.</p>
      {ms > 340 && <p className="text-sm font-medium text-amber-700">Au-delà de 340 ms, la Flow 8 ne suit plus : prenez le X32.</p>}
    </section>
  </div>;
}
