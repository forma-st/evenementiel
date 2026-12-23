"use client";
import { useActionState, useEffect, useMemo, useState } from "react";
type QuoteFormState = { error?: string } | null;
import { UNITS, totals, type QuoteLine, lineNet } from "@/lib/quotes";

type Line = QuoteLine & { unit: string; description?: string };
type CatalogOpt = { id: string; category: string; categoryLabel: string; label: string; description: string | null; unit: string; unitPrice: number; vatRate: number };

const empty = (vat: number): Line => ({ label: "", description: "", quantity: 1, unitPrice: 0, vatRate: vat, unit: "forfait" });
const eur = (n: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(n);

type Ent = { id: string; name: string; owner: string; vatExempt: boolean; mine: boolean };

export function QuoteEditor({ action, clients, dossiers, catalog, initial, vatExempt: vatDefault, mode = "quote", entities = [] }: {
  entities?: Ent[];
  mode?: "quote" | "invoice";
  action: (s: QuoteFormState, f: FormData) => Promise<QuoteFormState>;
  clients: { id: string; name: string }[];
  dossiers: { id: string; label: string; clientId: string; title: string; entityId?: string | null; shared?: boolean }[];
  catalog: CatalogOpt[];
  vatExempt: boolean;
  initial?: { entityId?: string | null; label?: string; clientId?: string; dossierId?: string; lines?: Line[]; discount?: number; depositPercent?: number; notes?: string | null; validUntil?: string; dueDate?: string; serviceDate?: string; isNew: boolean };
}) {
  const [state, run, pending] = useActionState(action, null);
  const [clientId, setClientId] = useState(initial?.clientId ?? "");
  const [dossierId, setDossierId] = useState(initial?.dossierId ?? "");
  // émetteur : ses propres entités, ou celle d'une prestation en commun
  const dos = dossiers.find((d) => d.id === dossierId);
  const choices = entities.filter((e) => e.mine || (dos?.shared && dos.entityId === e.id));
  const [entityId, setEntityId] = useState(initial?.entityId ?? (dos?.entityId && choices.some((c) => c.id === dos.entityId) ? dos.entityId : choices[0]?.id ?? ""));
  useEffect(() => { if (dos?.entityId && choices.some((c) => c.id === dos.entityId) && initial?.isNew) setEntityId(dos.entityId); }, [dossierId]); // eslint-disable-line react-hooks/exhaustive-deps
  const ent = entities.find((e) => e.id === entityId);
  const vatExempt = ent ? ent.vatExempt : vatDefault;
  const defVat = vatExempt ? 0 : 20;
  const [label, setLabel] = useState(initial?.label ?? (dossiers.find((d) => d.id === initial?.dossierId)?.title ?? ""));
  const [lines, setLines] = useState<Line[]>(initial?.lines?.length ? initial.lines : [empty(defVat)]);
  const [discount, setDiscount] = useState(initial?.discount ?? 0);
  const [discMode, setDiscMode] = useState<"eur" | "pct">("eur");
  const [discPct, setDiscPct] = useState(0);
  const [deposit, setDeposit] = useState(initial?.depositPercent ?? 30);
  const [pick, setPick] = useState("");
  const set = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const move = (i: number, d: number) => setLines((ls) => { const c = [...ls]; const [x] = c.splice(i, 1); c.splice(Math.max(0, Math.min(c.length, i + d)), 0, x); return c; });
  const t = useMemo(() => totals(lines, discount), [lines, discount]);
  // remise en % : suit le sous-total quand les lignes changent
  useEffect(() => { if (discMode === "pct") setDiscount(Math.round(t.grossHT * discPct) / 100); }, [t.grossHT, discMode, discPct]);
  const total = vatExempt ? t.totalHT : t.totalTTC;
  const in30 = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);

  const addFromCatalog = (id: string) => {
    const c = catalog.find((x) => x.id === id);
    if (!c) return;
    const line: Line = { label: c.label, description: c.description ?? "", quantity: 1, unitPrice: c.unitPrice, vatRate: vatExempt ? 0 : c.vatRate, unit: c.unit };
    setLines((ls) => (ls.length === 1 && !ls[0].label && !ls[0].unitPrice ? [line] : [...ls, line]));
    setPick("");
  };
  const groups = [...new Set(catalog.map((c) => c.categoryLabel))];

  return (
    <form action={run} className="space-y-6">
      <input type="hidden" name="lines" value={JSON.stringify(vatExempt ? lines.map((l) => ({ ...l, vatRate: 0 })) : lines)} />
      <input type="hidden" name="entityId" value={entityId} />
      <div className="card grid gap-4 p-6 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="label">{mode === "invoice" ? "Objet de la facture *" : "Objet du devis *"}</span>
          <input name="label" required value={label} onChange={(e) => setLabel(e.target.value)} placeholder={mode === "invoice" ? "Ex. Mariage du 12 juin — DJ et sonorisation" : "Ex. Mariage de Julie et Thomas — DJ et sonorisation"} className="input" />
        </label>
        <label className="block">
          <span className="label">Client *</span>
          <select name="clientId" required value={clientId} onChange={(e) => { setClientId(e.target.value); setDossierId(""); }} className="input">
            <option value="" disabled>Choisir…</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        {choices.length > 1 && (
          <label className="block sm:col-span-2">
            <span className="label">{mode === "invoice" ? "Facture émise par" : "Devis émis par"}</span>
            <select value={entityId} onChange={(e) => setEntityId(e.target.value)} className="input">{choices.map((e) => <option key={e.id} value={e.id}>{e.name}{e.owner ? ` (${e.owner})` : ""}</option>)}</select>
          </label>
        )}
        <label className="block">
          <span className="label">Prestation liée</span>
          <select name="dossierId" value={dossierId} onChange={(e) => { setDossierId(e.target.value); if (!label) setLabel(dossiers.find((d) => d.id === e.target.value)?.title ?? ""); }} className="input">
            <option value="">Aucune</option>
            {dossiers.filter((d) => d.clientId === clientId).map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
          </select>
        </label>
        {mode === "invoice" ? (
          <>
            <label className="block"><span className="label">Date de la prestation</span><input name="serviceDate" type="date" defaultValue={initial?.serviceDate ?? ""} className="input" /></label>
            <label className="block"><span className="label">Échéance de paiement</span><input name="dueDate" type="date" defaultValue={initial?.dueDate ?? new Date(Date.now() + 15 * 864e5).toISOString().slice(0, 10)} className="input" /></label>
          </>
        ) : (
          <>
            <label className="block">
              <span className="label">Valable jusqu&apos;au</span>
              <input name="validUntil" type="date" defaultValue={initial?.validUntil ?? in30} className="input" />
            </label>
            <label className="block">
              <span className="label">Acompte à la réservation (%)</span>
              <input name="depositPercent" type="number" min={0} max={100} step="1" value={deposit} onChange={(e) => setDeposit(Number(e.target.value))} className="input" />
            </label>
          </>
        )}
      </div>

      <div className="card overflow-x-auto p-0">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-4">
          <select value={pick} onChange={(e) => addFromCatalog(e.target.value)} className="input max-w-md">
            <option value="">➕ Ajouter depuis le catalogue…</option>
            {groups.map((g) => (
              <optgroup key={g} label={g}>
                {catalog.filter((c) => c.categoryLabel === g).map((c) => <option key={c.id} value={c.id}>{c.label} — {eur(c.unitPrice)}</option>)}
              </optgroup>
            ))}
          </select>
          <button type="button" onClick={() => setLines((ls) => [...ls, empty(defVat)])} className="btn-secondary">+ Ligne libre</button>
        </div>
        <table className="table min-w-[900px]">
          <thead><tr><th className="w-[42%]">Désignation</th><th>Qté</th><th>Unité</th><th>PU HT</th><th>Remise</th>{!vatExempt && <th>TVA</th>}<th className="text-right">Total HT</th><th /></tr></thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={i} className="align-top">
                <td>
                  <input value={l.label} onChange={(e) => set(i, { label: e.target.value })} placeholder="Prestation…" className="input font-medium" />
                  <textarea value={l.description ?? ""} onChange={(e) => set(i, { description: e.target.value })} placeholder="Détail (facultatif)" rows={1} className="input mt-1 text-xs text-slate-600" />
                  {mode === "quote" && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <label className="flex items-center gap-1.5"><input type="checkbox" checked={!!l.optional} onChange={(e) => set(i, { optional: e.target.checked || undefined, chosen: undefined })} className="h-3.5 w-3.5 accent-brand-600" /> En option (le client la coche s&apos;il la veut)</label>
                      {l.optional && <label className="flex items-center gap-1.5"><input type="checkbox" checked={!!l.chosen} onChange={(e) => set(i, { chosen: e.target.checked || undefined })} className="h-3.5 w-3.5 accent-brand-600" /> déjà retenue</label>}
                    </div>
                  )}
                </td>
                <td><input type="number" min={0} step="any" value={l.quantity} onChange={(e) => set(i, { quantity: Number(e.target.value) })} className="input w-20" /></td>
                <td>
                  <select value={l.unit} onChange={(e) => set(i, { unit: e.target.value })} className="input w-28">
                    {UNITS.map(([v, lab]) => <option key={v} value={v}>{lab}</option>)}
                  </select>
                </td>
                <td><input type="number" step="0.01" value={l.unitPrice} onChange={(e) => set(i, { unitPrice: Number(e.target.value) })} className="input w-28" /></td>
                <td><div className="flex items-center gap-1"><input type="number" min={0} max={100} step="1" value={l.discount ?? ""} placeholder="0" onChange={(e) => set(i, { discount: Math.max(0, Math.min(100, Number(e.target.value) || 0)) || undefined })} className="input w-16" aria-label="Remise de la ligne en %" /><span className="text-slate-400">%</span></div></td>
                {!vatExempt && (
                  <td>
                    <select value={l.vatRate} onChange={(e) => set(i, { vatRate: Number(e.target.value) })} className="input w-24">
                      {[20, 10, 5.5, 2.1, 0].map((r) => <option key={r} value={r}>{r} %</option>)}
                    </select>
                  </td>
                )}
                <td className={`pt-5 text-right font-medium whitespace-nowrap ${l.optional && !l.chosen ? "text-slate-400" : ""}`}>{eur(lineNet(l))}{l.optional && !l.chosen ? <div className="text-xs font-normal">hors total</div> : null}{l.discount ? <div className="text-xs font-normal text-slate-400 line-through">{eur(l.quantity * l.unitPrice)}</div> : null}</td>
                <td className="pt-4 whitespace-nowrap text-slate-400">
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="px-1 hover:text-slate-700 disabled:opacity-30" title="Monter">↑</button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === lines.length - 1} className="px-1 hover:text-slate-700 disabled:opacity-30" title="Descendre">↓</button>
                  {lines.length > 1 && <button type="button" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} className="px-1 hover:text-rose-600" title="Supprimer">✕</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex flex-wrap items-start justify-between gap-6 border-t border-slate-100 p-4">
          <label className="block w-full max-w-md">
            <span className="label">{mode === "invoice" ? "Mentions complémentaires" : "Conditions particulières"}</span>
            <textarea name="notes" rows={3} defaultValue={initial?.notes ?? ""} className="input" placeholder="Ex. Repas prestataire à prévoir. Prise 16 A à proximité de l'emplacement DJ." />
          </label>
          <dl className="min-w-64 space-y-1.5 text-sm">
            <div className="flex items-center justify-between gap-3"><dt className="text-slate-500">Sous-total HT</dt><dd>{eur(t.grossHT)}</dd></div>
            {t.lineDiscounts > 0 && <div className="flex justify-between gap-3 text-xs text-emerald-700"><dt>dont remises sur les lignes</dt><dd>− {eur(t.lineDiscounts)}</dd></div>}
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Remise globale</dt>
              <dd className="flex items-center gap-1">
                <input type="hidden" name="discount" value={discount} />
                {discMode === "pct"
                  ? <input type="number" min={0} max={100} step="0.5" value={discPct} onChange={(e) => { const p = Math.max(0, Math.min(100, Number(e.target.value) || 0)); setDiscPct(p); setDiscount(Math.round(t.grossHT * p) / 100); }} className="input w-20 py-1 text-right" aria-label="Remise globale en %" />
                  : <input type="number" min={0} step="0.01" value={discount} onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))} className="input w-24 py-1 text-right" aria-label="Remise globale en euros" />}
                <div className="flex overflow-hidden rounded-lg ring-1 ring-slate-200 text-xs">{(["eur", "pct"] as const).map((m) => <button key={m} type="button" onClick={() => { setDiscMode(m); if (m === "pct") setDiscPct(t.grossHT ? Math.round((discount / t.grossHT) * 1000) / 10 : 0); }} className={`px-2 py-1 ${discMode === m ? "bg-ink text-paper" : ""}`}>{m === "eur" ? "€" : "%"}</button>)}</div>
              </dd>
            </div>
            {discount > 0 && discMode === "pct" && <div className="text-right text-xs text-slate-500">soit − {eur(discount)} HT</div>}
            {vatExempt ? (
              <div className="flex justify-between text-base font-semibold"><dt>Total net</dt><dd>{eur(t.totalHT)}</dd></div>
            ) : (
              <>
                <div className="flex justify-between"><dt className="text-slate-500">Total HT</dt><dd>{eur(t.totalHT)}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">TVA</dt><dd>{eur(t.vat)}</dd></div>
                <div className="flex justify-between text-base font-semibold"><dt>Total TTC</dt><dd>{eur(t.totalTTC)}</dd></div>
              </>
            )}
            {mode === "quote" && deposit > 0 && <div className="flex justify-between border-t border-slate-100 pt-1.5 text-brand-700"><dt>Acompte {deposit} %</dt><dd>{eur(Math.round(total * deposit) / 100)}</dd></div>}
          </dl>
        </div>
      </div>

      {state?.error && <p className="rounded-lg bg-rose-50 px-4 py-2 text-sm text-rose-700">{state.error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button name="andSend" value="0" className="btn-secondary" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer le brouillon"}</button>
        {mode === "invoice" ? (
          <button name="andSend" value="1" className="btn-primary" disabled={pending}>Enregistrer et émettre (numéro définitif)</button>
        ) : initial?.isNew !== false && (
          <>
            <button name="andSend" value="1" className="btn-primary" disabled={pending}>Enregistrer et envoyer au client</button>
            <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" name="email" defaultChecked className="h-4 w-4 accent-brand-600" /> par e-mail</label>
          </>
        )}
      </div>
    </form>
  );
}
