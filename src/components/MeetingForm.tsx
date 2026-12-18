"use client";
import { Portal } from "@/components/Portal";
import { useEffect, useMemo, useState, useTransition } from "react";
import { createFromMeeting, type MeetingInput } from "@/app/rdv/actions";
import { EVENT_KINDS, SERVICES } from "@/lib/presta";
import { pickPack } from "@/lib/packs";

type Cl = { id: string; name: string; email: string | null; phone: string | null };
type Item = { id: string; label: string; category: string; unitPrice: number; description: string | null };
const eur = (n: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
const KINDS = EVENT_KINDS.filter((k) => !["LOCATION", "PRET"].includes(k.id));
const DEFAULT_SV: Record<string, string[]> = { MARIAGE: ["DJ", "SONO", "LUMIERE"], ANNIVERSAIRE: ["DJ", "SONO", "LUMIERE"], ENTREPRISE: ["DJ", "SONO"], SOIREE: ["DJ", "SONO", "LUMIERE"], SEANCE: ["PHOTO"], BAPTEME: ["DJ", "SONO"] };

/** Formulaire de rendez-vous client (tablette, téléphone) : l'essentiel en quelques touches, puis devis et envois. */
export function MeetingForm({ clients, packs, options, questionnaires, initialClient, vatExempt }: { clients: Cl[]; packs: Item[]; options: Item[]; questionnaires: { id: string; title: string }[]; initialClient?: string; vatExempt: boolean }) {
  const [pending, run] = useTransition();
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [f, setF] = useState<MeetingInput>({ clientId: initialClient, eventType: "MARIAGE", guests: 80, services: DEFAULT_SV.MARIAGE, optionIds: [], status: "DEMANDE", makeQuote: true, sendPlan: false, automations: false, start: "18:00", end: "02:00" });
  const [busy, setBusy] = useState<{ reference: string; title: string; status: string }[] | null>(null);
  const set = <K extends keyof MeetingInput>(k: K, v: MeetingInput[K]) => setF((x) => ({ ...x, [k]: v }));
  const client = clients.find((c) => c.id === f.clientId);
  const matches = useMemo(() => (q.trim().length < 2 ? [] : clients.filter((c) => `${c.name} ${c.email ?? ""} ${c.phone ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6)), [q, clients]);
  const pack = pickPack(packs, f.eventType, f.guests ?? 0);
  const [packOverride, setPackOverride] = useState<string | null>(null);
  const packId = packOverride ?? pack?.id ?? "";
  const chosenPack = packs.find((p) => p.id === packId);
  const total = (chosenPack?.unitPrice ?? 0) + options.filter((o) => f.optionIds.includes(o.id)).reduce((a, o) => a + o.unitPrice, 0);
  useEffect(() => { setPackOverride(null); }, [f.eventType, f.guests]);
  useEffect(() => {
    if (!f.date) { setBusy(null); return; }
    fetch(`/api/disponibilite?date=${f.date}`).then((r) => r.json()).then((j) => setBusy(j.conflicts ?? [])).catch(() => setBusy(null));
  }, [f.date]);
  const chip = (on: boolean) => `rounded-2xl px-4 py-3 text-sm ring-1 transition active:scale-[.98] ${on ? "bg-brand-600 text-white ring-brand-600" : "bg-white ring-slate-200"}`;
  const submit = () => run(async () => { const r = await createFromMeeting({ ...f, packId }); if (r?.error) setErr(r.error); });

  return (
    <div className="space-y-4 pb-28">
      <section className="card space-y-3 p-4">
        <h2 className="font-semibold">👤 Le client</h2>
        {client ? (
          <div className="flex items-center justify-between rounded-xl bg-brand-50 p-3"><div><div className="font-medium">{client.name}</div><div className="text-xs text-slate-500">{[client.phone, client.email].filter(Boolean).join(" · ")}</div></div><button type="button" onClick={() => set("clientId", undefined)} className="text-sm text-link-600">Changer</button></div>
        ) : (
          <>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔎 Client existant (nom, e-mail, téléphone)…" className="input py-3" />
            {matches.length > 0 && <ul className="divide-y divide-slate-100 rounded-xl ring-1 ring-slate-200">{matches.map((c) => <li key={c.id}><button type="button" onClick={() => { set("clientId", c.id); setQ(""); }} className="w-full px-3 py-2.5 text-left text-sm"><b>{c.name}</b> <span className="text-slate-500">{c.email ?? c.phone ?? ""}</span></button></li>)}</ul>}
            <div className="grid gap-2 sm:grid-cols-3">
              <input value={f.name ?? ""} onChange={(e) => set("name", e.target.value)} placeholder="Nouveau client : prénoms et nom *" className="input py-3" autoComplete="off" />
              <input value={f.phone ?? ""} onChange={(e) => set("phone", e.target.value)} inputMode="tel" placeholder="Téléphone" className="input py-3" autoComplete="off" />
              <input value={f.email ?? ""} onChange={(e) => set("email", e.target.value)} type="email" inputMode="email" placeholder="E-mail" className="input py-3" autoComplete="off" />
            </div>
          </>
        )}
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="font-semibold">🎉 L&apos;événement</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{KINDS.map((k) => <button key={k.id} type="button" onClick={() => setF((x) => ({ ...x, eventType: k.id, services: DEFAULT_SV[k.id] ?? x.services }))} className={chip(f.eventType === k.id)}>{k.icon} {k.label}</button>)}</div>
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="block"><span className="label">Date</span><input type="date" value={f.date ?? ""} onChange={(e) => set("date", e.target.value)} className="input py-3" /></label>
          <label className="block"><span className="label">Début</span><input type="time" value={f.start} onChange={(e) => set("start", e.target.value)} className="input py-3" /></label>
          <label className="block"><span className="label">Fin</span><input type="time" value={f.end} onChange={(e) => set("end", e.target.value)} className="input py-3" /></label>
        </div>
        {busy && (busy.length ? <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">⚠️ Date déjà prise : {busy.map((b) => `${b.title} (${b.reference})`).join(", ")}</p> : <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">✅ Date libre</p>)}
        <div className="grid gap-2 sm:grid-cols-2">
          <input value={f.venue ?? ""} onChange={(e) => set("venue", e.target.value)} placeholder="Lieu (salle, domaine…)" className="input py-3" />
          <input value={f.city ?? ""} onChange={(e) => set("city", e.target.value)} placeholder="Ville" className="input py-3" />
        </div>
        <div>
          <span className="label">Invités</span>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => set("guests", Math.max(0, (f.guests ?? 0) - 10))} className="h-12 w-12 rounded-xl text-xl ring-1 ring-slate-200">−</button>
            <input type="number" value={f.guests ?? ""} onChange={(e) => set("guests", Number(e.target.value))} className="input w-24 py-3 text-center text-lg font-semibold" aria-label="Nombre d'invités" />
            <button type="button" onClick={() => set("guests", (f.guests ?? 0) + 10)} className="h-12 w-12 rounded-xl text-xl ring-1 ring-slate-200">+</button>
            <div className="flex flex-wrap gap-1">{[50, 100, 150, 200].map((n) => <button key={n} type="button" onClick={() => set("guests", n)} className="rounded-full px-2.5 py-1 text-xs ring-1 ring-slate-200">{n}</button>)}</div>
          </div>
        </div>
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="font-semibold">🎧 Prestations et formule</h2>
        <div className="flex flex-wrap gap-2">{SERVICES.map((x) => <button key={x.id} type="button" onClick={() => set("services", f.services.includes(x.id) ? f.services.filter((y) => y !== x.id) : [...f.services, x.id])} className={chip(f.services.includes(x.id))}>{x.icon} {x.label}</button>)}</div>
        <label className="block"><span className="label">Formule {pack && !packOverride && <span className="font-normal text-emerald-700">· proposée pour {f.guests} invités</span>}</span>
          <select value={packId} onChange={(e) => setPackOverride(e.target.value)} className="input py-3">
            <option value="">Aucune formule (sur mesure)</option>
            {packs.map((p) => <option key={p.id} value={p.id}>{p.label} — {eur(p.unitPrice)}</option>)}
          </select>
        </label>
        {options.length > 0 && <div><span className="label">Options</span><div className="grid gap-2 sm:grid-cols-2">{options.map((o) => <button key={o.id} type="button" onClick={() => set("optionIds", f.optionIds.includes(o.id) ? f.optionIds.filter((y) => y !== o.id) : [...f.optionIds, o.id])} className={`${chip(f.optionIds.includes(o.id))} flex items-center justify-between text-left`}><span>{o.label}</span><span className="shrink-0 pl-2 font-semibold tabular-nums">{eur(o.unitPrice)}</span></button>)}</div></div>}
        <label className="block"><span className="label">Budget annoncé par le client (€)</span><input inputMode="decimal" value={f.budget ?? ""} onChange={(e) => set("budget", Number(e.target.value.replace(",", ".")) || undefined)} className="input py-3" /></label>
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="font-semibold">🎵 Ambiance et notes</h2>
        <textarea value={f.music ?? ""} onChange={(e) => set("music", e.target.value)} rows={2} placeholder="Styles, incontournables, à éviter… (ex. années 80, zouk, pas de rap)" className="input" />
        <textarea value={f.notes ?? ""} onChange={(e) => set("notes", e.target.value)} rows={3} placeholder="Notes du rendez-vous : déroulé, contraintes du lieu, horaires du traiteur, contact sur place…" className="input" />
      </section>

      <section className="card space-y-2 p-4">
        <h2 className="font-semibold">➡️ Et ensuite ?</h2>
        <div className="grid grid-cols-2 gap-2">{([["DEMANDE", "📝 Demande à chiffrer"], ["OPTION", "📌 Bloquer la date (option)"]] as const).map(([k, l]) => <button key={k} type="button" onClick={() => set("status", k)} className={chip(f.status === k)}>{l}</button>)}</div>
        <label className="flex items-center gap-3 rounded-xl px-1 py-2"><input type="checkbox" checked={!!f.shared} onChange={(e) => set("shared", e.target.checked)} className="h-5 w-5 accent-brand-600" /> Prestation en commun avec mon associé (devis et factures visibles par les deux)</label>
        <label className="flex items-center gap-3 rounded-xl px-1 py-2"><input type="checkbox" checked={f.makeQuote} onChange={(e) => set("makeQuote", e.target.checked)} className="h-5 w-5 accent-brand-600" /> Préparer le devis en brouillon (formule + options)</label>
        <label className="flex items-center gap-3 rounded-xl px-1 py-2"><input type="checkbox" checked={f.sendPlan} onChange={(e) => set("sendPlan", e.target.checked)} className="h-5 w-5 accent-brand-600" /> Envoyer l&apos;espace organisation au client (déroulé, musique, options)</label>
        {questionnaires.length > 0 && <label className="flex flex-wrap items-center gap-3 px-1 py-2"><span>Envoyer un questionnaire :</span><select value={f.questionnaireId ?? ""} onChange={(e) => set("questionnaireId", e.target.value || undefined)} className="input w-auto py-2"><option value="">Aucun</option>{questionnaires.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select></label>}
        <label className="flex items-center gap-3 rounded-xl px-1 py-2 text-sm text-slate-600"><input type="checkbox" checked={f.automations} onChange={(e) => set("automations", e.target.checked)} className="h-5 w-5 accent-brand-600" /> Déclencher aussi les automatisations habituelles (accusé de réception…)</label>
        {(f.sendPlan || f.questionnaireId) && !(client?.email || f.email) && <p className="text-xs text-amber-700">Ajoutez l&apos;e-mail du client pour les envois.</p>}
      </section>

      <Portal><div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <div className="min-w-0 flex-1"><div className="text-xs text-slate-500">Estimation</div><div className="text-lg font-semibold tabular-nums">{total ? `${eur(total)}${vatExempt ? "" : " HT"}` : "—"}</div></div>
          <button type="button" disabled={pending} onClick={submit} className="btn-primary px-6 py-3 text-base">{pending ? "Création…" : "✅ Créer la prestation"}</button>
        </div>
        {err && <p role="alert" className="mx-auto mt-1 max-w-3xl text-sm font-medium text-rose-700">⛔ {err}</p>}
      </div></Portal>
    </div>
  );
}
