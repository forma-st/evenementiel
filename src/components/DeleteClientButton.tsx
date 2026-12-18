"use client";
import { useState, useTransition } from "react";
import { Portal } from "@/components/Portal";

/**
 * Suppression d'un client, ou anonymisation (RGPD) quand des factures doivent être conservées.
 */
export function DeleteClientButton({ action, anonymize, name, counts, compact }: {
  action: () => Promise<void>;
  anonymize?: () => Promise<void>;
  name: string;
  counts: { dossiers: number; quotes: number; tasks: number; invoices?: number; galleries?: number; signed?: number };
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const hasInvoices = (counts.invoices ?? 0) > 0 || (counts.signed ?? 0) > 0;
  const linked = [
    counts.dossiers && `${counts.dossiers} prestation(s)`,
    counts.quotes && `${counts.quotes} devis`,
    counts.tasks && `${counts.tasks} tâche(s)`,
    counts.galleries && `${counts.galleries} galerie(s) et leurs photos`,
  ].filter(Boolean);
  const run = (fn: () => Promise<void>) => start(async () => {
    setError("");
    try { await fn(); } catch (e) {
      // la redirection de fin d'action n'est pas une erreur
      if ((e as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) throw e;
      setError((e as Error).message || "L'opération a échoué.");
    }
  });
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={compact ? "rounded-md px-2 py-1 text-xs text-slate-400 hover:bg-brand-50 hover:text-brand-600" : "btn border border-brand-100 bg-white text-brand-600 hover:bg-brand-50"}
        title={hasInvoices ? "Anonymiser le client" : "Supprimer le client"}
      >
        {compact ? (hasInvoices ? "Anonymiser" : "Supprimer") : hasInvoices ? "🔒 Anonymiser" : "🗑 Supprimer"}
      </button>
      {open && (
        <Portal><div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={() => !pending && setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="del-client-title" onClick={(e) => e.stopPropagation()} className="card w-full max-w-md space-y-4 p-6 text-left">
            {hasInvoices ? (
              <>
                <h2 id="del-client-title" className="text-lg font-semibold">Anonymiser « {name} » ?</h2>
                <p className="text-sm text-slate-600">
                  Ce client a {counts.invoices ? <><b>{counts.invoices} facture(s)</b>, que la loi impose de conserver 10 ans</> : null}
                  {counts.invoices && counts.signed ? " et " : null}
                  {counts.signed ? <><b>{counts.signed} document(s) signé(s)</b>, à garder comme preuve</> : null} : il ne peut pas être supprimé.
                </p>
                <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
                  <li>Effacés : nom, coordonnées, contacts, accès portail, notes, réponses aux questionnaires, contenu des e-mails, galeries et photos.</li>
                  <li>Conservés : factures, devis, documents signés et montants.</li>
                </ul>
                <p className="text-sm text-slate-500">Pensez à télécharger ses données avant si la personne les a demandées. Cette action est définitive.</p>
              </>
            ) : (
              <>
                <h2 id="del-client-title" className="text-lg font-semibold">Supprimer « {name} » ?</h2>
                <p className="text-sm text-slate-600">
                  {linked.length > 0 ? <>Seront aussi supprimés : <b>{linked.join(", ")}</b>, les contacts, questionnaires et accès portail de ce client.</> : "Les contacts et accès portail de ce client seront aussi supprimés."}
                </p>
                <p className="text-sm text-slate-500">Cette action est définitive.</p>
              </>
            )}
            {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" disabled={pending} onClick={() => setOpen(false)} className="btn-secondary">Annuler</button>
              {hasInvoices
                ? anonymize && <button type="button" disabled={pending} onClick={() => run(anonymize)} className="btn-danger">{pending ? "Anonymisation…" : "Anonymiser définitivement"}</button>
                : <button type="button" disabled={pending} onClick={() => run(action)} className="btn-danger">{pending ? "Suppression…" : "Supprimer définitivement"}</button>}
            </div>
          </div>
        </div></Portal>
      )}
    </>
  );
}
