"use client";
import { useActionState, useState } from "react";
import { bookSlot } from "../actions";

type Day = { day: string; slots: string[] };
const fmtDay = (d: string) => new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" }).format(new Date(`${d}T12:00:00Z`));
const fmtTime = (s: string) => new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" }).format(new Date(s));

/** Choix d'un créneau libre (ou de dates souhaitées) puis coordonnées. */
export function BookingForm({ token, mode, days, defaults }: { token: string; mode: string; days: Day[]; defaults: { name: string; email: string } }) {
  const [state, run, pending] = useActionState(bookSlot.bind(null, token), null);
  const [slot, setSlot] = useState<string | null>(null);
  const [dayIdx, setDayIdx] = useState(0);
  const [askDates, setAskDates] = useState(mode === "DEMANDE" || days.length === 0);
  if (state?.ok) return <p role="status" className="rounded-xl bg-emerald-50 p-4 text-emerald-800">✓ {state.ok}</p>;
  const d = days[dayIdx];
  return (
    <form action={run} className="space-y-5">
      {!askDates ? (
        <div className="space-y-3">
          <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Jours disponibles">
            {days.map((x, i) => (
              <button key={x.day} type="button" role="tab" aria-selected={i === dayIdx} onClick={() => { setDayIdx(i); setSlot(null); }} className={`min-h-11 shrink-0 rounded-xl px-3 py-1.5 text-sm capitalize ring-1 ${i === dayIdx ? "bg-brand-600 font-medium text-white ring-brand-600" : "ring-slate-200 hover:ring-slate-300"}`}>
                {new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Paris" }).format(new Date(`${x.day}T12:00:00Z`))}
              </button>
            ))}
          </div>
          {d && <div><p className="mb-2 text-sm font-medium first-letter:uppercase">{fmtDay(d.day)}</p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{d.slots.map((x) => <button key={x} type="button" aria-pressed={slot === x} onClick={() => setSlot(x)} className={`min-h-11 rounded-xl text-sm font-medium tabular-nums ring-1 ${slot === x ? "bg-brand-600 text-white ring-brand-600" : "ring-slate-200 hover:ring-brand-500"}`}>{fmtTime(x)}</button>)}</div></div>}
          {slot && <input type="hidden" name="slot" value={slot} />}
          <button type="button" onClick={() => setAskDates(true)} className="text-sm text-link-600 hover:underline">Aucun créneau ne convient ? Proposez vos dates</button>
        </div>
      ) : (
        <div className="space-y-2">
          {days.length > 0 && mode !== "DEMANDE" && <button type="button" onClick={() => setAskDates(false)} className="text-sm text-link-600 hover:underline">← Voir les créneaux libres</button>}
          <label className="block"><span className="label">Vos disponibilités *</span><textarea name="wishes" required rows={3} maxLength={800} placeholder="Par ex. samedi 14 en fin de matinée, ou un mercredi après 17 h…" className="input" /></label>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <label><span className="label">Votre nom *</span><input name="name" required defaultValue={defaults.name} maxLength={120} autoComplete="name" className="input" /></label>
        <label><span className="label">E-mail</span><input name="email" type="email" defaultValue={defaults.email} maxLength={160} autoComplete="email" className="input" /></label>
        <label><span className="label">Téléphone</span><input name="phone" type="tel" maxLength={30} autoComplete="tel" className="input" /></label>
        <label className="sm:col-span-2"><span className="label">Une envie, une précision ?</span><input name="message" maxLength={600} placeholder="Lieu souhaité, nombre de personnes, style…" className="input" /></label>
      </div>
      {state?.error && <p role="alert" className="text-sm text-rose-600">{state.error}</p>}
      <button className="btn-primary w-full" disabled={pending || (!askDates && !slot)}>{pending ? "…" : askDates ? "Envoyer ma demande" : slot ? `Réserver le ${new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" }).format(new Date(slot))} à ${fmtTime(slot)}` : "Choisissez un créneau"}</button>
    </form>
  );
}
