"use client";
import { useRef, useState } from "react";
import { captionPhoto } from "@/app/(staff)/prestations/[id]/installation/actions";
import { autoPlan, make, patch } from "@/lib/stage/advise";
import type { Analysis, Gear, Item, Photo, StageData, Visit } from "@/lib/stage/types";
import type { Setter } from "./InstallationApp";

/** Réduit une photo de téléphone à 1 600 px : envoi rapide, même avec peu de réseau. */
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error())), "image/jpeg", 0.82));
}

const fr = (n: number) => String(n).replace(".", ",");

/** Plan proposé par l'IA : on part du plan automatique et on déplace chaque appareil où elle l'a conseillé. */
export function applyAnalysis(gear: Gear[], d: StageData, a: Analysis): StageData {
  const room = { w: a.salle.w, d: a.salle.d, h: a.salle.h };
  const base = autoPlan(gear, { ...d, room });
  const left = [...a.placements];
  const moved: Item[] = base.map((i) => { const k = left.findIndex((p) => p.role === i.kind); if (k < 0) return i; const [p] = left.splice(k, 1); return { ...i, x: p.x, y: p.y, rot: p.rot, ...(i.eq ? { h: p.h } : {}) }; });
  const names: Record<string, string> = { prise: "Prise", porte: "Porte", obstacle: "Obstacle", piste: "Piste", scene: "Scène", regie: "Régie" };
  return { ...d, room, items: patch(gear, [...moved, ...left.filter((p) => names[p.role]).map((p) => make(p.role, names[p.role], p.x, p.y, { rot: p.role === "porte" && (p.x < 0.6 || p.x > room.w - 0.6) ? 90 : p.rot }))], d.ch) };
}

