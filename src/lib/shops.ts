/** Boutiques de matériel son, lumière et DJ (neuf et occasion), avec un lien de recherche pour chacune. */
export type Shop = { id: string; name: string; domain: string; search: (q: string) => string; used?: boolean };
const site = (domain: string) => (q: string) => `https://www.google.com/search?q=${encodeURIComponent(`site:${domain} ${q}`)}`;

export const SHOPS: Shop[] = [
  { id: "THOMANN", name: "Thomann", domain: "thomann.de", search: (q) => `https://www.thomann.de/fr/search_dir.html?sw=${encodeURIComponent(q)}` },
  { id: "SONOVENTE", name: "Sonovente", domain: "sonovente.com", search: site("sonovente.com") },
  { id: "BAX", name: "Bax Music", domain: "bax-shop.fr", search: site("bax-shop.fr") },
  { id: "WOODBRASS", name: "Woodbrass", domain: "woodbrass.com", search: site("woodbrass.com") },
  { id: "MUSICSTORE", name: "Music Store", domain: "musicstore.com", search: site("musicstore.com") },
  { id: "GEAR4MUSIC", name: "Gear4music", domain: "gear4music.fr", search: site("gear4music.fr") },
  { id: "STARSMUSIC", name: "Star's Music", domain: "starsmusic.fr", search: site("starsmusic.fr") },
  { id: "AMAZON", name: "Amazon", domain: "amazon.fr", search: (q) => `https://www.amazon.fr/s?k=${encodeURIComponent(q)}` },
  { id: "AUDIOFANZINE", name: "Audiofanzine (occasion)", domain: "audiofanzine.com", search: site("audiofanzine.com/petites-annonces"), used: true },
  { id: "LEBONCOIN", name: "Leboncoin (occasion)", domain: "leboncoin.fr", search: (q) => `https://www.leboncoin.fr/recherche?text=${encodeURIComponent(q)}`, used: true },
];
export const shopOf = (id: string | null | undefined) => SHOPS.find((s) => s.id === id);
/** Boutique reconnue à partir d'un lien produit. */
export function shopFromUrl(url: string) {
  try { const h = new URL(url).hostname.replace(/^www\./, ""); return SHOPS.find((s) => h === s.domain || h.endsWith(`.${s.domain}`)) ?? null; } catch { return null; }
}
