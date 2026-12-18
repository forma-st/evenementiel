"use client";
import { useActionState } from "react";

type State = { ok: boolean; message: string } | null;

/** Envoi (ou renvoi) du lien de signature, avec confirmation visible. */
export function SendSignLinkButton({ action, alreadySent }: { action: (prev: State) => Promise<State>; alreadySent: boolean }) {
  const [state, run, pending] = useActionState(action, null);
  return (
    <form action={run} className="flex flex-col items-end gap-1">
      <button disabled={pending} className="btn-secondary py-1.5 text-xs">
        {pending ? "Envoi…" : alreadySent || state?.ok ? "✉ Renvoyer le lien par e-mail" : "✉ Envoyer le lien par e-mail"}
      </button>
      {state && (
        <p role="status" className={`max-w-xs text-xs ${state.ok ? "text-emerald-700 dark:text-emerald-400" : "text-brand-700"}`}>
          {state.ok ? "✓ " : ""}{state.message}
        </p>
      )}
    </form>
  );
}