export function VisitTab({ id, gear, data, set, visit, setVisit, photos: initial, analysis, ai, canUpload, before, next }: { id: string; gear: Gear[]; data: StageData; set: Setter; visit: Visit; setVisit: (v: Partial<Visit>) => void; photos: Photo[]; analysis: Analysis | null; ai: boolean; canUpload: boolean; before: () => Promise<void>; next: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState(initial);
  const [up, setUp] = useState(0);
  const [err, setErr] = useState("");
  const [res, setRes] = useState(analysis);
  const [busy, setBusy] = useState(false);
  const send = async (files: File[]) => {
    setErr("");
    for (const f of files.slice(0, 12 - photos.length)) {
      setUp((n) => n + 1);
      try {
        const fd = new FormData(); fd.append("file", await shrink(f), "visite.jpg");
        const r = await fetch(`/api/installation/${id}/photos`, { method: "POST", body: fd }), j = await r.json();
        if (!r.ok) throw new Error(j.error);
        setPhotos((x) => [...x, j]);
      } catch (e) { setErr((e as Error).message || `« ${f.name} » n'a pas pu être lue. Essayez en JPEG.`); }
      setUp((n) => n - 1);
    }
  };
  const drop = async (p: Photo) => { const r = await fetch(`/api/installation/${id}/photos?photo=${p.id}`, { method: "DELETE" }); if (r.ok) setPhotos((x) => x.filter((y) => y.id !== p.id)); else setErr("La photo n'a pas pu être retirée. Réessayez."); };
  const analyse = async () => {
    setBusy(true); setErr("");
    try { await before(); const r = await fetch(`/api/installation/${id}/analyse`, { method: "POST" }), j = await r.json(); if (!r.ok) throw new Error(j.error); setRes(j); }
    catch (e) { setErr((e as Error).message || "L'analyse n'a pas abouti. Réessayez."); }
    setBusy(false);
  };
  const area = (k: "power" | "access" | "limits" | "notes", label: string, ph: string) => <label className="block"><span className="label">{label}</span><textarea rows={k === "notes" ? 3 : 2} className="input" placeholder={ph} value={visit[k]} onChange={(e) => setVisit({ [k]: e.target.value })} /></label>;
  const block = (t: string, l: string[], tone = "") => l.length > 0 && <div className={tone}><h4 className="mb-1 font-semibold">{t}</h4><ul className="list-disc space-y-1 pl-5 text-sm">{l.map((x, i) => <li key={i}>{x}</li>)}</ul></div>;
  const placed = res?.placements.filter((p) => p.pourquoi && ["regie", "scene", "top", "sub", "lyre", "wash", "piste"].includes(p.role)) ?? [];
  const ROLE: Record<string, string> = { regie: "Régie", scene: "Scène", top: "Têtes", sub: "Caissons", lyre: "Lyres", wash: "Wash", piste: "Piste" };
  const why = Object.keys(ROLE).map((r) => ({ r, t: [...new Set(placed.filter((p) => p.role === r).map((p) => p.pourquoi))].slice(0, 2).join(" ") })).filter((x) => x.t);

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="space-y-5">
        <section className="card space-y-4 p-5">
          <h2 className="font-semibold">Photos du lieu</h2>
          <p className="text-sm text-slate-600">Prenez une photo depuis chaque angle, puis les prises, le plafond et les portes. 12 au plus.</p>
          {photos.length > 0 && <ul className="grid grid-cols-2 gap-3">{photos.map((p, i) => <li key={p.id} className="space-y-1.5"><img src={p.url} alt={p.caption || `Photo ${i + 1} du lieu`} className="aspect-4/3 w-full rounded-xl object-cover" /><input aria-label={`Légende de la photo ${i + 1}`} className="input" placeholder={`Photo ${i + 1} : que voit-on ?`} defaultValue={p.caption} onBlur={(e) => { const c = e.target.value; if (c !== p.caption) { setPhotos((x) => x.map((y) => (y.id === p.id ? { ...y, caption: c } : y))); captionPhoto(id, p.id, c); } }} /><button type="button" onClick={() => drop(p)} className="min-h-10 text-sm text-slate-500 hover:text-rose-700">Retirer</button></li>)}</ul>}
          <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { send([...(e.target.files ?? [])]); e.target.value = ""; }} />
          <button type="button" disabled={!canUpload || up > 0 || photos.length >= 12} onClick={() => input.current?.click()} className="btn-secondary min-h-11 w-full">{up ? "Envoi…" : "Ajouter des photos"}</button>
          {!canUpload && <p className="text-sm text-amber-700">Le stockage des fichiers n&apos;est pas configuré sur le serveur.</p>}
        </section>
        <section className="card space-y-4 p-5">
          <h2 className="font-semibold">Relevé</h2>
          {area("power", "Électricité", "Où sont les prises, combien de lignes, quel ampérage ?")}
          {area("access", "Accès", "Déchargement, escaliers, horaires d'installation")}
          {area("limits", "Contraintes", "Limiteur de bruit, voisinage, issues de secours, points d'accroche")}
          <div><span className="label">Brume et fumée</span><div className="flex flex-wrap gap-2">{([["ok", "Autorisée"], ["non", "Interdite"], ["", "À demander"]] as const).map(([v, l]) => <button key={v} type="button" aria-pressed={visit.smoke === v} onClick={() => setVisit({ smoke: v })} className={`min-h-11 rounded-xl px-4 text-sm font-medium ring-1 ${visit.smoke === v ? "bg-brand-600 text-[#fff] ring-brand-600" : "bg-white ring-slate-200"}`}>{l}</button>)}</div></div>
          {area("notes", "Notes et dimensions", "Ex. 12 m sur 18 m, plafond à 3,20 m, carrelage, baies vitrées à droite")}
        </section>
      </div>
      <section className="card h-fit space-y-4 p-5 lg:sticky lg:top-20">
        <h2 className="font-semibold">Proposition de l&apos;IA</h2>
        <p className="text-sm text-slate-600">À partir des photos, du relevé et du matériel retenu : meilleur mur pour la régie, place des enceintes et des projecteurs, points à vérifier. Vos photos sont envoyées au service IA pour l&apos;analyse.</p>
        <button type="button" onClick={analyse} disabled={busy || up > 0 || !ai || (!photos.length && !Object.values(visit).some(Boolean))} className="btn-primary min-h-12 w-full">{busy ? "Analyse en cours…" : res ? "Relancer l'analyse" : "Analyser le lieu"}</button>
        {!ai && <p className="text-sm text-amber-700">Clé ANTHROPIC_API_KEY absente : l&apos;analyse est désactivée, le reste fonctionne.</p>}
        <div role="status" aria-live="polite">{busy && <p className="text-sm text-slate-600">Cela prend souvent une à deux minutes. Vous pouvez rester sur cette page.</p>}</div>
        {err && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{err}</p>}
        {res && !busy && <div className="space-y-4 border-t border-slate-100 pt-4">
          <p>{res.resume}</p>
          <p className="text-sm"><b>Régie :</b> {res.mur_regie}</p>
          <p className="text-sm"><b>Salle :</b> {fr(res.salle.w)} × {fr(res.salle.d)} m, hauteur {fr(res.salle.h)} m{res.salle.fiabilite === "estimee" && <span className="ml-2 badge bg-amber-100 text-amber-800">estimée, à mesurer</span>}</p>
          <button type="button" className="btn-primary min-h-11 w-full" onClick={() => { set((d) => applyAnalysis(gear, d, res)); next(); }}>Appliquer au plan</button>
          <p className="text-xs text-slate-500">Le bouton Annuler du plan permet de revenir en arrière.</p>
          {why.length > 0 && <dl className="space-y-2 text-sm">{why.map((x) => <div key={x.r}><dt className="font-semibold">{ROLE[x.r]}</dt><dd className="text-slate-600">{x.t}</dd></div>)}</dl>}
          {block("Points d'attention", res.alertes, "rounded-xl bg-amber-50 p-4 text-amber-900")}
          {block("À vérifier sur place", res.a_verifier)}
          {block("Son", res.son)}{block("Lumière", res.lumiere)}
        </div>}
      </section>
    </div>
  );
}
