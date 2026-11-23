"use client";
import { useEffect, useState, useTransition } from "react";
import { estimateRental, submitRental, type RentalAnswers } from "./actions";

const EVENTS: [string, string, string][] = [["ANNIVERSAIRE", "🎂", "Anniversaire"], ["SOIREE", "🎉", "Soirée entre amis"], ["MARIAGE", "💍", "Mariage / fiançailles"], ["ENTREPRISE", "🏢", "Événement pro"], ["AUTRE", "✨", "Autre"]];
const GUESTS: [number, string][] = [[20, "Moins de 30"], [50, "30 à 60"], [100, "60 à 120"], [180, "120 à 250"], [300, "Plus de 250"]];
const NEEDS: [string, string, string, string][] = [
  ["ambiance", "🎶", "Musique d'ambiance", "Pendant l'apéro ou le repas, pour discuter sans crier."],
  ["danse", "🕺", "Soirée dansante", "Faire danser tout le monde jusqu'au bout de la nuit."],
  ["micro", "🎤", "Discours / micro", "Mot des mariés, quiz, karaoké, remise de cadeaux…"],
  ["lumiere", "💡", "Lumières dansantes", "Jeux de lumière colorés sur la piste."],
  ["effets", "🌫️", "Effet fumée", "Nuage au sol pour l'ouverture de bal ou une entrée."],
  ["mix", "🎛️", "Je mixe moi-même", "Contrôleur DJ pour brancher votre ordinateur ou clé USB."],
  ["photobooth", "📸", "Photobooth", "Borne photo avec impressions pour vos invités."],
];
const eur = (n: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
const iso = (d: Date) => d.toISOString().slice(0, 10);
type Est = { items: { name: string; qty: number; ok: boolean; price: number | null }[]; total: number; days: number; complete: boolean };

/** Questionnaire guidé : quelques questions avec exemples, le matériel adapté et une estimation en direct. */
export function RentalWizard({ vatExempt }: { vatExempt: boolean }) {
  const sat = new Date(); sat.setDate(sat.getDate() + ((6 - sat.getDay() + 7) % 7 || 7));
  const [a, setA] = useState<RentalAnswers>({ event: "ANNIVERSAIRE", guests: 50, outdoor: false, needs: ["ambiance", "danse"], startDate: iso(sat), startTime: "14:00", endDate: iso(new Date(sat.getTime() + 864e5)), endTime: "12:00", delivery: false });
  const [est, setEst] = useState<Est | null>(null);
  const [contact, setContact] = useState({ name: "", email: "", phone: "", address: "", message: "", website: "" });
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState("");
  const [pending, run] = useTransition();
  useEffect(() => { const t = setTimeout(() => estimateRental(a).then(setEst).catch(() => {}), 350); return () => clearTimeout(t); }, [a]);
  const toggle = (n: string) => setA((x) => ({ ...x, needs: x.needs.includes(n) ? x.needs.filter((y) => y !== n) : [...x.needs, n] }));
  const chip = (on: boolean) => `rounded-2xl px-4 py-3 text-left text-sm ring-1 transition ${on ? "bg-brand-600 text-white ring-brand-600" : "bg-white ring-slate-200 hover:bg-slate-50"}`;

  if (sent) return <div className="py-8 text-center"><div className="text-4xl">🎉</div><h2 className="mt-2 text-xl font-semibold">Demande envoyée !</h2><p className="mt-1 text-slate-600">Nous vérifions la disponibilité du matériel et revenons vers vous très vite avec un devis.</p></div>;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-6">
        <section><h2 className="mb-2 font-semibold">1. C&apos;est pour quel événement ?</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{EVENTS.map(([k, i, l]) => <button key={k} type="button" onClick={() => setA({ ...a, event: k })} className={chip(a.event === k)}>{i} {l}</button>)}</div></section>
        <section><h2 className="mb-2 font-semibold">2. Combien de personnes ?</h2>
          <div className="flex flex-wrap gap-2">{GUESTS.map(([n, l]) => <button key={n} type="button" onClick={() => setA({ ...a, guests: n })} className={chip(a.guests === n)}>{l}</button>)}</div>
          <div className="mt-2 flex gap-2">{[[false, "🏠 En intérieur"], [true, "🌳 En extérieur"]].map(([v, l]) => <button key={String(v)} type="button" onClick={() => setA({ ...a, outdoor: v as boolean })} className={chip(a.outdoor === v)}>{l}</button>)}</div>
          {a.outdoor && <p className="mt-1 text-xs text-slate-500">En extérieur, le son porte moins : nous prévoyons un peu plus de puissance. Pensez à une prise électrique à proximité.</p>}</section>
        <section><h2 className="mb-2 font-semibold">3. De quoi avez-vous besoin ?</h2>
          <div className="grid gap-2 sm:grid-cols-2">{NEEDS.map(([k, i, l, ex]) => <button key={k} type="button" aria-pressed={a.needs.includes(k)} onClick={() => toggle(k)} className={chip(a.needs.includes(k))}><span className="block font-medium">{i} {l}</span><span className={`block text-xs ${a.needs.includes(k) ? "opacity-85" : "text-slate-500"}`}>{ex}</span></button>)}</div></section>
        <section><h2 className="mb-2 font-semibold">4. Quand ?</h2>
          <div className="grid gap-3 sm:grid-cols-4">
            <label className="block"><span className="label">Retrait le</span><input type="date" value={a.startDate} onChange={(e) => setA({ ...a, startDate: e.target.value })} className="input" /></label>
            <label className="block"><span className="label">à</span><input type="time" value={a.startTime} onChange={(e) => setA({ ...a, startTime: e.target.value })} className="input" /></label>
            <label className="block"><span className="label">Retour le</span><input type="date" min={a.startDate} value={a.endDate} onChange={(e) => setA({ ...a, endDate: e.target.value })} className="input" /></label>
            <label className="block"><span className="label">à</span><input type="time" value={a.endTime} onChange={(e) => setA({ ...a, endTime: e.target.value })} className="input" /></label>
          </div>
          <div className="mt-2 flex gap-2">{[[false, "🚗 Je viens le chercher"], [true, "🚚 Livraison et installation"]].map(([v, l]) => <button key={String(v)} type="button" onClick={() => setA({ ...a, delivery: v as boolean })} className={chip(a.delivery === v)}>{l}</button>)}</div></section>
        <section className="space-y-3"><h2 className="font-semibold">5. Vos coordonnées</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <input value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} placeholder="Nom *" className="input" />
            <input value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} type="email" placeholder="E-mail *" className="input" />
            <input value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} inputMode="tel" placeholder="Téléphone" className="input" />
          </div>
          {a.delivery && <input value={contact.address} onChange={(e) => setContact({ ...contact, address: e.target.value })} placeholder="Adresse de livraison" className="input" />}
          <textarea value={contact.message} onChange={(e) => setContact({ ...contact, message: e.target.value })} rows={3} placeholder="Une précision ? (taille de la salle, étage, horaires…)" className="input" />
          <input value={contact.website} onChange={(e) => setContact({ ...contact, website: e.target.value })} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
          <button type="button" disabled={pending} onClick={() => run(async () => { const r = await submitRental(a, contact); if (r.error) setErr(r.error); else setSent(true); })} className="btn-primary w-full py-3 text-base sm:w-auto">{pending ? "Envoi…" : "Recevoir mon devis"}</button>
          {err && <p role="alert" className="text-sm font-medium text-rose-700">⛔ {err}</p>}
        </section>
      </div>
      <aside className="lg:sticky lg:top-6 lg:self-start">
        <div className="card overflow-hidden">
          <div className="nav-navy px-4 py-3"><div className="text-sm opacity-80">Notre recommandation</div><div className="text-2xl font-semibold">{est && est.items.length ? (est.complete && est.total ? `≈ ${eur(est.total)}${vatExempt ? "" : " HT"}` : "Sur devis") : "—"}</div>{est && est.items.length > 0 && <div className="text-xs opacity-80">pour {est.days} jour{est.days > 1 ? "s" : ""}, estimation indicative</div>}</div>
          {!est || est.items.length === 0 ? <p className="p-4 text-sm text-slate-500">Cochez vos besoins : le matériel adapté s&apos;affiche ici.</p> : (
            <ul className="divide-y divide-slate-100 text-sm">{est.items.map((i) => <li key={i.name} className="flex items-center gap-2 px-4 py-2"><span className="w-8 font-semibold tabular-nums">{i.qty}×</span><span className="flex-1">{i.name}{!i.ok && <span className="block text-xs text-amber-700">disponibilité à confirmer</span>}</span>{i.price != null && <span className="text-slate-500 tabular-nums">{eur(i.price)}</span>}</li>)}</ul>
          )}
          <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500">Nous ajustons avec vous si besoin. Caution demandée au retrait.</p>
        </div>
      </aside>
    </div>
  );
}
