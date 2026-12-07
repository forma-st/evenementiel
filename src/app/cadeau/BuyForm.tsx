"use client";
import { useActionState, useState } from "react";
import { buyGift } from "./actions";

type T = { id: string; title: string; description: string | null; price: number; emoji: string; color: string; durationMin: number; sessions: number; validityMonths: number; includes: string | null };
type Prefill = { buyerName: string; buyerEmail: string; buyerPhone: string; recipientName: string };
const eur = (n: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
const dur = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ""}` : `${m} min`);

export function BuyForm({ templates, card, iban, initial, prefill, payLink = false }: { templates: T[]; card: boolean; iban: string; initial?: string; prefill?: Prefill; payLink?: boolean }) {
  const [state, run, pending] = useActionState(buyGift, null);
  const [pick, setPick] = useState(initial && templates.some((t) => t.id === initial) ? initial : templates[0]?.id);
  const [sendTo, setSendTo] = useState("ACHETEUR");
  const t = templates.find((x) => x.id === pick);
  return (
    <form action={run} className="space-y-8">
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <fieldset>
        <legend className="mb-3 text-lg font-semibold">1. Le cadeau</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {templates.map((x) => (
            <label key={x.id} className={`relative flex cursor-pointer flex-col gap-1 rounded-2xl border-2 bg-[color:var(--card-bg,#fff)] p-4 transition ${pick === x.id ? "border-brand-600 shadow-md" : "border-slate-200 hover:border-slate-300"}`}>
              <input type="radio" name="templateId" value={x.id} checked={pick === x.id} onChange={() => setPick(x.id)} className="sr-only" />
              <span className="flex items-start gap-3"><span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl" style={{ background: `${x.color}1f` }}>{x.emoji}</span>
                <span className="min-w-0 flex-1"><b className="block leading-snug">{x.title}</b><span className="text-xs text-slate-500">{x.sessions > 1 ? `${x.sessions} séances de ` : ""}{dur(x.durationMin)} · valable {x.validityMonths} mois</span></span>
                <b className="text-lg tabular-nums" style={{ color: x.color }}>{eur(x.price)}</b></span>
              {x.description && <span className="text-sm text-slate-600">{x.description}</span>}
              {x.includes && pick === x.id && <ul className="mt-1 space-y-0.5 text-xs text-slate-600">{x.includes.split("\n").filter(Boolean).map((l) => <li key={l}>✓ {l}</li>)}</ul>}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-3 text-lg font-semibold">2. Pour qui ?</legend>
        <label className="sm:col-span-2"><span className="label">Prénom et nom de la personne gâtée *</span><input name="recipientName" required maxLength={120} defaultValue={prefill?.recipientName} className="input" /></label>
        <label className="sm:col-span-2"><span className="label">Petit mot (imprimé sur le bon)</span><textarea name="message" rows={2} maxLength={600} placeholder="Joyeux anniversaire ! Hâte de voir les photos…" className="input" /></label>
        <div className="space-y-2 sm:col-span-2">
          <span className="label">Le bon est envoyé…</span>
          <label className="flex items-start gap-2 text-sm"><input type="radio" name="sendTo" value="ACHETEUR" checked={sendTo === "ACHETEUR"} onChange={() => setSendTo("ACHETEUR")} className="mt-1" /> à moi, pour l&apos;imprimer ou l&apos;offrir en main propre (carte PDF prête à imprimer)</label>
          <label className="flex items-start gap-2 text-sm"><input type="radio" name="sendTo" value="BENEFICIAIRE" checked={sendTo === "BENEFICIAIRE"} onChange={() => setSendTo("BENEFICIAIRE")} className="mt-1" /> directement à la personne gâtée, par e-mail</label>
        </div>
        {sendTo === "BENEFICIAIRE" && <label className="sm:col-span-2"><span className="label">E-mail de la personne gâtée *</span><input name="recipientEmail" type="email" required maxLength={160} className="input" /></label>}
      </fieldset>
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-3 text-lg font-semibold">3. Vos coordonnées</legend>
        <label><span className="label">Votre nom *</span><input name="buyerName" required maxLength={120} autoComplete="name" defaultValue={prefill?.buyerName} className="input" /></label>
        <label><span className="label">Votre e-mail *</span><input name="buyerEmail" type="email" required maxLength={160} autoComplete="email" defaultValue={prefill?.buyerEmail} className="input" /></label>
        <label><span className="label">Téléphone</span><input name="buyerPhone" type="tel" maxLength={30} autoComplete="tel" defaultValue={prefill?.buyerPhone} className="input" /></label>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="mb-3 text-lg font-semibold">4. Règlement {t && <span className="font-normal text-slate-500">· {eur(t.price)}</span>}</legend>
        {card && <label className="flex items-start gap-2 text-sm"><input type="radio" name="pay" value="CB" defaultChecked className="mt-1" /> Carte bancaire, paiement sécurisé : le bon part tout de suite</label>}
        {payLink && <label className="flex items-start gap-2 text-sm"><input type="radio" name="pay" value="LIEN" defaultChecked={!card} className="mt-1" /> Paiement en ligne par lien sécurisé (carte, Apple Pay…) : le bon part dès réception</label>}
        <label className="flex items-start gap-2 text-sm"><input type="radio" name="pay" value="AUTRE" defaultChecked={!card && !payLink} className="mt-1" /> {iban ? "Virement bancaire" : "Virement ou chèque"} : le bon part dès réception du règlement</label>
      </fieldset>
      {state?.error && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{state.error}</p>}
      <button className="btn-primary w-full py-3 text-base" disabled={pending || !t}>{pending ? "…" : `Offrir ce bon${t ? ` · ${eur(t.price)}` : ""}`}</button>
    </form>
  );
}
