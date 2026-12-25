"use client";
import { useId } from "react";
import type { Item, Room } from "@/lib/stage/types";
import type { Look } from "@/lib/stage/looks";

/** Rendu dessiné de la salle vue depuis le public, à partir du plan réel et d'une ambiance. */
export function SceneView({ items, room, look, crowd = 0, className = "", label }: { items: Item[]; room: Room; look: Look; crowd?: number; className?: string; label?: string }) {
  const id = useId().replace(/[^\w]/g, "");
  const cam = room.d + 6, H = Math.max(2.6, room.h);
  const k = (430 * cam) / room.w;
  const kz = (150 * cam) / H;
  const X = (x: number, y: number) => 320 + ((x - room.w / 2) * k) / (cam - y);
  const Y = (z: number, y: number) => 212 - ((z - H * 0.42) * kz) / (cam - y);
  const S = (m: number, y: number) => (m * k) / (cam - y);
  const c = look.colors;
  const by = (kind: string) => items.filter((i) => i.kind === kind);
  const wallTop = Y(H, 0), wallBot = Y(0, 0), l = X(0, 0), r = X(room.w, 0);
  const lyres = look.move === "off" ? [] : by("lyre"), haze = by("fog").length > 0;
  const pars = by("par"), wash = by("wash");
  const lit = pars.length + wash.length + by("lyre").length > 0;
  const regie = by("regie")[0], scene = by("scene")[0];
  const box = (i: Item, h: number, fill: string, z0 = 0) => { const w = Math.max(3, S(i.w, i.y)); return <rect key={i.id} x={X(i.x, i.y) - w / 2} y={Y(z0 + h, i.y)} width={w} height={Math.max(2, Y(z0, i.y) - Y(z0 + h, i.y))} rx="1.5" fill={fill} />; };
  const heads = Math.min(26, Math.round(crowd / 9));
  return (
    <svg viewBox="0 0 640 360" className={className} role="img" aria-label={label ?? `Rendu de la salle, ambiance ${look.name}`} preserveAspectRatio="xMidYMid slice">
      <defs>
        <filter id={`b${id}`} x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="16" /></filter>
        <filter id={`s${id}`} x="-20%" y="-5%" width="140%" height="110%"><feGaussianBlur stdDeviation="2.2" /></filter>
        <clipPath id={`w${id}`}><rect x={l} y={wallTop} width={r - l} height={wallBot - wallTop} /></clipPath>
        <linearGradient id={`f${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1c2238" /><stop offset="1" stopColor="#070912" /></linearGradient>
        {c.map((x, i) => <linearGradient key={i} id={`g${i}${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={x} stopOpacity={haze ? 0.85 : 0.45} /><stop offset="1" stopColor={x} stopOpacity="0" /></linearGradient>)}
      </defs>
      <rect width="640" height="360" fill="#070912" />
      <polygon points={`${l},${wallBot} ${r},${wallBot} 760,360 -120,360`} fill={`url(#f${id})`} />
      <polygon points={`${l},${wallTop} ${l},${wallBot} -120,360 -120,-60`} fill="#10142299" />
      <polygon points={`${r},${wallTop} ${r},${wallBot} 760,360 760,-60`} fill="#10142299" />
      <rect x={l} y={wallTop} width={r - l} height={wallBot - wallTop} fill={lit ? "#20263f" : "#1a1e2e"} />
      {/* PAR : couleur qui monte le long des murs */}
      <g filter={`url(#b${id})`} opacity=".85">
        {pars.map((p, i) => { const nearWall = p.x < room.w * 0.15 || p.x > room.w * 0.85; const w = S(0.9, p.y); return <ellipse key={p.id} cx={X(p.x, p.y) + (nearWall ? 0 : 0)} cy={Y(H * 0.42, p.y)} rx={w} ry={(Y(0, p.y) - Y(H, p.y)) * 0.5} fill={c[i % c.length]} opacity=".55" />; })}
        {pars.length > 0 && <g clipPath={`url(#w${id})`}>{[0.12, 0.37, 0.63, 0.88].map((t, i) => <ellipse key={t} cx={l + (r - l) * t} cy={wallBot} rx="34" ry={(wallBot - wallTop) * 0.9} fill={c[i % c.length]} opacity=".5" />)}</g>}
        {wash.map((p, i) => <ellipse key={p.id} cx={X(room.w / 2 + (p.x - room.w / 2) * 0.5, room.d * 0.42)} cy={Y(0, room.d * 0.42)} rx="105" ry="24" fill={c[(i + 1) % c.length]} opacity=".5" />)}
        {!lit && regie && <ellipse cx={X(regie.x, regie.y)} cy={Y(1, regie.y)} rx="60" ry="34" fill="#ffd9a0" opacity=".35" />}
      </g>
      {scene && <><polygon points={`${X(scene.x - scene.w / 2, scene.y - scene.d / 2)},${Y(0.6, scene.y - scene.d / 2)} ${X(scene.x + scene.w / 2, scene.y - scene.d / 2)},${Y(0.6, scene.y - scene.d / 2)} ${X(scene.x + scene.w / 2, scene.y + scene.d / 2)},${Y(0.6, scene.y + scene.d / 2)} ${X(scene.x - scene.w / 2, scene.y + scene.d / 2)},${Y(0.6, scene.y + scene.d / 2)}`} fill="#2b3150" /><polygon points={`${X(scene.x - scene.w / 2, scene.y + scene.d / 2)},${Y(0.6, scene.y + scene.d / 2)} ${X(scene.x + scene.w / 2, scene.y + scene.d / 2)},${Y(0.6, scene.y + scene.d / 2)} ${X(scene.x + scene.w / 2, scene.y + scene.d / 2)},${Y(0, scene.y + scene.d / 2)} ${X(scene.x - scene.w / 2, scene.y + scene.d / 2)},${Y(0, scene.y + scene.d / 2)}`} fill="#0d1120" />
        {[-0.28, 0, 0.28].map((t) => { const x = X(scene.x + t * scene.w, scene.y), y = Y(0.6, scene.y), u = S(1, scene.y); return <g key={t} fill="#05070e"><circle cx={x} cy={y - u * 1.55} r={u * 0.14} /><path d={`M${x - u * 0.24} ${y}L${x - u * 0.2} ${y - u * 1.35}h${u * 0.4}L${x + u * 0.24} ${y}z`} /></g>; })}</>}
      {/* lyres : faisceaux */}
      <g style={{ mixBlendMode: "screen" }} filter={`url(#s${id})`}>
        {lyres.map((p, i) => {
          const x = X(p.x, p.y), y = Y(p.h ?? 2.4, p.y), t = lyres.length > 1 ? i / (lyres.length - 1) - 0.5 : 0;
          // faisceaux symétriques : de l'extérieur vers la piste, ceux du milieu vers le plafond
          const side = p.x < room.w / 2 ? 1 : -1, up = Math.abs(t) < 0.25 && lyres.length > 2;
          const ex = look.move === "fast" ? x + side * (up ? -90 : 120) : x - t * 230, ey = look.move === "fast" ? (up ? -20 : 300) : 285, w = 26;
          return <polygon key={p.id} points={`${x - 2},${y} ${x + 2},${y} ${ex + w},${ey} ${ex - w},${ey}`} fill={c[i % c.length]} opacity={haze ? 0.42 : 0.2} />;
        })}
      </g>
      {by("lyre").map((p, i) => <circle key={p.id} cx={X(p.x, p.y)} cy={Y(p.h ?? 2.4, p.y)} r={look.move === "off" ? 2.5 : 4.5} fill={look.move === "off" ? "#3a4263" : c[i % c.length]} />)}
      {wash.map((p, i) => <circle key={p.id} cx={X(p.x, p.y)} cy={Y(p.h ?? 2.4, p.y)} r="4" fill={c[(i + 1) % c.length]} />)}
      {[...by("sub"), ...by("top"), ...by("rappel")].sort((a, b) => a.y - b.y).map((i) => i.kind === "sub" ? box(i, 0.62, "#05070e") : <g key={i.id}><path d={`M${X(i.x, i.y)} ${Y(0, i.y)}V${Y(1.5, i.y)}`} stroke="#05070e" strokeWidth="2.5" />{box(i, 0.65, "#05070e", 1.45)}</g>)}
      {regie && !scene && <g>{box(regie, 1.05, "#0a0e1c")}<rect x={X(regie.x, regie.y) - S(regie.w, regie.y) / 2} y={Y(1.05, regie.y)} width={S(regie.w, regie.y)} height="2.5" fill={c[0]} opacity=".9" /><g fill="#05070e"><circle cx={X(regie.x, regie.y)} cy={Y(1.68, regie.y)} r={S(0.14, regie.y)} /><path d={`M${X(regie.x, regie.y) - S(0.26, regie.y)} ${Y(1.05, regie.y)}q${S(0.04, regie.y)} ${-S(0.46, regie.y)} ${S(0.26, regie.y)} ${-S(0.46, regie.y)}t${S(0.26, regie.y)} ${S(0.46, regie.y)}z`} /></g></g>}
      {by("pix").map((p, i) => <rect key={p.id} x={X(p.x, p.y) - S(p.w, p.y) / 2} y={Y(1, p.y)} width={S(p.w, p.y)} height="5" rx="2" fill={c[(i + 1) % c.length]} />)}
      {haze && <rect x="0" y={wallTop} width="640" height="230" fill={c[0]} opacity=".07" />}
      <g fill="#03040a">{Array.from({ length: heads }, (_, i) => { const row = i % 2, x = 12 + (i * 620) / Math.max(1, heads - 1), y = (row ? 338 : 322) + ((i * 7) % 5) * 2; return <g key={i}><circle cx={x} cy={y - 17} r="10" /><path d={`M${x - 20} 362q0 -${362 - y + 6} 20 -${362 - y + 6}t20 ${362 - y + 6}z`} /></g>; })}</g>
    </svg>
  );
}
