"use client";
import { useEffect, useState, useTransition } from "react";
import { TECH_ROLES, capFromSpl, sensitivity } from "@/lib/sonoCalc";

type Item = { name: string; info: string; techRole: string; techSpl: number | null; techCapacity: number | null; techWatts: number | null; techDmx: number | null; techUnits: number | null };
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
        <p className="truncate font-medium">{item.name}</p>
        <p className="text-xs text-slate-500">{item.info}</p>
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
    </form>
  );
}
