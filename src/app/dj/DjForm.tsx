"use client";
import { useActionState } from "react";
import { requestEvent } from "./actions";

const KINDS: [string, string][] = [["MARIAGE", "Mariage"], ["ENTREPRISE", "Soirée d'entreprise"], ["ANNIVERSAIRE", "Anniversaire"], ["SOIREE", "Soirée privée"], ["BAPTEME", "Baptême / communion"], ["GALA", "Gala / remise de prix"], ["CONCERT", "Concert / spectacle"], ["AUTRE", "Autre"]];
const SERVICES: [string, string][] = [["DJ", "DJ"], ["SONO", "Sonorisation"], ["LUMIERE", "Lumières"], ["PHOTOBOOTH", "Photobooth"], ["VIDEO", "Vidéo"], ["PHOTO", "Photographe"]];

/** Demande de devis DJ / sonorisation (crée une demande dans le CRM). */
export function DjForm({ packs, initial, kind }: { packs: { id: string; label: string }[]; initial?: string; kind?: string }) {
  const [state, run, pending] = useActionState(requestEvent, null);
  if (state?.ok) return <p role="status" className="vt-ok">Merci ! Votre demande est bien arrivée : vous recevez un devis clair très vite, en général sous 48 h.</p>;
  return (
    <form action={run} className="vt-form">
      <input name="website" tabIndex={-1} autoComplete="off" className="vt-hp" aria-hidden />
      <label><span>Type d&apos;événement</span><select name="eventType" defaultValue={kind ?? "MARIAGE"}>{KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      <label><span>Date</span><input name="date" type="date" /></label>
      <label className="vt-wide"><span>Formule</span><select name="pack" defaultValue={initial ?? ""}><option value="">Je ne sais pas encore, conseillez-moi</option>{packs.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
      <label><span>Nom *</span><input name="name" required maxLength={120} autoComplete="name" /></label>
      <label><span>E-mail *</span><input name="email" type="email" required maxLength={160} autoComplete="email" /></label>
      <label><span>Téléphone</span><input name="phone" type="tel" maxLength={30} autoComplete="tel" /></label>
      <label><span>Nombre d&apos;invités</span><input name="guests" type="number" min={1} max={5000} inputMode="numeric" /></label>
      <label><span>Salle / lieu</span><input name="venue" maxLength={120} /></label>
      <label><span>Ville</span><input name="city" maxLength={80} autoComplete="address-level2" /></label>
      <fieldset className="vt-wide vt-checks"><legend>Ce qu&apos;il vous faut</legend>{SERVICES.map(([k, l]) => <label key={k}><input type="checkbox" name="services" value={k} defaultChecked={k === "DJ" || k === "SONO"} /> {l}</label>)}</fieldset>
      <label className="vt-wide"><span>Vos envies, le déroulé, le style de musique</span><textarea name="message" rows={3} maxLength={2000} /></label>
      {state?.error && <p role="alert" className="vt-err vt-wide">{state.error}</p>}
      <button className="vt-btn vt-wide" disabled={pending}>{pending ? "Envoi…" : "Recevoir mon devis"}</button>
    </form>
  );
}
