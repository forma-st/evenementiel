"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { cancelSecondFactor, login, verifySecondFactor, type LoginState } from "./actions";
import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function LoginPage() {
  const [state, action, pending] = useActionState(login, null);
  const [state2, action2, pending2] = useActionState<LoginState, FormData>(verifySecondFactor, null);
  const step = state2?.step === "2fa" || (state?.step === "2fa" && !state2?.error?.startsWith("Délai")) ? "2fa" : "password";
  const codeRef = useRef<HTMLInputElement>(null);
  const [show, setShow] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => { setDone(new URLSearchParams(location.search).get("reinitialise") === "1"); }, []);
  useEffect(() => { if (step === "2fa") codeRef.current?.focus(); }, [step]);

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      {step === "password" ? (
        <form action={action} className="card w-full max-w-sm space-y-4 p-6">
          <div>
            <Logo className="mb-3 h-11" />
            <p className="text-sm text-slate-500">Connexion équipe ou espace client</p>
          </div>
          <label className="block">
            <span className="label">E-mail</span>
            <input name="email" type="email" inputMode="email" autoCapitalize="none" spellCheck={false} required autoFocus className="input" autoComplete="username" maxLength={200} />
          </label>
          <div>
            <label htmlFor="password" className="label">Mot de passe</label>
            <div className="relative">
              <input id="password" name="password" type={show ? "text" : "password"} required className="input pr-24" autoComplete="current-password" maxLength={200} />
              <button type="button" onClick={() => setShow((v) => !v)} aria-pressed={show} className="absolute inset-y-1 right-1 rounded-lg px-3 text-xs font-medium text-slate-500 hover:bg-slate-100">{show ? "Masquer" : "Afficher"}</button>
            </div>
          </div>
          {done && !state?.error && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Mot de passe modifié. Connectez-vous avec le nouveau.</p>}
          {(state?.error || state2?.error) && <p role="alert" className="text-sm text-rose-600">{state?.error ?? state2?.error}</p>}
          <button className="btn-primary w-full" disabled={pending}>{pending ? "Connexion…" : "Se connecter"}</button>
          <Link href="/mot-de-passe-oublie" className="block text-center text-sm text-link-600 hover:underline">Mot de passe oublié ?</Link>
        </form>
      ) : (
        <form action={action2} className="card w-full max-w-sm space-y-4 p-6">
          <div>
            <Logo className="mb-3 h-11" />
            <h1 className="text-lg font-semibold">Vérification en deux étapes</h1>
            <p className="text-sm text-slate-500">Saisissez le code à 6 chiffres affiché par votre application d&apos;authentification, ou un code de secours.</p>
          </div>
          <input ref={codeRef} name="code" inputMode="numeric" autoComplete="one-time-code" required maxLength={20} placeholder="123 456" className="input text-center font-mono text-2xl tracking-[0.3em]" />
          {state2?.error && <p role="alert" className="text-sm text-rose-600">{state2.error}</p>}
          <button className="btn-primary w-full" disabled={pending2}>{pending2 ? "Vérification…" : "Valider"}</button>
          <button type="button" onClick={async () => { await cancelSecondFactor(); location.reload(); }} className="w-full text-sm text-slate-500 hover:text-ink">Retour</button>
        </form>
      )}
    </div>
  );
}
