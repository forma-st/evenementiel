import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { baseUrl } from "@/lib/merge";
import { getVitrine, publicUrl, thumb } from "@/lib/vitrine";
import { ResultForm } from "@/components/ResultForm";
import { CopyLink } from "@/components/CopyLink";
import { PhotoUpload } from "./PhotoUpload";
import { saveVitrine } from "./actions";

export const metadata = { title: "Page vitrine" };

export default async function VitrineSettings() {
  const u = await requireStaff();
  if (u.role !== "ADMIN" && u.role !== "MANAGER") redirect("/parametres/compte");
  const [v, tpl] = await Promise.all([getVitrine(), db.giftTemplate.findMany({ where: { active: true }, orderBy: [{ position: "asc" }], select: { family: true, title: true } })]);
  const families = [...new Set(tpl.map((t) => t.family).filter((x): x is string => !!x))];
  const cats = v.galleryCats.map((x) => x.split(":") as [string, string]);
  const F = ({ k, label, ph, wide, type = "text" }: { k: keyof typeof v; label: string; ph?: string; wide?: boolean; type?: string }) => (
    <label className={wide ? "sm:col-span-2" : ""}><span className="label">{label}</span><input name={k} type={type} defaultValue={String(v[k] ?? "")} placeholder={ph} className="input" /></label>
  );
  return (
    <div className="space-y-6">
      <div className="card flex flex-wrap items-center gap-3 p-4">
        <div className="min-w-0 flex-1"><b>Votre page vitrine</b><div className="text-sm text-slate-500">Séances, galerie, bons cadeaux et formulaire de réservation, à partager partout.</div></div>
        <CopyLink url={publicUrl(v, baseUrl())} label="Copier le lien" />
        <a href="/photo" target="_blank" className="btn-primary">Voir la page ↗</a>
      </div>

      <ResultForm action={saveVitrine} submit="Enregistrer la page" className="space-y-6">
        <section className="card grid gap-4 p-5 sm:grid-cols-2">
          <h2 className="font-semibold sm:col-span-2">Présentation</h2>
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="enabled" defaultChecked={v.enabled} /> Page en ligne (décochée, seule l&apos;équipe connectée la voit)</label>
          <F k="name" label="Nom affiché" />
          <F k="tagline" label="Accroche (au-dessus du nom)" />
          <label className="sm:col-span-2"><span className="label">Phrase d&apos;introduction</span><textarea name="intro" rows={2} defaultValue={v.intro} className="input" /></label>
          <label className="sm:col-span-2"><span className="label">À propos (une ligne vide entre les paragraphes)</span><textarea name="about" rows={5} defaultValue={v.about} className="input" /></label>
          <F k="zone" label="Zone d'intervention" wide />
          <label className="sm:col-span-2"><span className="label">Nom de domaine du site (une fois relié dans Vercel)</span><input name="domain" defaultValue={v.domain} placeholder="matthieulandon.fr" className="input" /><span className="mt-1 block text-xs text-slate-500">Laissez vide tant que le domaine n&apos;affiche pas encore cette page : le lien partagé sera alors celui du CRM (…/photo).</span></label>
          <label><span className="label">Style de la page</span><select name="theme" defaultValue={v.theme} className="input"><option value="clair">Éditorial crème (fond crème, titres fins, taupe)</option><option value="noir">Éditorial noir (fond noir, titres fins, champagne)</option><option value="blanc">Blanc et or (fond blanc, doré, galerie en carrés)</option><option value="sombre">Moderne sombre (comme matthieulandon.fr)</option></select><span className="mt-1 flex flex-wrap gap-x-3 text-xs">Aperçu : {[["clair", "crème"], ["noir", "noir"], ["blanc", "blanc et or"], ["sombre", "moderne"]].map(([k, l]) => <a key={k} href={`/photo?style=${k}`} target="_blank" className="text-link-600 underline">{l} ↗</a>)}</span></label>
          <label><span className="label">Couleur d&apos;accent (style moderne sombre)</span><input name="accent" type="color" defaultValue={v.accent} className="input h-10 p-1" /></label>
          <F k="heroPosition" label="Cadrage de la photo d'accueil" ph="center 35%" />
        </section>

        <section className="card grid gap-4 p-5 sm:grid-cols-2">
          <h2 className="font-semibold sm:col-span-2">Contact</h2>
          <F k="email" label="E-mail" type="email" />
          <F k="phone" label="Téléphone" />
          <F k="whatsapp" label="WhatsApp (format international, ex. 33612345678)" />
          <F k="instagram" label="Instagram (lien)" ph="https://instagram.com/…" />
          <F k="facebook" label="Facebook (lien)" ph="https://facebook.com/…" />
        </section>

        <section className="card space-y-3 p-5">
          <h2 className="font-semibold">Séances affichées</h2>
          <p className="text-sm text-slate-500">Les séances viennent de vos modèles de bons cadeaux (prix, durée, ce qui est compris) : modifiez-les dans <Link href="/bons-cadeaux" className="text-link-600 underline">Bons cadeaux › Modèles</Link>. Chaque séance a ses boutons « Réserver » et « Offrir ».</p>
          <div className="flex flex-wrap gap-4 text-sm">{families.map((f) => <label key={f} className="flex items-center gap-2"><input type="checkbox" name="families" value={f} defaultChecked={v.families.includes(f)} /> {f}</label>)}</div>
          <label className="block"><span className="label">Avis clients, affichés dans un bandeau (un par ligne : texte | prénom nom, mois année)</span><textarea name="quotes" rows={3} defaultValue={v.quotes} placeholder="Une séance pleine de rires, les photos sont magnifiques ! | Julie M., mai 2026" className="input text-sm" /><span className="mt-1 block text-xs text-slate-500">Copiez de vrais avis (Google, messages) avec l&apos;accord des clients. Laissé vide, le bandeau n&apos;apparaît pas.</span></label>
          <label className="block"><span className="label">« Comment ça se passe » (une étape par ligne : Titre | texte)</span><textarea name="steps" rows={4} defaultValue={v.steps} className="input font-mono text-xs" /></label>
          <div className="flex flex-wrap gap-4 text-sm"><label className="flex items-center gap-2"><input type="checkbox" name="showGift" defaultChecked={v.showGift} /> Encart « Offrir une séance »</label><label className="flex items-center gap-2"><input type="checkbox" name="showEvents" defaultChecked={v.showEvents} /> Encart « Mariages et événements » (vers la demande de devis)</label></div>
        </section>

        <section className="card space-y-4 p-5">
          <h2 className="font-semibold">Photos</h2>
          <p className="text-sm text-slate-500">Choisissez la photo d&apos;accueil (◉) et celle de « À propos » (◎). Changez la catégorie, ajoutez une légende, ou cochez ✕ pour retirer une photo.</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
            {v.gallery.map((g) => (
              <div key={g.url} className="space-y-1.5 rounded-xl p-1.5 ring-1 ring-slate-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={thumb(g.url, 256)} alt="" loading="lazy" className="aspect-square w-full rounded-lg object-cover" />
                <input type="hidden" name="g_url" value={g.url} />
                <select name="g_cat" defaultValue={g.cat} aria-label="Catégorie" className="input py-1 text-xs">{cats.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                <input name="g_cap" defaultValue={g.caption} placeholder="Légende" aria-label="Légende" className="input py-1 text-xs" />
                <div className="flex items-center justify-between text-xs">
                  <label title="Photo d'accueil" className="flex items-center gap-1"><input type="radio" name="heroImage" value={g.url} defaultChecked={v.heroImage === g.url} /> accueil</label>
                  <label title="Photo « À propos »" className="flex items-center gap-1"><input type="radio" name="aboutImage" value={g.url} defaultChecked={v.aboutImage === g.url} /> à propos</label>
                  <label title="Retirer" className="flex items-center gap-1 text-rose-600"><input type="checkbox" name="g_del" value={g.url} /> ✕</label>
                </div>
              </div>
            ))}
          </div>
        </section>
      </ResultForm>

      <section className="card space-y-3 p-5">
        <h2 className="font-semibold">Ajouter des photos</h2>
        <PhotoUpload cats={cats} />
        <p className="text-xs text-slate-500">Les photos sont réduites à 1 600 px avant l&apos;envoi. Pensez à enregistrer la page si vous avez modifié d&apos;autres réglages avant d&apos;ajouter des photos.</p>
      </section>
    </div>
  );
}
