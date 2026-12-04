"use client";
import Link from "next/link";
import { useActionState } from "react";
import { Logo } from "@/components/Logo";
import { requestReset } from "./actions";

export default function ForgotPage() {
  const [state, action, pending] = useActionState(requestReset, null);
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="card w-full max-w-sm space-y-4 p-6">
        <div>
          <Logo className="mb-3 h-11" />
          <h1 className="text-lg font-semibold">Mot de passe oublié</h1>
        </div>
        {state?.sent ? (
          <div className="space-y-3 text-sm">
            <p role="status" className="rounded-lg bg-emerald-50 p-3 text-emerald-800">Si un compte existe avec cette adresse, un e-mail vient de partir avec un lien pour choisir un nouveau mot de passe. Il est valable 1 heure.</p>
            <p className="text-slate-500">Rien reçu ? Regardez dans les indésirables, ou demandez à un administrateur de l&apos;équipe de réinitialiser votre mot de passe depuis Paramètres › Équipe.</p>
          </div>
        ) : (
          <form action={action} className="space-y-4">
            <p className="text-sm text-slate-500">Indiquez l&apos;adresse e-mail de votre compte : vous recevrez un lien pour choisir un nouveau mot de passe.</p>
            <label className="block">
              <span className="label">E-mail</span>
              <input name="email" type="email" inputMode="email" autoCapitalize="none" spellCheck={false} required autoFocus autoComplete="username" maxLength={200} className="input" />
            </label>
            {state?.error && <p role="alert" className="text-sm text-rose-600">{state.error}</p>}
            <button className="btn-primary w-full" disabled={pending}>{pending ? "Envoi…" : "Recevoir le lien"}</button>
          </form>
        )}
        <Link href="/login" className="block text-center text-sm text-link-600 hover:underline">← Retour à la connexion</Link>
      </div>
    </div>
  );
}
