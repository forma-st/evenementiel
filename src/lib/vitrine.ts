import { db } from "./db";

/**
 * Page vitrine publique (/photo) : présentation, séances (tirées des modèles de bons cadeaux),
 * galerie et formulaire de réservation. Tout se règle dans Paramètres › Page vitrine.
 */
/** deux pages : « photo » (/photo) et « dj » (/dj, DJ, sono, lumières) */
export type VitrineKind = "photo" | "dj";
export type GalleryItem = { url: string; cat: string; caption?: string };
export type Vitrine = {
  enabled: boolean;
  name: string;
  tagline: string;
  intro: string;
  heroImage: string;
  heroPosition: string; // cadrage de la photo d'accueil (ex. « center 30% »)
  about: string;
  aboutImage: string;
  zone: string;
  /** nom de domaine qui affiche la page (ex. matthieulandon.fr), une fois relié dans Vercel */
  domain: string;
  email: string;
  phone: string;
  whatsapp: string; // numéro au format international, sans + ni espaces : 33612345678
  instagram: string;
  facebook: string;
  accent: string;
  /** style de la page : éditorial crème, éditorial noir, blanc et or, ou moderne sombre (matthieulandon.fr) */
  theme: "clair" | "noir" | "blanc" | "sombre";
  /** avis clients, un par ligne : texte | auteur, date */
  quotes: string;
  families: string[]; // photo : rubriques de séances ; dj : catégories du catalogue proposées à la carte
  steps: string; // « Comment ça se passe », une étape par ligne : Titre | texte
  gallery: GalleryItem[];
  galleryCats: string[];
  showGift: boolean;
  showEvents: boolean; // encart vers l'autre activité (page DJ depuis la page photo, et inversement)
};

const g = (cat: string, n: number, caption = "") => Array.from({ length: n }, (_, i) => ({ url: `/vitrine/${cat}-${i + 1}.jpg`, cat, caption }));

