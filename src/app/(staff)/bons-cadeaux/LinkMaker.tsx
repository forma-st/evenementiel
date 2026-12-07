"use client";
import { useMemo, useState } from "react";

/** Lien vers la boutique, prérempli pour un client (modèle choisi, nom, e-mail, bénéficiaire). */
export function LinkMaker({ base, templates }: { base: string; templates: { key: string; label: string }[] }) {
  const [v, setV] = useState({ m: templates[0]?.key ?? "", de: "", mail: "", tel: "", pour: "" });
  const [copied, setCopied] = useState(false);
  const url = useMemo(() => {
    const p = new URLSearchParams();
    for (const [k, x] of Object.entries(v)) if (x.trim()) p.set(k, x.trim());
    return `${base}/cadeau${p.toString() ? `?${p}` : ""}`;
  }, [v, base]);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setCopied(false); setV({ ...v, [k]: e.target.value }); };
  const copy = async () => { try { await navigator.clipboard.writeText(url); setCopied(true); } catch { setCopied(false); } };
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="sm:col-span-2"><span className="label">Bon proposé</span><select value={v.m} onChange={set("m")} className="input">{templates.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select></label>
        <label><span className="label">Nom de l&apos;acheteur</span><input value={v.de} onChange={set("de")} placeholder="Emilie" className="input" /></label>
        <label><span className="label">Son e-mail</span><input value={v.mail} onChange={set("mail")} type="email" className="input" /></label>
        <label><span className="label">Son téléphone</span><input value={v.tel} onChange={set("tel")} type="tel" className="input" /></label>
        <label><span className="label">Personne gâtée (si connue)</span><input value={v.pour} onChange={set("pour")} className="input" /></label>
      </div>
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3">
        <code className="min-w-0 flex-1 text-xs break-all">{url}</code>
        <button type="button" onClick={copy} className="btn-primary py-1.5 text-sm">{copied ? "✓ Copié" : "Copier le lien"}</button>
        <a href={url} target="_blank" rel="noreferrer" className="btn-secondary py-1.5 text-sm">Ouvrir ↗</a>
      </div>
      <p className="text-xs text-slate-500">Le client arrive sur la boutique avec ce bon déjà sélectionné et ses coordonnées remplies : il n&apos;a plus qu&apos;à indiquer la personne gâtée et à régler.</p>
    </div>
  );
}
