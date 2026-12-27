"use client";
import { useEffect, useState, useTransition } from "react";
import { TECH_ROLES, capFromSpl, sensitivity } from "@/lib/sonoCalc";

type Item = { name: string; brand: string | null; info: string; techRole: string; techSpl: number | null; techCapacity: number | null; techWatts: number | null; techDmx: number | null; techUnits: number | null };
const KEYS = ["techSpl", "techCapacity", "techWatts", "techDmx", "techUnits"] as const;
const str = (v: number | null) => (v == null ? "" : String(v));

/** Fiche technique d'un matériel : enregistrement avec retour visible (en cours, enregistré, erreur, modifié). */
export function TechEquipmentRow({ item, save }: { item: Item; save: (f: FormData) => Promise<{ ok: true } | { error: string }> }) {
  const init = { techRole: item.techRole, ...Object.fromEntries(KEYS.map((k) => [k, str(item[k])])) } as Record<string, string>;
  const [v, setV] = useState(init);
  const [saved, setSaved] = useState(init);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const dirty = Object.keys(v).some((k) => v[k] !== saved[k]);
  // valeurs changées côté serveur (ex. « Remplir d'après les noms ») : reprises si la ligne n'est pas en cours de saisie
  const sig = JSON.stringify(init);
  useEffect(() => {
    const next = JSON.parse(sig) as Record<string, string>;
    if (!dirty) { setV(next); setSaved(next); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setV({ ...v, [k]: e.target.value }); setMsg(null); };
  const sound = v.techRole === "TOP" || v.techRole === "SUB";
  const est = capFromSpl(Number(v.techSpl) || null, v.techRole);
  const rend = sound ? sensitivity(Number(v.techSpl) || null, Number(v.techWatts) || null) : null;

  type Found = { modele: string | null; role: string | null; spl: number | null; watts: number | null; dmx: number | null; modes_dmx: string | null; lot: number | null; note: string; sources: string[]; fiabilite: string; cached?: boolean };
  const [found, setFound] = useState<Found | null>(null);
  const [looking, setLooking] = useState(false);
  const [lookErr, setLookErr] = useState("");
  const fromFound = (r: Found): Record<string, string> => ({ techRole: r.role ?? "", techSpl: str(r.spl), techWatts: str(r.watts), techDmx: str(r.dmx), techUnits: r.lot && r.lot > 1 ? String(r.lot) : "" });
  async function lookup() {
    setLooking(true); setLookErr(""); setFound(null);
    try {
      const res = await fetch("/api/technique/specs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: item.name, brand: item.brand }) });
      const j = await res.json().catch(() => ({ error: "Réponse illisible." }));
      if (!res.ok) throw new Error(j.error || "Recherche impossible.");
      const r = j as Found; setFound(r);
      // seules les cases vides sont remplies ; rien n'est enregistré avant « Enregistrer »
      const f = fromFound(r), next = { ...v };
      for (const k of Object.keys(f)) if (!next[k] && f[k]) next[k] = f[k];
      setV(next); setMsg(null);
    } catch (e) { setLookErr(e instanceof Error ? e.message : "Recherche impossible."); }
    setLooking(false);
  }
  const differs = found ? Object.entries(fromFound(found)).filter(([k, x]) => x && v[k] && v[k] !== x) : [];
  const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    start(async () => {
      const r = await save(f).catch(() => ({ error: "Connexion perdue, réessayez." }));
      if ("ok" in r) { setSaved(v); setMsg({ ok: true, text: "✓ Enregistré" }); } else setMsg({ ok: false, text: r.error });
    });
  }
  const num = (k: string, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="text-xs text-slate-500" title={extra.title}>{label}<input name={k} type="number" inputMode="numeric" value={v[k]} onChange={set(k)} className="input mt-1" {...extra} /></label>
  );

  return (
    <form onSubmit={submit} className={`grid grid-cols-2 items-end gap-2 rounded-lg px-1 pb-6 pt-3 transition-colors sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1.4fr)_repeat(5,5.5rem)_7.5rem] ${msg?.ok && !dirty ? "bg-emerald-50/70" : ""}`}>
      <div className="col-span-2 min-w-0 sm:col-span-1">
        <p className="font-medium">{item.name}{item.brand && <span className="ml-1.5 text-xs font-normal text-slate-500">{item.brand}</span>}</p>
        <p className="text-xs text-slate-500">{item.info}</p>
        <button type="button" onClick={lookup} disabled={looking} className="mt-1 text-xs font-medium text-link-600 hover:underline disabled:text-slate-400">{looking ? "Recherche de la fiche…" : "🔍 Chercher les specs"}</button>
        {rend && <p className="text-xs text-slate-500" title="SPL max moins 10·log(watts RMS). Approché : le SPL max est souvent donné en crête.">Rendement ≈ {rend} dB (1 W, 1 m)</p>}
      </div>
      <label className="col-span-2 text-xs text-slate-500 sm:col-span-1">Rôle
        <select name="techRole" value={v.techRole} onChange={set("techRole")} className="input mt-1">
          <option value="">Non utilisé</option>
          {TECH_ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
        </select>
      </label>
      {num("techSpl", "SPL max (dB)", { min: 90, max: 160, placeholder: sound ? "ex. 128" : "", title: "SPL max (crête) à 1 m, sur la fiche du fabricant" })}
      {num("techCapacity", "Personnes", { min: 0, placeholder: est ? `≈ ${est}` : "", title: "Laissez vide pour l'estimation d'après le SPL" })}
      {num("techWatts", sound ? "Watts RMS" : "Watts", { min: 0, title: "Enceinte : puissance RMS. Projecteur : consommation." })}
      {num("techDmx", "Canaux DMX", { min: 0, max: 64 })}
      {num("techUnits", "Lot", { min: 1, placeholder: "1" })}
      <div className="relative col-span-2 sm:col-span-1">
        <button disabled={pending} className={`w-full py-2 text-sm ${dirty ? "btn-primary" : "btn-secondary"}`}>{pending ? "Enregistrement…" : "Enregistrer"}</button>
        <p role="status" className={`absolute inset-x-0 top-full mt-0.5 text-center text-xs ${msg && !msg.ok ? "text-rose-600" : dirty ? "text-amber-700" : "text-emerald-700"}`}>
          {pending ? "" : msg && !msg.ok ? msg.text : dirty ? "Non enregistré" : msg?.text ?? ""}
        </p>
      </div>
      {(found || lookErr) && (
        <div className={`col-span-full rounded-lg px-3 py-2 text-xs ${lookErr ? "bg-rose-50 text-rose-700" : found?.fiabilite === "fiche" ? "bg-sky-50 text-slate-700" : "bg-amber-50 text-slate-700"}`}>
          {lookErr || (found && (
            <>
              <p>
                <b>{found.fiabilite === "fiche" ? "Fiche trouvée" : found.fiabilite === "estimee" ? "Estimation d'après un modèle proche" : "Rien de fiable trouvé"}</b>
                {found.modele ? ` : ${found.modele}` : ""}.{" "}
                {[found.spl && `${found.spl} dB`, found.watts && `${found.watts} W`, found.dmx && `${found.dmx} canaux DMX`, found.lot && found.lot > 1 && `lot de ${found.lot}`].filter(Boolean).join(", ")}
                {found.modes_dmx ? ` (modes : ${found.modes_dmx})` : ""}
              </p>
              {found.note && <p className="mt-0.5 text-slate-600">{found.note}</p>}
              <p className="mt-0.5 text-slate-500">
                Cases vides remplies, à vérifier puis <b>Enregistrer</b>.
                {found.sources.length > 0 && <> Sources : {found.sources.map((u, i) => <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="text-link-600 hover:underline">{i ? ", " : ""}{host(u)}</a>)}.</>}
                {found.cached && " (recherche déjà faite, sans frais)"}
              </p>
              {differs.length > 0 && (
                <p className="mt-1">Différent de vos valeurs : {differs.map(([k, x]) => `${({ techRole: "rôle", techSpl: "SPL", techWatts: "watts", techDmx: "DMX", techUnits: "lot" } as Record<string, string>)[k]} ${x}`).join(", ")}.{" "}
                  <button type="button" onClick={() => { setV({ ...v, ...Object.fromEntries(differs) }); setMsg(null); }} className="font-medium text-link-600 hover:underline">Reprendre les valeurs trouvées</button></p>
              )}
            </>
          ))}
        </div>
      )}
    </form>
  );
}
