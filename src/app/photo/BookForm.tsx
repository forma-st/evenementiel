"use client";
import { useActionState } from "react";
import { requestSession } from "./actions";

/** Formulaire de demande de séance (crée une demande dans le CRM). */
export function BookForm({ formulas, initial }: { formulas: { key: string; label: string }[]; initial?: string }) {
  const [state, run, pending] = useActionState(requestSession, null);
  if (state?.ok) return <p role="status" className="vt-ok">Merci ! Votre demande est bien arrivée : je vous réponds très vite pour caler la séance ensemble.</p>;
  return (
    <form action={run} className="vt-form">
      <input name="website" tabIndex={-1} autoComplete="off" className="vt-hp" aria-hidden />
      <label className="vt-wide"><span>Formule</span><select name="formule" defaultValue={initial ?? ""}><option value="">Je ne sais pas encore, conseillez-moi</option>{formulas.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}</select></label>
      <label><span>Nom *</span><input name="name" required maxLength={120} autoComplete="name" /></label>
      <label><span>E-mail *</span><input name="email" type="email" required maxLength={160} autoComplete="email" /></label>
      <label><span>Téléphone</span><input name="phone" type="tel" maxLength={30} autoComplete="tel" /></label>
      <label><span>Date souhaitée</span><input name="date" type="date" /></label>
      <label><span>Lieu</span><select name="place" defaultValue=""><option value="">À voir ensemble</option><option>En extérieur</option><option>À domicile</option><option>Studio mobile</option></select></label>
      <label><span>Ville</span><input name="city" maxLength={80} autoComplete="address-level2" /></label>
      <label className="vt-wide"><span>Qui sera sur les photos ?</span><input name="who" maxLength={300} placeholder="2 adultes, 2 enfants et notre husky…" /></label>
      <label className="vt-wide"><span>Vos envies</span><textarea name="message" rows={3} maxLength={2000} /></label>
      {state?.error && <p role="alert" className="vt-err vt-wide">{state.error}</p>}
      <button className="vt-btn vt-wide" disabled={pending}>{pending ? "Envoi…" : "Envoyer ma demande"}</button>
    </form>
  );
}
