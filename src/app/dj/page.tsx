import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { baseUrl } from "@/lib/merge";
import { getCompany } from "@/lib/company";
import { getVitrine, publicUrl } from "@/lib/vitrine";
import { About, Banner, Direct, eur, GallerySection, Head, Hero, pickTheme, Quotes, Shell, Steps } from "../photo/parts";
import { DjForm } from "./DjForm";

export const dynamic = "force-dynamic";

async function load() {
  const [v, c] = await Promise.all([getVitrine("dj"), getCompany()]);
  return { v, name: v.name || c.name };
}

export async function generateMetadata(): Promise<Metadata> {
  const { v, name } = await load();
  const img = v.heroImage.startsWith("http") ? v.heroImage : `${baseUrl()}${v.heroImage}`;
  return { title: { absolute: `${name} · ${v.tagline}` }, description: v.intro, alternates: v.domain ? { canonical: `https://${v.domain}/` } : undefined, openGraph: { url: publicUrl(v, baseUrl(), "dj"), title: name, description: v.intro, images: [img], type: "website", locale: "fr_FR" }, robots: { index: true, follow: true } };
}

const UNIT: Record<string, string> = { hour: " / h", day: " / jour", piece: " / pièce", person: " / pers." };
const CAT_LABEL: Record<string, string> = { SONO: "Sonorisation", LUMIERE: "Lumières", PHOTOBOOTH: "Photobooth", VIDEO: "Vidéo", DJ: "Options DJ", OPTION: "Autres options", PACK: "Compléments" };
/** type d'événement deviné d'après le nom du groupe de formules */
const kindOf = (g: string) => (/mariage/i.test(g) ? "MARIAGE" : /entreprise|séminaire|corporate/i.test(g) ? "ENTREPRISE" : /anniversaire/i.test(g) ? "ANNIVERSAIRE" : "SOIREE");

/** Page vitrine DJ, sonorisation et lumières : formules du catalogue, options, galerie, demande de devis. */
export default async function DjPage({ searchParams }: { searchParams: Promise<{ pack?: string; type?: string; style?: string }> }) {
  const { v, name } = await load();
  if (!v.enabled && !(await currentUser())) notFound();
  const { pack, type, style } = await searchParams;
  const theme = pickTheme(v, style);
  const items = await db.catalogItem.findMany({ where: { active: true, category: { in: ["PACK", ...v.families] } }, orderBy: [{ position: "asc" }, { unitPrice: "asc" }] });
  // formules : « Mariage — 50 à 100 invités » → groupe « Mariage », taille « 50 à 100 invités »
  const groups: { name: string; rows: typeof items }[] = [];
  const loose: typeof items = [];
  for (const it of items.filter((i) => i.category === "PACK")) {
    const [g, size] = it.label.split(/\s+—\s+/);
    if (!size) { loose.push(it); continue; }
    const grp = groups.find((x) => x.name === g) ?? (groups.push({ name: g, rows: [] }), groups[groups.length - 1]);
    grp.rows.push(it);
  }
  const options = [...v.families.map((c) => ({ cat: c, rows: items.filter((i) => i.category === c) })), { cat: "PACK", rows: loose }].filter((o) => o.rows.length);
  const links: [string, string][] = [["#formules", "Formules"], ...(options.length ? [["#options", "Options"] as [string, string]] : []), ["#galerie", "Galerie"], ["#apropos", "À propos"], ["#devis", "Contact"]];
  return (
    <Shell v={v} theme={theme} name={name} links={links} cta={["#devis", "Devis gratuit"]}>
      <Hero v={v} name={name}><a href="#formules" className="vt-btn">Voir les formules</a><a href="#devis" className="vt-ghost">Demander un devis</a></Hero>

      {groups.length > 0 && (
        <section id="formules" className="vt-sec">
          <div className="vt-wrap">
            <Head kicker="Formules" title="Une soirée qui vous ressemble" text="Tarifs tout compris selon le nombre d'invités : DJ, sonorisation, lumières, installation et déplacement. Le devis s'ajuste ensuite à votre déroulé." />
            <div className="vt-cards">
              {groups.map((g) => (
                <article key={g.name} className="vt-card vt-pack">
                  <div className="top"><h4>{g.name}</h4><span className="vt-meta">dès</span><span className="vt-price">{eur(Math.min(...g.rows.map((r) => r.unitPrice)))}</span></div>
                  <ul className="vt-rows">
                    {g.rows.map((r) => (
                      <li key={r.id}>
                        <a href={`?pack=${r.id}&type=${kindOf(g.name)}#devis`}><span>{r.label.split(/\s+—\s+/)[1]}</span><b>{eur(r.unitPrice)}</b></a>
                        {r.description && <small>{r.description}</small>}
                      </li>
                    ))}
                  </ul>
                  <div className="acts"><a href={`?type=${kindOf(g.name)}#devis`} className="vt-btn">Demander un devis</a></div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {options.length > 0 && (
        <section id="options" className="vt-sec alt">
          <div className="vt-wrap">
            <Head kicker="À la carte" title="Options et compléments" text="À ajouter à une formule, ou seuls pour une cérémonie, un vin d'honneur ou une location." />
            <div className="vt-cards">
              {options.map((o) => (
                <article key={o.cat} className="vt-card vt-pack">
                  <div className="top"><h4>{CAT_LABEL[o.cat] ?? o.cat}</h4></div>
                  <ul className="vt-rows">
                    {o.rows.map((r) => <li key={r.id}><div><span>{r.label}</span><b>{eur(r.unitPrice)}{UNIT[r.unit] ?? ""}</b></div>{r.description && <small>{r.description}</small>}</li>)}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      <Quotes v={v} />
      <Steps v={v} kicker="Sans stress" />
      <GallerySection v={v} />

      <section className="vt-sec alt">
        <div className="vt-wrap vt-duo">
          <Banner img={v.gallery[1]?.url ?? v.heroImage} kicker="Location" title="Louer la sono seule" text="Enceintes, micros, lumières : répondez à quelques questions et recevez le matériel conseillé avec son estimation.">
            <Link href="/location" className="vt-btn">Louer du matériel</Link>
          </Banner>
          {v.showEvents && (
            <Banner img={v.gallery.find((g) => g.cat === "mariage")?.url ?? v.heroImage} kicker="Photographe" title="Et les photos ?" text="Mariages, familles, animaux : découvrez aussi l'offre photo.">
              <Link href="/photo" className="vt-ghost">Voir l&apos;offre photo</Link>
            </Banner>
          )}
        </div>
      </section>

      <About v={v} title="Derrière les platines" />

      <section id="devis" className="vt-sec alt">
        <div className="vt-wrap">
          <Head kicker="Devis gratuit" title="Parlons de votre soirée" text="Quelques infos suffisent : date, lieu, nombre d'invités. Réponse rapide, sans engagement." />
          <div className="vt-contact">
            <DjForm initial={pack} kind={type} packs={items.filter((i) => i.category === "PACK").map((i) => ({ id: i.id, label: `${i.label} · ${eur(i.unitPrice)}` }))} />
            <Direct v={v} waText="Bonjour, je voudrais un devis pour une soirée (DJ / sonorisation)." />
          </div>
        </div>
      </section>
    </Shell>
  );
}
