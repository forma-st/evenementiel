import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Cormorant_Garamond, Space_Grotesk } from "next/font/google";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { baseUrl } from "@/lib/merge";
import { catLabel, getVitrine, parseQuotes, parseSteps, publicUrl, thumb } from "@/lib/vitrine";
import { Gallery } from "./Gallery";
import { BookForm } from "./BookForm";
import "./photo.css";

const grotesk = Space_Grotesk({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-grotesk", display: "swap" });
const serif = Cormorant_Garamond({ subsets: ["latin"], weight: ["300", "400", "500"], style: ["normal", "italic"], variable: "--font-serif", display: "swap" });
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const v = await getVitrine();
  const img = v.heroImage.startsWith("http") ? v.heroImage : `${baseUrl()}${v.heroImage}`;
  return { title: { absolute: `${v.name} · ${v.tagline}` }, description: v.intro, alternates: v.domain ? { canonical: `https://${v.domain}/` } : undefined, openGraph: { url: publicUrl(v, baseUrl()), title: v.name, description: v.intro, images: [img], type: "website", locale: "fr_FR" }, robots: { index: true, follow: true } };
}

const eur = (n: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
const dur = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ""}` : `${m} min`);
const lines = (s: string | null) => (s ?? "").split("\n").map((x) => x.trim()).filter(Boolean);

/** Page vitrine du photographe, à partager : séances, galerie, bons cadeaux, réservation. */
export default async function PhotoPage({ searchParams }: { searchParams: Promise<{ formule?: string; style?: string }> }) {
  const v = await getVitrine();
  if (!v.enabled && !(await currentUser())) notFound();
  const { formule, style } = await searchParams;
  // aperçu d'un autre style sans l'enregistrer : /photo?style=noir
  const theme = (["clair", "noir", "blanc", "sombre"] as const).find((x) => x === style) ?? v.theme;
  const templates = await db.giftTemplate.findMany({ where: { active: true, family: { in: v.families } }, orderBy: [{ position: "asc" }, { price: "asc" }] });
  const fams = v.families.map((f) => ({ name: f, items: templates.filter((t) => t.family === f) })).filter((f) => f.items.length);
  // ce qui est compris dans toutes les formules : affiché une seule fois
  const all = templates.map((t) => lines(t.includes));
  const common = all.length ? all[0].filter((l) => all.every((x) => x.includes(l))) : [];
  const cats = v.galleryCats.map((x) => x.split(":") as [string, string]);
  const steps = parseSteps(v.steps);
  const quotes = parseQuotes(v.quotes);
  const wa = v.whatsapp ? `https://wa.me/${v.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent("Bonjour Matthieu, je voudrais des infos pour une séance photo.")}` : "";
  const short = (t: { title: string; family: string | null }) => t.title.replace(/^Séance photo animaux · |^Studio mobile · |^Lifestyle · /, "");
  return (
    <div className={`vt ${theme === "sombre" ? "" : `vt-light vt-${theme}`} ${grotesk.variable} ${serif.variable}`} style={theme === "sombre" ? { ["--vt-accent" as string]: v.accent } : undefined}>
      <nav className="vt-nav" aria-label="Navigation">
        <div className="vt-wrap">
          <a href="#top" className="vt-brand">{v.name}</a>
          <div className="vt-links"><a href="#seances">Séances</a><a href="#galerie">Galerie</a>{v.showGift && <a href="#offrir">Offrir</a>}<a href="#apropos">À propos</a><a href="#reserver">Contact</a></div>
          <a href="#reserver" className="vt-btn">Réserver</a>
        </div>
      </nav>

      <header id="top" className="vt-hero">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={thumb(v.heroImage, 1920)} alt="" style={{ objectPosition: v.heroPosition }} fetchPriority="high" />
        <div className="vt-wrap">
          <div className="vt-kicker">{v.tagline}</div>
          <h1>{v.name}</h1>
          <p>{v.intro}</p>
          <div className="vt-cta"><a href="#seances" className="vt-btn">Voir les séances</a>{v.showGift && <a href="/cadeau" className="vt-ghost">Offrir une séance</a>}</div>
        </div>
      </header>

      {fams.length > 0 && (
        <section id="seances" className="vt-sec">
          <div className="vt-wrap">
            <div className="vt-head"><div><div className="vt-kicker">Séances photo</div><h2>Choisissez votre séance</h2></div><p>Prix tout compris, sans supplément caché. On adapte ensemble le lieu, l&apos;heure et l&apos;ambiance.</p></div>
            {common.length > 0 && <div className="vt-always">{common.map((c) => <span key={c}>{c}</span>)}</div>}
            {fams.map((f) => (
              <div key={f.name} className="vt-fam">
                <h3><span className="vt-emo" aria-hidden>{f.items[0].emoji}</span> {f.name} <small>{f.name === "Animaux" ? "vos compagnons, seuls ou avec vous" : f.name === "Studio mobile" ? "fond et lumière de studio, chez vous ou en salle" : f.name === "Lifestyle" ? "à la maison ou en extérieur, en lumière naturelle" : ""}</small></h3>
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

      {quotes.length > 0 && (
        <section className="vt-quotes" aria-label="Avis clients">
          <div className="vt-wrap">
            <div className="vt-qmark" aria-hidden>“</div>
            <div className={`vt-qlist n${Math.min(quotes.length, 3)}`}>
              {quotes.slice(0, 3).map((q) => <figure key={q.text}><blockquote>{q.text}</blockquote>{q.who && <figcaption>{q.who}</figcaption>}</figure>)}
            </div>
          </div>
        </section>
      )}

      {steps.length > 0 && (
        <section className="vt-sec alt">
          <div className="vt-wrap">
            <div className="vt-head"><div><div className="vt-kicker">Simple et sans stress</div><h2>Comment ça se passe</h2></div></div>
            <div className="vt-steps">{steps.map((s, i) => <div key={s.title} className="vt-step"><i>0{i + 1}</i><b>{s.title}</b><span>{s.text}</span></div>)}</div>
          </div>
        </section>
      )}

      {v.gallery.length > 0 && (
        <section id="galerie" className="vt-sec">
          <div className="vt-wrap">
            <div className="vt-head"><div><div className="vt-kicker">Portfolio</div><h2>Galerie</h2></div><p>{cats.filter(([k]) => v.gallery.some((g) => g.cat === k)).map(([k]) => catLabel(v, k).toLowerCase()).join(", ")}.</p></div>
            <Gallery items={v.gallery} cats={cats} />
          </div>
        </section>
      )}

      {(v.showGift || v.showEvents) && (
        <section id="offrir" className="vt-sec alt">
          <div className="vt-wrap vt-duo">
            {v.showGift && (
              <div className="vt-banner">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={thumb(v.gallery.find((g) => g.cat === "animaux")?.url ?? v.heroImage, 1080)} alt="" loading="lazy" />
                <div><div className="vt-kicker">Bon cadeau</div><h2>Offrez un souvenir qui dure</h2><p>Un bon valable un an, une jolie carte à imprimer, et la personne gâtée choisit sa date.</p><Link href="/cadeau" className="vt-btn">Offrir une séance</Link></div>
              </div>
            )}
            {v.showEvents && (
              <div className="vt-banner">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={thumb(v.gallery.find((g) => g.cat === "evenement")?.url ?? v.heroImage, 1080)} alt="" loading="lazy" />
                <div><div className="vt-kicker">Mariages et événements</div><h2>DJ, son, lumière et photo</h2><p>Mariages, anniversaires, soirées d&apos;entreprise : demandez un devis.</p><Link href="/demande" className="vt-ghost">Demander un devis</Link></div>
              </div>
            )}
          </div>
        </section>
      )}

      {v.about && (
        <section id="apropos" className="vt-sec">
          <div className="vt-wrap vt-about">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {v.aboutImage && <img src={thumb(v.aboutImage, 1080)} alt="" loading="lazy" />}
            <div><div className="vt-kicker">À propos</div><h2 className="vt-display" style={{ fontSize: "clamp(32px,4.6vw,52px)", margin: "10px 0 18px", lineHeight: 1 }}>Bonjour, moi c&apos;est {v.name.split(" ")[0]}</h2>{v.about.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}{v.zone && <p className="vt-meta">📍 {v.zone}</p>}</div>
          </div>
        </section>
      )}

      <section id="reserver" className="vt-sec alt">
        <div className="vt-wrap">
          <div className="vt-head"><div><div className="vt-kicker">Contact</div><h2>Parlons de votre séance</h2></div><p>Réponse sous 24 h en général. Aucun engagement : on cale d&apos;abord la date et le lieu ensemble.</p></div>
          <div className="vt-contact">
            <BookForm initial={formule} formulas={templates.map((t) => ({ key: t.slug ?? t.id, label: `${t.family ? `${t.family} · ` : ""}${short(t)} · ${eur(t.price)}` }))} />
            <div className="vt-direct">
              {wa && <a href={wa} target="_blank" rel="noreferrer"><span className="ic" aria-hidden>💬</span><div><b>WhatsApp</b><span>Le plus rapide</span></div></a>}
              {v.phone && <a href={`tel:${v.phone.replace(/\s/g, "")}`}><span className="ic" aria-hidden>📞</span><div><b>{v.phone}</b><span>Appel ou SMS</span></div></a>}
              {v.email && <a href={`mailto:${v.email}`}><span className="ic" aria-hidden>✉️</span><div><b>{v.email}</b><span>Par e-mail</span></div></a>}
              {v.instagram && <a href={v.instagram} target="_blank" rel="noreferrer"><span className="ic" aria-hidden>📷</span><div><b>Instagram</b><span>Les dernières séances</span></div></a>}
              {v.facebook && <a href={v.facebook} target="_blank" rel="noreferrer"><span className="ic" aria-hidden>👍</span><div><b>Facebook</b><span>Actualités</span></div></a>}
              <a href="/bon"><span className="ic" aria-hidden>🎁</span><div><b>Vous avez un bon cadeau ?</b><span>Réservez avec votre code</span></div></a>
            </div>
          </div>
        </div>
      </section>

      <footer className="vt-foot"><div className="vt-wrap"><span>© {new Date().getFullYear()} {v.name}{v.zone ? ` · ${v.zone}` : ""}</span><span><a href="/login">Espace client</a></span></div></footer>
    </div>
  );
}
