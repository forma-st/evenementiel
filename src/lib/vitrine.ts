import { db } from "./db";

/**
 * Page vitrine publique (/photo) : présentation, séances (tirées des modèles de bons cadeaux),
 * galerie et formulaire de réservation. Tout se règle dans Paramètres › Page vitrine.
 */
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
  families: string[]; // rubriques de séances affichées, dans l'ordre
  steps: string; // « Comment ça se passe », une étape par ligne : Titre | texte
  gallery: GalleryItem[];
  galleryCats: string[];
  showGift: boolean;
  showEvents: boolean; // encart « DJ et événements » vers le formulaire de demande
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
  theme: "clair",
  quotes: "",
  families: ["Animaux", "Studio mobile", "Lifestyle"],
  steps: "On échange | Un appel ou un message pour imaginer la séance : lieu, envies, tenues, nombre de personnes et d'animaux.\nLa séance | Sans poses figées : je vous guide simplement, on joue, on se balade, les enfants et les chiens font leur vie.\nVotre galerie | Sous deux semaines, vos photos retouchées arrivent dans une galerie privée à télécharger et à partager.",
  gallery: [...g("famille", 9), ...g("animaux", 1), ...g("mariage", 10), ...g("evenement", 44), ...[1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((n) => ({ url: `/vitrine/nature-${n}.jpg`, cat: "nature", caption: "" })), ...g("immobilier", 8)],
  galleryCats: ["famille:Familles et enfants", "animaux:Animaux", "mariage:Mariages", "evenement:Événements et scène", "nature:Nature", "immobilier:Immobilier"],
  showGift: true,
  showEvents: true,
};

export async function getVitrine(): Promise<Vitrine> {
  const row = await db.setting.findUnique({ where: { key: "vitrine" } });
  try { return { ...DEFAULT_VITRINE, ...(row ? (JSON.parse(row.value) as Partial<Vitrine>) : {}) }; } catch { return DEFAULT_VITRINE; }
}

/** Miniature optimisée (photos du site) ; les photos envoyées sur Blob restent telles quelles. */
export const thumb = (url: string, w = 640) => (url.startsWith("/") ? `/_next/image?url=${encodeURIComponent(url)}&w=${w}&q=75` : url);

/** Adresse publique de la page : le domaine du site s'il est relié, sinon /photo sur le CRM. */
export const publicUrl = (v: Vitrine, base: string) => (v.domain ? `https://${v.domain}` : `${base}/photo`);

export const catLabel = (v: Vitrine, cat: string) => v.galleryCats.map((x) => x.split(":")).find(([k]) => k === cat)?.[1] ?? cat;
export const parseQuotes = (s: string) => s.split("\n").map((l) => l.split("|").map((x) => x.trim())).filter(([t]) => t).map(([text, who]) => ({ text, who: who ?? "" }));
export const parseSteps = (s: string) => s.split("\n").map((l) => l.split("|").map((x) => x.trim())).filter(([t]) => t).map(([title, text]) => ({ title, text: text ?? "" }));
