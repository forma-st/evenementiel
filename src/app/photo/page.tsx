import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { baseUrl } from "@/lib/merge";
import { getVitrine, publicUrl } from "@/lib/vitrine";
import { BookForm } from "./BookForm";
import { About, Banner, Direct, eur, GallerySection, Head, Hero, pickTheme, Quotes, Shell, Steps } from "./parts";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const v = await getVitrine("photo");
  const img = v.heroImage.startsWith("http") ? v.heroImage : `${baseUrl()}${v.heroImage}`;
  return { title: { absolute: `${v.name} · ${v.tagline}` }, description: v.intro, alternates: v.domain ? { canonical: `https://${v.domain}/` } : undefined, openGraph: { url: publicUrl(v, baseUrl()), title: v.name, description: v.intro, images: [img], type: "website", locale: "fr_FR" }, robots: { index: true, follow: true } };
}

const dur = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ""}` : `${m} min`);
const lines = (s: string | null) => (s ?? "").split("\n").map((x) => x.trim()).filter(Boolean);
const FAMILY_HINT: Record<string, string> = { Animaux: "vos compagnons, seuls ou avec vous", "Studio mobile": "fond et lumière de studio, chez vous ou en salle", Lifestyle: "à la maison ou en extérieur, en lumière naturelle" };

/** Page vitrine du photographe, à partager : séances, galerie, bons cadeaux, réservation. */
export default async function PhotoPage({ searchParams }: { searchParams: Promise<{ formule?: string; style?: string }> }) {
  const v = await getVitrine("photo");
  if (!v.enabled && !(await currentUser())) notFound();
  const { formule, style } = await searchParams;
  const theme = pickTheme(v, style);
  const templates = await db.giftTemplate.findMany({ where: { active: true, family: { in: v.families } }, orderBy: [{ position: "asc" }, { price: "asc" }] });
  const fams = v.families.map((f) => ({ name: f, items: templates.filter((t) => t.family === f) })).filter((f) => f.items.length);
  // ce qui est compris dans toutes les formules : affiché une seule fois
  const all = templates.map((t) => lines(t.includes));
  const common = all.length ? all[0].filter((l) => all.every((x) => x.includes(l))) : [];
  const short = (t: { title: string }) => t.title.replace(/^Séance photo animaux · |^Studio mobile · |^Lifestyle · /, "");
  const links: [string, string][] = [["#seances", "Séances"], ["#galerie", "Galerie"], ...(v.showGift ? [["#offrir", "Offrir"] as [string, string]] : []), ["#apropos", "À propos"], ["#reserver", "Contact"]];
  return (
    <Shell v={v} theme={theme} name={v.name} links={links} cta={["#reserver", "Réserver"]}>
      <Hero v={v} name={v.name}><a href="#seances" className="vt-btn">Voir les séances</a>{v.showGift && <a href="/cadeau" className="vt-ghost">Offrir une séance</a>}</Hero>

      {fams.length > 0 && (
        <section id="seances" className="vt-sec">
          <div className="vt-wrap">
            <Head kicker="Séances photo" title="Choisissez votre séance" text="Prix tout compris, sans supplément caché. On adapte ensemble le lieu, l'heure et l'ambiance." />
            {common.length > 0 && <div className="vt-always">{common.map((c) => <span key={c}>{c}</span>)}</div>}
            {fams.map((f) => (
              <div key={f.name} className="vt-fam">
                <h3><span className="vt-emo" aria-hidden>{f.items[0].emoji}</span> {f.name} <small>{FAMILY_HINT[f.name] ?? ""}</small></h3>
                <div className="vt-cards">
                  {f.items.map((t) => { const extra = lines(t.includes).filter((l) => !common.includes(l)); return (
                    <article key={t.id} className="vt-card">
                      <div className="top"><h4>{short(t)}</h4><span className="vt-price">{eur(t.price)}</span></div>
                      <div className="vt-meta">{dur(t.durationMin)}{t.sessions > 1 ? ` · ${t.sessions} séances` : ""}</div>
                      {t.description && <p>{t.description}</p>}
                      {extra.length > 0 && <ul>{extra.map((l) => <li key={l}>{l}</li>)}</ul>}
                      <div className="acts"><a href={`?formule=${t.slug ?? t.id}#reserver`} className="vt-btn">Réserver</a>{v.showGift && <a href={`/cadeau?m=${t.slug ?? t.id}`} className="vt-ghost">Offrir</a>}</div>
                    </article>); })}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <Quotes v={v} />
      <Steps v={v} kicker="Simple et sans stress" />
      <GallerySection v={v} />

      {(v.showGift || v.showEvents) && (
        <section id="offrir" className="vt-sec alt">
          <div className="vt-wrap vt-duo">
            {v.showGift && (
              <Banner img={v.gallery.find((g) => g.cat === "animaux")?.url ?? v.heroImage} kicker="Bon cadeau" title="Offrez un souvenir qui dure" text="Un bon valable un an, une jolie carte à imprimer, et la personne gâtée choisit sa date.">
                <Link href="/cadeau" className="vt-btn">Offrir une séance</Link>
              </Banner>
            )}
            {v.showEvents && (
              <Banner img={v.gallery.find((g) => g.cat === "evenement")?.url ?? v.heroImage} kicker="Mariages et soirées" title="DJ, son, lumière" text="Mariages, anniversaires, soirées d'entreprise : découvrez les formules DJ et sonorisation.">
                <Link href="/dj" className="vt-ghost">Voir l&apos;offre DJ</Link>
              </Banner>
            )}
          </div>
        </section>
      )}

      <About v={v} title={`Bonjour, moi c'est ${v.name.split(" ")[0]}`} />

      <section id="reserver" className="vt-sec alt">
        <div className="vt-wrap">
          <Head kicker="Contact" title="Parlons de votre séance" text="Réponse sous 24 h en général. Aucun engagement : on cale d'abord la date et le lieu ensemble." />
          <div className="vt-contact">
            <BookForm initial={formule} formulas={templates.map((t) => ({ key: t.slug ?? t.id, label: `${t.family ? `${t.family} · ` : ""}${short(t)} · ${eur(t.price)}` }))} />
            <Direct v={v} waText={`Bonjour ${v.name.split(" ")[0]}, je voudrais des infos pour une séance photo.`} extra={<a href="/bon"><span className="ic" aria-hidden>🎁</span><div><b>Vous avez un bon cadeau ?</b><span>Réservez avec votre code</span></div></a>} />
          </div>
        </div>
      </section>
    </Shell>
  );
}
