"use client";
import { useActionState, useState } from "react";
import { resetPassword } from "./actions";

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPassword.bind(null, token), null);
  const [show, setShow] = useState(false);
  return (
    <form action={action} className="space-y-4">
      <p className="text-sm text-slate-500">10 caractères minimum. Une phrase courte est plus facile à retenir et plus solide qu&apos;un mot compliqué.</p>
      <div>
        <label htmlFor="password" className="label">Nouveau mot de passe</label>
        <div className="relative">
          <input id="password" name="password" type={show ? "text" : "password"} required minLength={10} maxLength={200} autoComplete="new-password" autoFocus className="input pr-24" />
          <button type="button" onClick={() => setShow((v) => !v)} aria-pressed={show} className="absolute inset-y-1 right-1 rounded-lg px-3 text-xs font-medium text-slate-500 hover:bg-slate-100">{show ? "Masquer" : "Afficher"}</button>
        </div>
      </div>
      <label className="block"><span className="label">Confirmation</span><input name="confirm" type={show ? "text" : "password"} required maxLength={200} autoComplete="new-password" className="input" /></label>
      {state?.error && <p role="alert" className="text-sm text-rose-600">{state.error}</p>}
      <button className="btn-primary w-full" disabled={pending}>{pending ? "…" : "Enregistrer le nouveau mot de passe"}</button>
      <p className="text-xs text-slate-500">Par sécurité, vous serez déconnecté de tous vos appareils. La vérification en deux étapes reste active si vous l&apos;utilisez.</p>
    </form>
  );
}
