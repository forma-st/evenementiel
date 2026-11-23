"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/** Aperçu avant envoi : le PDF, la page que verra le client, et l'e-mail. */
export function QuotePreview({ pdf, page, email }: { pdf: string; page: string; email: { to: string; subject: string; body: string } }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"pdf" | "page" | "mail">("pdf");
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = ""; };
  }, [open]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-secondary">👁 Aperçu avant envoi</button>
      {open && createPortal(
        <div role="dialog" aria-modal="true" aria-label="Aperçu du devis" className="fixed inset-0 z-50 flex flex-col bg-[rgba(8,15,30,.65)] p-2 backdrop-blur-sm sm:p-6" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="card mx-auto flex h-full w-full max-w-5xl flex-col overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-2.5">
              <div role="tablist" className="flex gap-1">
                {([["pdf", "📄 PDF"], ["page", "🌐 Page du client"], ["mail", "✉ E-mail"]] as const).map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`rounded-full px-3 py-1.5 text-sm ${tab === k ? "bg-ink text-paper" : "hover:bg-slate-100"}`}>{l}</button>)}
              </div>
              <span className="ml-auto text-xs text-slate-500">Rien n&apos;est envoyé tant que vous ne cliquez pas sur « Envoyer ».</span>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100" aria-label="Fermer">✕</button>
            </div>
            {tab === "pdf" && <iframe src={`${pdf}#toolbar=0&navpanes=0&view=FitH`} title="PDF du devis" className="w-full flex-1 bg-slate-100" />}
            {tab === "page" && <iframe src={page} title="Page du client" className="w-full flex-1 bg-slate-100" />}
            {tab === "mail" && (
              <div className="flex-1 overflow-y-auto p-5">
                <dl className="mb-4 space-y-1 text-sm"><div><dt className="inline text-slate-500">À : </dt><dd className="inline">{email.to || <span className="text-amber-700">pas d&apos;e-mail sur la fiche client</span>}</dd></div><div><dt className="inline text-slate-500">Objet : </dt><dd className="inline font-medium">{email.subject}</dd></div></dl>
                <div className="rounded-xl bg-slate-50 p-4 text-sm whitespace-pre-wrap ring-1 ring-slate-200/60">{email.body}</div>
                <p className="mt-2 text-xs text-slate-500">Texte modifiable dans Paramètres › Modèles d&apos;e-mails (« Envoi du devis »).</p>
              </div>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
