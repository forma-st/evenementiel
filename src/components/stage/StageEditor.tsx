"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { autoPlan, make, patch } from "@/lib/stage/advise";
import { isLight, isSound, type Gear, type Item, type Kind, type StageData } from "@/lib/stage/types";

const COLOR: Partial<Record<Kind, string>> = { top: "#ea580c", sub: "#9a3412", rappel: "#ea580c", retour: "#059669", lyre: "#0284c7", wash: "#db2777", par: "#d97706", pix: "#7c3aed", fog: "#64748b", regie: "#1d5fd6", scene: "#1d5fd6", piste: "#1d5fd6", prise: "#16a34a", porte: "#64748b", obstacle: "#64748b", table: "#64748b" };
const PLACE: { kind: Kind; label: string }[] = [{ kind: "scene", label: "Scène" }, { kind: "piste", label: "Piste" }, { kind: "regie", label: "Régie" }, { kind: "table", label: "Table" }, { kind: "porte", label: "Porte" }, { kind: "prise", label: "Prise" }, { kind: "obstacle", label: "Obstacle" }];
const ROLE_KIND: Record<string, Kind> = { top: "top", sub: "sub", lyre: "lyre", wash: "wash", par: "par", pix: "pix", fog: "fog" };
const LAYER = [["tout", "Tout"], ["son", "Son"], ["lumiere", "Lumière"]] as const;
const snap = (n: number) => Math.round(n * 10) / 10;
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

