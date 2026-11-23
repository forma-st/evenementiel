import { shopFromUrl } from "./shops";

/**
 * Prix d'une page produit (balises Open Graph, JSON-LD « offers », microdonnées), au mieux.
 * Limité aux boutiques connues (pas de requête vers n'importe quel site) ; certaines bloquent les robots.
 */
export async function fetchPrice(url: string): Promise<{ price: number | null; title: string | null; shop: string | null }> {
  const shop = shopFromUrl(url);
  if (!shop || !/^https:\/\//.test(url)) return { price: null, title: null, shop: null };
  try {
    const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(8000), headers: { "User-Agent": "Mozilla/5.0 (compatible; price-check)", "Accept-Language": "fr-FR,fr" } });
    if (!res.ok || !shopFromUrl(res.url)) return { price: null, title: null, shop: shop.id };
    const html = (await res.text()).slice(0, 2_000_000);
    const num = (s: string | undefined) => { if (!s) return null; const n = Number(s.replace(/\s| /g, "").replace(/(\d)[.,](\d{3})(?!\d)/g, "$1$2").replace(",", ".")); return Number.isFinite(n) && n > 0 && n < 100000 ? n : null; };
    let price = num(html.match(/property=["'](?:product:price:amount|og:price:amount)["'][^>]*content=["']([^"']+)/i)?.[1])
      ?? num(html.match(/content=["']([^"']+)["'][^>]*property=["'](?:product:price:amount|og:price:amount)["']/i)?.[1])
      ?? num(html.match(/itemprop=["']price["'][^>]*content=["']([^"']+)/i)?.[1]);
    if (price == null) for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
      const p = m[1].match(/"price"\s*:\s*"?([\d.,]+)"?/); if (p) { price = num(p[1]); if (price != null) break; }
    }
    const title = html.match(/property=["']og:title["'][^>]*content=["']([^"']+)/i)?.[1] ?? html.match(/<title>([^<]+)<\/title>/i)?.[1] ?? null;
    return { price, title: title ? title.trim().slice(0, 200) : null, shop: shop.id };
  } catch { return { price: null, title: null, shop: shop.id }; }
}
