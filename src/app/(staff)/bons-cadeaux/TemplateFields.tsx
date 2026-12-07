import type { GiftTemplate } from "@prisma/client";

export function TemplateFields({ t }: { t?: GiftTemplate | null }) {
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      <label className="sm:col-span-4"><span className="label">Intitulé *</span><input name="title" required defaultValue={t?.title ?? ""} placeholder="Séance photo portrait (1 h)" className="input" /></label>
      <label><span className="label">Prix TTC (€) *</span><input name="price" required inputMode="decimal" defaultValue={t?.price ?? ""} className="input" /></label>
      <label><span className="label">Emoji</span><input name="emoji" defaultValue={t?.emoji ?? "🎁"} maxLength={8} className="input text-center" /></label>
      <label className="sm:col-span-6"><span className="label">Description (affichée sur la boutique)</span><textarea name="description" rows={2} defaultValue={t?.description ?? ""} placeholder="En studio ou en extérieur, 15 photos retouchées en galerie privée." className="input" /></label>
      <label><span className="label">Durée (min)</span><input name="durationMin" type="number" min={15} step={15} defaultValue={t?.durationMin ?? 60} className="input" /></label>
      <label><span className="label">Séances incluses</span><input name="sessions" type="number" min={1} max={20} defaultValue={t?.sessions ?? 1} className="input" /></label>
      <label><span className="label">Validité (mois)</span><input name="validityMonths" type="number" min={1} max={36} defaultValue={t?.validityMonths ?? 12} className="input" /></label>
      <label className="sm:col-span-2"><span className="label">Réservation</span><select name="bookingMode" defaultValue={t?.bookingMode ?? "CRENEAU"} className="input"><option value="CRENEAU">Le bénéficiaire choisit un créneau libre</option><option value="DEMANDE">Il propose ses dates, vous confirmez</option></select></label>
      <label><span className="label">Couleur</span><input name="color" type="color" defaultValue={t?.color ?? "#1d5fd6"} className="input h-10 p-1" /></label>
      <label className="sm:col-span-6"><span className="label">Ce qui est compris (une ligne par élément)</span><textarea name="includes" rows={3} defaultValue={t?.includes ?? ""} placeholder={"Déplacement compris\nGalerie privée en ligne"} className="input" /></label>
      <label className="sm:col-span-3"><span className="label">Adresse courte du lien direct (facultatif)</span><input name="slug" defaultValue={t?.slug ?? ""} placeholder="decouverte-animaux" className="input" /></label>
      <input type="hidden" name="position" value={t?.position ?? 0} />
    </div>
  );
}
