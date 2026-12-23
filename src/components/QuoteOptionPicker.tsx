"use client";
import { useState, useTransition } from "react";

type Opt = { index: number; label: string; description?: string; price: string; chosen: boolean };

/** Options d'un devis que le client coche avant d'accepter ou de signer (le total et le document suivent). */
export function QuoteOptionPicker({ options, save, note }: { options: Opt[]; save: (chosen: number[]) => Promise<{ error?: string } | void>; note?: string }) {
  const [chosen, setChosen] = useState(() => new Set(options.filter((o) => o.chosen).map((o) => o.index)));
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const toggle = (i: number) => {
    const next = new Set(chosen);
    if (next.has(i)) next.delete(i);
    else next.add(i);
    setChosen(next);
    setError(null);
    start(async () => {
      const r = await save([...next]);
      if (r && r.error) { setError(r.error); setChosen(chosen); }
    });
  };
  return (
    <fieldset className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200 dark:bg-white/5 dark:ring-white/10">
      <legend className="px-1 text-sm font-semibold">Options proposées</legend>
      <p className="mb-3 text-xs text-slate-500">{note ?? "Cochez celles que vous souhaitez ajouter : le total est mis à jour."}</p>
      <ul className="space-y-2">
        {options.map((o) => (
          <li key={o.index}>
            <label className="flex cursor-pointer items-start gap-3 rounded-lg p-2 hover:bg-white dark:hover:bg-white/5">
              <input type="checkbox" checked={chosen.has(o.index)} onChange={() => toggle(o.index)} disabled={pending} className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{o.label}</span>
                {o.description && <span className="block text-xs whitespace-pre-wrap text-slate-500">{o.description}</span>}
              </span>
              <span className="shrink-0 text-sm tabular-nums">+ {o.price}</span>
            </label>
          </li>
        ))}
      </ul>
      <p role="status" className="mt-2 min-h-4 text-xs text-slate-500">{pending ? "Mise à jour du devis…" : error ? <span className="text-rose-600">{error}</span> : null}</p>
    </fieldset>
  );
}
