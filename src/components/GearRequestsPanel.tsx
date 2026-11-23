"use client";
import { useState, useTransition } from "react";
import { answerGearRequest } from "@/app/(staff)/materiel/demande/actions";
import { toast } from "@/lib/toast";

export type GearReqView = { id: string; requester: string; purpose: string | null; dossier: string | null; when: string; items: string; notes: string | null };

/** Demandes de matériel en attente (responsables) : accepter réserve et crée la liste de préparation. */
export function GearRequestsPanel({ rows }: { rows: GearReqView[] }) {
  const [pending, run] = useTransition();
  const [note, setNote] = useState<Record<string, string>>({});
  return (
    <ul className="divide-y divide-slate-100">
      {rows.map((r) => (
        <li key={r.id} className="space-y-2 px-4 py-3 text-sm">
          <div className="flex flex-wrap items-center gap-2"><b>{r.requester}</b><span className="text-slate-500">· {r.when}</span><span className="text-slate-600">· {r.dossier ?? r.purpose ?? "usage personnel"}</span></div>
          <div>{r.items}</div>
          {r.notes && <div className="text-xs text-slate-500">« {r.notes} »</div>}
          <div className="flex flex-wrap items-center gap-2">
            <input value={note[r.id] ?? ""} onChange={(e) => setNote({ ...note, [r.id]: e.target.value })} placeholder="Réponse (facultatif)" className="input max-w-xs py-1 text-xs" />
            <button disabled={pending} onClick={() => run(async () => { const x = await answerGearRequest(r.id, true, note[r.id]); toast(x?.error ? x.error : "Demande acceptée", { body: x?.error ? undefined : "Matériel réservé, liste de préparation créée.", tone: x?.error ? "error" : "success" }); })} className="btn-primary py-1 text-xs">✅ Accepter et préparer</button>
            <button disabled={pending} onClick={() => run(async () => { await answerGearRequest(r.id, false, note[r.id]); })} className="btn-secondary py-1 text-xs">Refuser</button>
          </div>
        </li>
      ))}
    </ul>
  );
}
