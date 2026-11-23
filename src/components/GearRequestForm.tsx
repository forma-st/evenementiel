"use client";
import { useActionState, useState } from "react";
import { requestGear } from "@/app/(staff)/materiel/demande/actions";
import { GearPicker } from "./GearPicker";

type D = { id: string; label: string; date: string | null; start: string | null; endDate: string | null; end: string | null };

/** Demande de matériel par un membre : pour une prestation, ou pour un usage personnel. */
export function GearRequestForm({ dossiers }: { dossiers: D[] }) {
  const [state, run, pending] = useActionState(requestGear, null);
  const [dId, setDId] = useState("");
  const today = new Date().toISOString().slice(0, 10);
  const [dt, setDt] = useState({ sd: today, st: "10:00", ed: today, et: "23:00" });
  const pickDossier = (id: string) => {
    setDId(id);
    const d = dossiers.find((x) => x.id === id);
    if (d?.date) setDt({ sd: d.date, st: d.start ?? "10:00", ed: d.endDate ?? d.date, et: d.end ?? "23:00" });
  };
  return (
    <form action={run} className="space-y-5">
      <section className="card space-y-3 p-5">
        <h2 className="font-semibold">1. Pour quoi ?</h2>
        <select name="dossierId" value={dId} onChange={(e) => pickDossier(e.target.value)} className="input">
          <option value="">Usage personnel / autre (ex. soirée d&apos;un ami)</option>
          {dossiers.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
        </select>
        {!dId && <input name="purpose" placeholder="Pour quoi ? (ex. anniversaire de mon cousin)" className="input" />}
      </section>
      <section className="card space-y-3 p-5">
        <h2 className="font-semibold">2. Quand ?</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <label className="block"><span className="label">Sortie le</span><input name="startDate" type="date" required value={dt.sd} onChange={(e) => setDt({ ...dt, sd: e.target.value })} className="input" /></label>
          <label className="block"><span className="label">à</span><input name="startTime" type="time" required value={dt.st} onChange={(e) => setDt({ ...dt, st: e.target.value })} className="input" /></label>
          <label className="block"><span className="label">Retour le</span><input name="endDate" type="date" required min={dt.sd} value={dt.ed} onChange={(e) => setDt({ ...dt, ed: e.target.value })} className="input" /></label>
          <label className="block"><span className="label">à</span><input name="endTime" type="time" required value={dt.et} onChange={(e) => setDt({ ...dt, et: e.target.value })} className="input" /></label>
        </div>
      </section>
      <section className="card space-y-3 p-5">
        <h2 className="font-semibold">3. Quel matériel ?</h2>
        <GearPicker date={dt.sd} start={dt.st} endDate={dt.ed} endTime={dt.et} />
        <textarea name="notes" rows={2} placeholder="Précisions : câbles, adaptateurs, je passe le chercher vendredi soir…" className="input" />
      </section>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-primary px-6" disabled={pending}>{pending ? "Envoi…" : "📨 Envoyer la demande"}</button>
        {state?.error && <p role="alert" className="text-sm font-medium text-rose-700">⛔ {state.error}</p>}
      </div>
    </form>
  );
}