/** Plan vu de dessus : on déplace, tourne, ajoute et retire. Le haut du plan est le mur de la régie. */
export function StageEditor({ gear, data, set, undo, canUndo }: { gear: Gear[]; data: StageData; set: (f: (d: StageData) => StageData, history?: boolean) => void; undo: () => void; canUndo: boolean }) {
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: string; dx: number; dy: number; moved: boolean } | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [layer, setLayer] = useState<(typeof LAYER)[number][0]>("tout");
  const { room, items } = data;
  const cur = items.find((i) => i.id === sel) ?? null;
  const shown = (i: Item) => layer === "tout" || (!isLight(i.kind) && !isSound(i.kind)) || (layer === "son" ? isSound(i.kind) : isLight(i.kind));
  const placed = useMemo(() => { const m: Record<string, number> = {}; for (const i of items) if (i.eq) m[i.eq] = (m[i.eq] ?? 0) + 1; return m; }, [items]);
  const F = Math.max(room.w, room.d) / 42; // taille du texte, en mètres

  const pt = (e: React.PointerEvent) => { const m = svg.current!.getScreenCTM()!; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return { x: p.x, y: p.y }; };
  const upd = (id: string, p: Partial<Item>, history = true) => set((d) => ({ ...d, items: d.items.map((i) => (i.id === id ? { ...i, ...p, x: clamp(p.x ?? i.x, 0, d.room.w), y: clamp(p.y ?? i.y, 0, d.room.d) } : i)) }), history);
  /** Le matériel retenu suit le plan : ce qui est posé est ce qu'on emporte. */
  const sync = (d: StageData, its: Item[]): StageData => {
    const g = { ...d.gear };
    for (const x of gear) if (ROLE_KIND[x.role]) { const n = its.filter((i) => i.eq === x.id).length; if (n) g[x.id] = Math.ceil(n / x.unit); else delete g[x.id]; }
    return { ...d, gear: g, items: patch(gear, its, d.ch) };
  };
  const remove = (id: string) => { set((d) => sync(d, d.items.filter((i) => i.id !== id))); setSel(null); };
  const add = (i: Item) => { set((d) => sync(d, [...d.items, i])); setSel(i.id); };
  const addGear = (id: string) => { const g = gear.find((x) => x.id === id); if (!g) return; const k = ROLE_KIND[g.role]; const n = items.filter((i) => i.kind === k).length; add(make(k === "top" && (placed[g.id] ?? 0) >= 2 ? "rappel" : k, g.name, clamp(room.w / 2 + ((n % 5) - 2) * 0.7, 0.4, room.w - 0.4), room.d * 0.45, { eq: g.id, h: k === "sub" || k === "fog" || k === "par" ? 0 : k === "top" ? 2 : 2.4 })); };
  const mirror = (i: Item) => { const g = gear.find((x) => x.id === i.eq); if (g && (placed[g.id] ?? 0) >= g.free * g.unit) return; add({ ...make(i.kind, i.name, room.w - i.x, i.y), w: i.w, d: i.d, h: i.h, eq: i.eq, rot: -i.rot }); };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!cur || /INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement).tagName)) return;
      const s = e.shiftKey ? 0.5 : 0.1, mv = ({ ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] } as Record<string, number[]>)[e.key];
      if (mv) { e.preventDefault(); upd(cur.id, { x: snap(cur.x + mv[0]), y: snap(cur.y + mv[1]) }); }
      else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); remove(cur.id); }
      else if (e.key === "Escape") setSel(null);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  const shape = (i: Item) => {
    const c = COLOR[i.kind] ?? "#64748b", on = i.id === sel, st = { fill: c, stroke: on ? "var(--color-ink)" : "none", strokeWidth: F * 0.22 };
    if (i.kind === "piste") return <ellipse rx={i.w / 2} ry={i.d / 2} fill={c} fillOpacity=".07" stroke={c} strokeWidth={F * (on ? 0.25 : 0.1)} strokeDasharray={`${F * 0.6} ${F * 0.4}`} />;
    if (i.kind === "scene" || i.kind === "table" || i.kind === "obstacle") return <rect x={-i.w / 2} y={-i.d / 2} width={i.w} height={i.d} rx={i.kind === "table" ? i.w / 2 : F * 0.2} fill={c} fillOpacity=".14" stroke={c} strokeWidth={F * (on ? 0.25 : 0.1)} />;
    if (i.kind === "lyre" || i.kind === "wash" || i.kind === "par") return <circle r={Math.max(i.w / 2, F * 0.55)} {...st} />;
    return <rect x={-Math.max(i.w, F * 0.8) / 2} y={-Math.max(i.d, F * 0.5) / 2} width={Math.max(i.w, F * 0.8)} height={Math.max(i.d, F * 0.5)} rx={F * 0.18} {...st} />;
  };
  const named = (i: Item) => !["par", "lyre", "wash", "pix", "fog", "retour"].includes(i.kind);
  const addable = gear.filter((g) => ROLE_KIND[g.role] && g.free * g.unit > (placed[g.id] ?? 0));

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Afficher" className="flex rounded-xl bg-slate-100 p-1">{LAYER.map(([v, l]) => <button key={v} type="button" aria-pressed={layer === v} onClick={() => setLayer(v)} className={`min-h-10 rounded-lg px-3 text-sm font-medium ${layer === v ? "bg-white text-ink shadow-sm" : "text-slate-600"}`}>{l}</button>)}</div>
          <button type="button" onClick={undo} disabled={!canUndo} className="btn-secondary min-h-11">Annuler</button>
          <button type="button" onClick={() => { set((d) => ({ ...d, items: autoPlan(gear, d) })); setSel(null); }} className="btn-secondary min-h-11">Replacer automatiquement</button>
        </div>
        <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
          <svg ref={svg} viewBox={`${-F} ${-F * 2} ${room.w + F * 2} ${room.d + F * 4}`} className="block max-h-[72vh] w-full select-none" role="group" aria-label={`Plan de ${room.w} m sur ${room.d} m`}
            onPointerMove={(e) => { const g = drag.current; if (!g) return; const p = pt(e); const x = snap(p.x - g.dx), y = snap(p.y - g.dy); const first = !g.moved; const i = items.find((k) => k.id === g.id); if (!i || (i.x === x && i.y === y)) return; g.moved = true; upd(g.id, { x, y }, first); }}
            onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}
            onPointerDown={() => setSel(null)}>
            <rect width={room.w} height={room.d} fill="var(--color-slate-50)" stroke="var(--color-slate-400)" strokeWidth={F * 0.2} />
            <clipPath id="salle"><rect width={room.w} height={room.d} /></clipPath>
            <g stroke="var(--color-slate-200)" strokeWidth={F * 0.05}>{Array.from({ length: Math.ceil(room.w) - 1 }, (_, i) => <path key={`v${i}`} d={`M${i + 1} 0V${room.d}`} />)}{Array.from({ length: Math.ceil(room.d) - 1 }, (_, i) => <path key={`h${i}`} d={`M0 ${i + 1}H${room.w}`} />)}</g>
            <text x={room.w / 2} y={-F * 0.6} fontSize={F} textAnchor="middle" fill="var(--color-slate-500)">Mur de la régie, {String(room.w).replace(".", ",")} m</text>
            <text x={room.w / 2} y={room.d + F * 1.4} fontSize={F} textAnchor="middle" fill="var(--color-slate-500)">Fond de salle, à {String(room.d).replace(".", ",")} m</text>
            <g clipPath="url(#salle)">
            {items.filter(shown).filter((i) => i.kind === "top" || i.kind === "rappel").map((i) => <path key={`c${i.id}`} d={`M0 0L${-room.d * 0.38} ${room.d * 0.5}H${room.d * 0.38}z`} transform={`translate(${i.x} ${i.y}) rotate(${i.rot})`} fill="#ea580c" opacity=".07" pointerEvents="none" />)}
            {items.filter(shown).filter((i) => i.kind === "lyre").map((i) => <path key={`c${i.id}`} d={`M0 0L${-F * 0.9} ${room.d * 0.3}H${F * 0.9}z`} transform={`translate(${i.x} ${i.y}) rotate(${i.rot || ((i.x - room.w / 2) / room.w) * 50})`} fill="#0284c7" opacity=".16" pointerEvents="none" />)}
            </g>
            {[...items].filter(shown).sort((a, b) => b.w * b.d - a.w * a.d).map((i) => (
              <g key={i.id} transform={`translate(${i.x} ${i.y})`} tabIndex={0} role="button" aria-label={`${i.name}, à ${i.x} m de la gauche et ${i.y} m du mur`} aria-pressed={i.id === sel} style={{ touchAction: "none", cursor: "grab", outline: "none" }}
                onFocus={() => setSel(i.id)}
                onPointerDown={(e) => { e.stopPropagation(); const p = pt(e); drag.current = { id: i.id, dx: p.x - i.x, dy: p.y - i.y, moved: false }; svg.current!.setPointerCapture(e.pointerId); setSel(i.id); }}>
                {i.w * i.d < 1.5 && <circle r={F * 1.1} fill="transparent" />}
                <g transform={`rotate(${i.rot})`}>{shape(i)}</g>
                {named(i) ? (i.kind !== "top" && i.kind !== "rappel" && i.kind !== "sub" ? <text x={i.kind === "porte" && i.x > room.w * 0.8 ? -F * 0.8 : i.kind === "porte" && i.x < room.w * 0.2 ? F * 0.8 : 0} y={i.kind === "porte" && i.y < 1 ? F * 1.3 : F * 0.32} fontSize={F * (i.kind === "regie" ? 0.72 : 0.9)} textAnchor={i.kind === "porte" ? (i.x > room.w * 0.8 ? "end" : i.x < room.w * 0.2 ? "start" : "middle") : "middle"} fill={i.kind === "regie" || i.kind === "prise" ? "#fff" : "var(--color-slate-600)"} pointerEvents="none">{i.kind === "prise" ? "~" : i.name.slice(0, 18)}</text> : null)
                  : i.group && <text y={F * 0.3} fontSize={F * 0.85} fontWeight="700" textAnchor="middle" fill="#fff" pointerEvents="none">{i.group}</text>}
              </g>
            ))}
          </svg>
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">{([["top", "Têtes"], ["sub", "Caissons"], ["lyre", "Lyres"], ["wash", "Wash"], ["par", "PAR"], ["pix", "Effets"], ["fog", "Fumée"], ["rappel", "Rappels"], ["retour", "Retours"]] as [Kind, string][]).filter(([k]) => items.some((i) => i.kind === k)).map(([k, l]) => <li key={k} className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-full" style={{ background: COLOR[k] }} />{l}</li>)}<li>Lettre : groupe du Wolfmix</li></ul>
      </div>

      <div className="space-y-4">
        {cur ? (
          <section className="card space-y-3 p-4" aria-live="polite">
            <div className="flex items-start justify-between gap-2"><h3 className="font-semibold">{cur.name}</h3><button type="button" onClick={() => setSel(null)} className="text-sm text-slate-500">Fermer</button></div>
            <p className="text-sm text-slate-600">À {String(cur.x).replace(".", ",")} m de la gauche, {String(cur.y).replace(".", ",")} m du mur.</p>
            {!cur.eq && <label className="block"><span className="label">Nom</span><input className="input" value={cur.name} onChange={(e) => upd(cur.id, { name: e.target.value.slice(0, 60) })} /></label>}
            {["scene", "piste", "table", "obstacle", "regie", "porte"].includes(cur.kind) && <div className="grid grid-cols-2 gap-2">{(["w", "d"] as const).map((k) => <label key={k} className="block"><span className="label">{k === "w" ? "Largeur (m)" : "Profondeur (m)"}</span><input type="number" step="0.5" min="0.2" className="input" value={cur[k]} onChange={(e) => upd(cur.id, { [k]: clamp(Number(e.target.value) || 0.2, 0.2, 40) })} /></label>)}</div>}
            {cur.eq && cur.kind !== "sub" && <label className="block"><span className="label">Hauteur (m)</span><input type="number" step="0.1" min="0" max="20" className="input" value={cur.h ?? 0} onChange={(e) => upd(cur.id, { h: clamp(Number(e.target.value) || 0, 0, 20) })} /></label>}
            {cur.group && <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm">Wolfmix : groupe <b>{cur.group}</b>{cur.addr ? <>, adresse <b>{cur.addr}</b>{cur.uni! > 1 ? ` (sortie ${cur.uni})` : ""}</> : ", adresse à calculer plus bas"}</p>}
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="btn-secondary min-h-11" onClick={() => upd(cur.id, { rot: (cur.rot - 15) % 360 })}>Tourner à gauche</button>
              <button type="button" className="btn-secondary min-h-11" onClick={() => upd(cur.id, { rot: (cur.rot + 15) % 360 })}>Tourner à droite</button>
              <button type="button" className="btn-secondary min-h-11" onClick={() => mirror(cur)} disabled={!!cur.eq && (placed[cur.eq] ?? 0) >= (gear.find((g) => g.id === cur.eq)?.free ?? 0) * (gear.find((g) => g.id === cur.eq)?.unit ?? 1)}>Copier en miroir</button>
              <button type="button" className="btn-secondary min-h-11 text-rose-700" onClick={() => remove(cur.id)}>Retirer</button>
            </div>
          </section>
        ) : <p className="card p-4 text-sm text-slate-600">Touchez un élément pour le régler, faites-le glisser pour le déplacer. Au clavier : flèches pour bouger, Suppr pour retirer.</p>}
        <section className="card space-y-3 p-4">
          <h3 className="font-semibold">Ajouter</h3>
          <div className="flex flex-wrap gap-2">{PLACE.map((p) => <button key={p.kind} type="button" className="btn-secondary min-h-11" onClick={() => add(make(p.kind, p.label, room.w / 2, room.d / 2))}>{p.label}</button>)}</div>
          <label className="block"><span className="label">Du parc, encore libre ce jour-là</span>
            <select className="input" value="" onChange={(e) => addGear(e.target.value)}><option value="">Choisir…</option>{addable.map((g) => <option key={g.id} value={g.id}>{g.name} ({g.free * g.unit - (placed[g.id] ?? 0)})</option>)}</select>
          </label>
        </section>
        <section className="card space-y-3 p-4">
          <h3 className="font-semibold">Salle</h3>
          <div className="grid grid-cols-3 gap-2">{([["w", "Largeur"], ["d", "Longueur"], ["h", "Hauteur"]] as const).map(([k, l]) => <label key={k} className="block"><span className="label">{l}</span><input type="number" step="0.5" min={k === "h" ? 2 : 3} max="80" className="input" defaultValue={room[k]} key={`${k}${room[k]}`} onBlur={(e) => { const v = clamp(Number(e.target.value) || room[k], k === "h" ? 2 : 3, k === "h" ? 20 : 80); if (v !== room[k]) set((d) => ({ ...d, room: { ...d.room, [k]: v }, items: k === "h" ? d.items : d.items.map((i) => ({ ...i, x: k === "w" ? snap((i.x / d.room.w) * v) : i.x, y: k === "d" ? snap((i.y / d.room.d) * v) : i.y })) })); }} /></label>)}</div>
          <p className="text-xs text-slate-500">En mètres. Les éléments se replacent à la même proportion.</p>
        </section>
      </div>
    </div>
  );
}