export const DEFAULT_VITRINE: Vitrine = {
  enabled: true,
  name: "Matthieu Landon",
  tagline: "Photographe · familles, animaux, mariages et événements",
  intro: "Des images vraies et lumineuses, chez vous, en extérieur ou dans mon studio mobile. Yvelines et Eure-et-Loir.",
  heroImage: "/vitrine/famille-1.jpg",
  heroPosition: "center 35%",
  about: "Photographe et DJ, je photographie les gens tels qu'ils sont : les éclats de rire des enfants, la complicité d'un chien et de son maître, l'émotion d'un mariage, l'énergie d'une scène. Je prends le temps d'échanger avant chaque séance pour qu'elle vous ressemble, puis je vous livre une galerie privée de photos retouchées avec soin.",
  aboutImage: "/vitrine/evenement-1.jpg",
  domain: "",
  zone: "Yvelines (78) et Eure-et-Loir (28), déplacement compris",
  email: "contact@matthieulandon.com",
  phone: "06 82 32 40 69",
  whatsapp: "33682324069",
  instagram: "",
  facebook: "",
  accent: "#e8b86d",
  theme: "noir",
  quotes: "",
  families: ["Animaux", "Studio mobile", "Lifestyle"],
  steps: "On échange | Un appel ou un message pour imaginer la séance : lieu, envies, tenues, nombre de personnes et d'animaux.\nLa séance | Sans poses figées : je vous guide simplement, on joue, on se balade, les enfants et les chiens font leur vie.\nVotre galerie | Sous deux semaines, vos photos retouchées arrivent dans une galerie privée à télécharger et à partager.",
  gallery: [...g("famille", 9), ...g("animaux", 1), ...g("mariage", 10), ...g("evenement", 44), ...[1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((n) => ({ url: `/vitrine/nature-${n}.jpg`, cat: "nature", caption: "" })), ...g("immobilier", 8)],
  galleryCats: ["famille:Familles et enfants", "animaux:Animaux", "mariage:Mariages", "evenement:Événements et scène", "nature:Nature", "immobilier:Immobilier"],
  showGift: true,
  showEvents: true,
};

const ev = (ns: number[]) => ns.map((n) => ({ url: `/vitrine/evenement-${n}.jpg`, cat: "evenement", caption: "" }));

export const DEFAULT_DJ: Vitrine = {
  ...DEFAULT_VITRINE,
  name: "", // vide : nom de l'entreprise (Paramètres › Entreprise)
  tagline: "DJ · Sonorisation · Lumières",
  intro: "Mariages, soirées d'entreprise, anniversaires : une piste pleine du début à la fin, un son propre et des lumières qui subliment la salle.",
  heroImage: "/vitrine/evenement-1.jpg",
  heroPosition: "center 40%",
  about: "DJ et photographe, j'anime vos soirées comme je photographie : à l'écoute des gens. Je lis la piste, j'adapte la musique à vos invités, et je m'occupe de tout le technique (son, lumières, micros) pour que vous profitiez.\n\nChaque soirée est préparée avec vous : vos incontournables, ce qu'il ne faut surtout pas passer, les moments clés et le déroulé.",
  aboutImage: "/vitrine/evenement-2.jpg",
  families: ["SONO", "LUMIERE", "PHOTOBOOTH", "VIDEO", "DJ"],
  steps: "On échange | Votre date, la salle, le nombre d'invités et vos envies musicales : vous recevez un devis clair sous 48 h.\nOn prépare | Playlist, moments clés (entrée, ouverture de bal, gâteau) et horaires : tout se cale avec vous, en ligne.\nLe jour J | Installation avant l'arrivée des invités, son et lumières réglés pour la salle, et une piste pleine jusqu'au bout.",
  gallery: [...ev([1, 2, 3, 4, 5, 6, 7, 8, 9]), ...ev(Array.from({ length: 35 }, (_, i) => i + 10)), ...g("mariage", 10)],
  galleryCats: ["evenement:Soirées et scène", "mariage:Mariages"],
  showGift: false,
  showEvents: true,
};

export const vitrineKey = (kind: VitrineKind) => (kind === "dj" ? "vitrine.dj" : "vitrine");
export const vitrinePath = (kind: VitrineKind) => (kind === "dj" ? "/dj" : "/photo");

export async function getVitrine(kind: VitrineKind = "photo"): Promise<Vitrine> {
  const def = kind === "dj" ? DEFAULT_DJ : DEFAULT_VITRINE;
  const row = await db.setting.findUnique({ where: { key: vitrineKey(kind) } });
  try { return { ...def, ...(row ? (JSON.parse(row.value) as Partial<Vitrine>) : {}) }; } catch { return def; }
}

/** Miniature optimisée (photos du site) ; les photos envoyées sur Blob restent telles quelles. */
export const thumb = (url: string, w = 640) => (url.startsWith("/") ? `/_next/image?url=${encodeURIComponent(url)}&w=${w}&q=75` : url);

/** Adresse publique de la page : le domaine du site s'il est relié, sinon /photo ou /dj sur le CRM. */
export const publicUrl = (v: Vitrine, base: string, kind: VitrineKind = "photo") => (v.domain ? `https://${v.domain}` : `${base}${vitrinePath(kind)}`);

export const catLabel = (v: Vitrine, cat: string) => v.galleryCats.map((x) => x.split(":")).find(([k]) => k === cat)?.[1] ?? cat;
export const parseQuotes = (s: string) => s.split("\n").map((l) => l.split("|").map((x) => x.trim())).filter(([t]) => t).map(([text, who]) => ({ text, who: who ?? "" }));
export const parseSteps = (s: string) => s.split("\n").map((l) => l.split("|").map((x) => x.trim())).filter(([t]) => t).map(([title, text]) => ({ title, text: text ?? "" }));
