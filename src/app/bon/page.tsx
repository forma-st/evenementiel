"use client";
import { useActionState } from "react";
import { Logo } from "@/components/Logo";
import { openByCode } from "./actions";

/** Saisie du code d'un bon reçu sur papier. */
export default function CodePage() {
  const [state, run, pending] = useActionState(openByCode, null);
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <form action={run} className="card w-full max-w-sm space-y-4 p-6">
        <Logo className="h-11" />
        <div><h1 className="text-lg font-semibold">Réserver avec un bon cadeau</h1><p className="text-sm text-slate-500">Recopiez le code imprimé sur votre bon.</p></div>
        <label className="block"><span className="label">Code du bon</span><input name="code" required autoFocus autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="CAD-XXXX-XXXX" maxLength={30} className="input text-center font-mono text-lg tracking-widest uppercase" /></label>
        {state?.error && <p role="alert" className="text-sm text-rose-600">{state.error}</p>}
        <button className="btn-primary w-full" disabled={pending}>{pending ? "…" : "Continuer"}</button>
      </form>
    </div>
  );
}
