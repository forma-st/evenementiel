"use client";
import { useActionState } from "react";
import { saveMyBilling } from "@/app/(staff)/parametres/facturation/actions";

type P = { name?: string; tagline?: string; legal?: string; address?: string; siret?: string; vat?: string; phone?: string; email?: string; web?: string; iban?: string; bic?: string; quoteFooter?: string; vatExempt?: boolean };

export function BillingForm({ profile, code, logo, locked }: { profile: P; code: string; logo: string | null; locked: boolean }) {
  const [state, run, pending] = useActionState(saveMyBilling, null);
  const F = ({ k, label, ph, wide }: { k: keyof P; label: string; ph?: string; wide?: boolean }) => (
    <label className={`block ${wide ? "sm:col-span-2" : ""}`}><span className="label">{label}</span><input name={k} defaultValue={(profile[k] as string) ?? ""} placeholder={ph} className="input" /></label>
  );
  return (
    <form action={run} className="space-y-5">
      <section className="card grid gap-4 p-5 sm:grid-cols-2">
        <h2 className="font-semibold sm:col-span-2">Identité</h2>
        <F k="name" label="Nom sous lequel vous facturez *" ph="Steevy L. — DJ" />
        <F k="tagline" label="Activité (sous le nom)" ph="DJ · Sonorisation · Éclairage" />
        <F k="legal" label="Forme juridique" ph="Entreprise individuelle (micro-entreprise)" />
        <F k="siret" label="SIRET" ph="123 456 789 00012" />
        <label className="block sm:col-span-2"><span className="label">Adresse</span><textarea name="address" rows={2} defaultValue={profile.address ?? ""} className="input" /></label>
        <F k="phone" label="Téléphone" />
        <F k="email" label="E-mail" />
        <F k="web" label="Site web" />
        <F k="vat" label="N° de TVA intracommunautaire" ph="(si assujetti)" />
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="vatExempt" defaultChecked={profile.vatExempt ?? true} className="h-4 w-4 accent-brand-600" /> TVA non applicable, art. 293 B du CGI (franchise en base, micro-entreprise)</label>
      </section>
      <section className="card grid gap-4 p-5 sm:grid-cols-2">
        <h2 className="font-semibold sm:col-span-2">Règlements et documents</h2>
        <F k="iban" label="IBAN (pour les virements)" />
        <F k="bic" label="BIC" />
        <label className="block"><span className="label">Préfixe de numérotation *</span><input name="code" required defaultValue={code} readOnly={locked} maxLength={5} placeholder="SL" className="input uppercase" /><span className="mt-1 block text-xs text-slate-500">{locked ? "Figé : des factures ont déjà été émises." : <>Vos devis seront numérotés DEV-<b>{code || "SL"}</b>-2026-0001 et vos factures FA-<b>{code || "SL"}</b>-2026-0001.</>}</span></label>
        <label className="block"><span className="label">Logo (PNG ou JPEG, 600 Ko max.)</span><input type="file" name="logo" accept="image/png,image/jpeg" className="input py-1.5" />{logo && <span className="mt-1 flex items-center gap-2 text-xs"><img src={logo} alt="Logo actuel" className="h-8 w-auto rounded bg-[#fff] p-0.5" /><label className="flex items-center gap-1"><input type="checkbox" name="removeLogo" /> retirer</label></span>}</label>
        <label className="block sm:col-span-2"><span className="label">Mentions en bas des devis</span><textarea name="quoteFooter" rows={2} defaultValue={profile.quoteFooter ?? ""} placeholder="Devis valable 30 jours. Réservation à réception de l'acompte." className="input" /></label>
      </section>
      <div className="flex flex-wrap items-center gap-3"><button className="btn-primary" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer ma fiche de facturation"}</button>{state?.ok && <span className="text-sm text-emerald-700">✓ {state.ok}</span>}{state?.error && <span role="alert" className="text-sm font-medium text-rose-700">⛔ {state.error}</span>}</div>
    </form>
  );
}
