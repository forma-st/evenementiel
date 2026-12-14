import { Cormorant_Garamond, Space_Grotesk } from "next/font/google";
import { catLabel, parseQuotes, parseSteps, thumb, type Vitrine } from "@/lib/vitrine";
import { Gallery } from "./Gallery";
import "./photo.css";

/* Blocs communs aux deux pages vitrine (photo et DJ) : même styles, mêmes réglages. */

const grotesk = Space_Grotesk({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-grotesk", display: "swap" });
const serif = Cormorant_Garamond({ subsets: ["latin"], weight: ["300", "400", "500"], style: ["normal", "italic"], variable: "--font-serif", display: "swap" });

export const THEMES = ["clair", "noir", "blanc", "sombre"] as const;
/** Style affiché : celui des réglages, ou l'aperçu demandé (?style=…) sans rien enregistrer. */
export const pickTheme = (v: Vitrine, style?: string) => THEMES.find((x) => x === style) ?? v.theme;
export const eur = (n: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);

export function Shell({ v, theme, name, links, cta, children }: { v: Vitrine; theme: Vitrine["theme"]; name: string; links: [string, string][]; cta: [string, string]; children: React.ReactNode }) {
  return (
    <div className={`vt ${theme === "sombre" ? "" : `vt-light vt-${theme}`} ${grotesk.variable} ${serif.variable}`} style={theme === "sombre" ? { ["--vt-accent" as string]: v.accent } : undefined}>
      <nav className="vt-nav" aria-label="Navigation">
        <div className="vt-wrap">
          <a href="#top" className="vt-brand">{name}</a>
          <div className="vt-links">{links.map(([h, l]) => <a key={h} href={h}>{l}</a>)}</div>
          <a href={cta[0]} className="vt-btn">{cta[1]}</a>
        </div>
      </nav>
      {children}
      <footer className="vt-foot"><div className="vt-wrap"><span>© {new Date().getFullYear()} {name}{v.zone ? ` · ${v.zone}` : ""}</span><span><a href="/login">Espace client</a></span></div></footer>
    </div>
  );
}

export function Hero({ v, name, children }: { v: Vitrine; name: string; children: React.ReactNode }) {
  return (
    <header id="top" className="vt-hero">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={thumb(v.heroImage, 1920)} alt="" style={{ objectPosition: v.heroPosition }} fetchPriority="high" />
      <div className="vt-wrap">
        <div className="vt-kicker">{v.tagline}</div>
        <h1>{name}</h1>
        <p>{v.intro}</p>
        <div className="vt-cta">{children}</div>
      </div>
    </header>
  );
}

export const Head = ({ kicker, title, text }: { kicker: string; title: string; text?: string }) => (
  <div className="vt-head"><div><div className="vt-kicker">{kicker}</div><h2>{title}</h2></div>{text && <p>{text}</p>}</div>
);

export function Quotes({ v }: { v: Vitrine }) {
  const quotes = parseQuotes(v.quotes);
  if (!quotes.length) return null;
  return (
    <section className="vt-quotes" aria-label="Avis clients">
      <div className="vt-wrap">
        <div className="vt-qmark" aria-hidden>“</div>
        <div className={`vt-qlist n${Math.min(quotes.length, 3)}`}>
          {quotes.slice(0, 3).map((q) => <figure key={q.text}><blockquote>{q.text}</blockquote>{q.who && <figcaption>{q.who}</figcaption>}</figure>)}
        </div>
      </div>
    </section>
  );
}

export function Steps({ v, kicker }: { v: Vitrine; kicker: string }) {
  const steps = parseSteps(v.steps);
  if (!steps.length) return null;
  return (
    <section className="vt-sec alt">
      <div className="vt-wrap">
        <Head kicker={kicker} title="Comment ça se passe" />
        <div className="vt-steps">{steps.map((s, i) => <div key={s.title} className="vt-step"><i>0{i + 1}</i><b>{s.title}</b><span>{s.text}</span></div>)}</div>
      </div>
    </section>
  );
}

export function GallerySection({ v }: { v: Vitrine }) {
  if (!v.gallery.length) return null;
  const cats = v.galleryCats.map((x) => x.split(":") as [string, string]);
  return (
    <section id="galerie" className="vt-sec">
      <div className="vt-wrap">
        <Head kicker="Portfolio" title="Galerie" text={`${cats.filter(([k]) => v.gallery.some((g) => g.cat === k)).map(([k]) => catLabel(v, k).toLowerCase()).join(", ")}.`} />
        <Gallery items={v.gallery} cats={cats} />
      </div>
    </section>
  );
}

export function Banner({ img, kicker, title, text, children }: { img: string; kicker: string; title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="vt-banner">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={thumb(img, 1080)} alt="" loading="lazy" />
      <div><div className="vt-kicker">{kicker}</div><h2>{title}</h2><p>{text}</p>{children}</div>
    </div>
  );
}

export function About({ v, title }: { v: Vitrine; title: string }) {
  if (!v.about) return null;
  return (
    <section id="apropos" className="vt-sec">
      <div className="vt-wrap vt-about">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {v.aboutImage && <img src={thumb(v.aboutImage, 1080)} alt="" loading="lazy" />}
        <div><div className="vt-kicker">À propos</div><h2 className="vt-display" style={{ fontSize: "clamp(32px,4.6vw,52px)", margin: "10px 0 18px", lineHeight: 1 }}>{title}</h2>{v.about.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}{v.zone && <p className="vt-meta">📍 {v.zone}</p>}</div>
      </div>
    </section>
  );
}

/** Contacts directs, à côté du formulaire. */
export function Direct({ v, waText, extra }: { v: Vitrine; waText: string; extra?: React.ReactNode }) {
  const wa = v.whatsapp ? `https://wa.me/${v.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(waText)}` : "";
  return (
    <div className="vt-direct">
      {wa && <a href={wa} target="_blank" rel="noreferrer"><span className="ic" aria-hidden>💬</span><div><b>WhatsApp</b><span>Le plus rapide</span></div></a>}
      {v.phone && <a href={`tel:${v.phone.replace(/\s/g, "")}`}><span className="ic" aria-hidden>📞</span><div><b>{v.phone}</b><span>Appel ou SMS</span></div></a>}
      {v.email && <a href={`mailto:${v.email}`}><span className="ic" aria-hidden>✉️</span><div><b>{v.email}</b><span>Par e-mail</span></div></a>}
      {v.instagram && <a href={v.instagram} target="_blank" rel="noreferrer"><span className="ic" aria-hidden>📷</span><div><b>Instagram</b><span>Les dernières réalisations</span></div></a>}
      {v.facebook && <a href={v.facebook} target="_blank" rel="noreferrer"><span className="ic" aria-hidden>👍</span><div><b>Facebook</b><span>Actualités</span></div></a>}
      {extra}
    </div>
  );
}
