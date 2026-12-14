import type { MetadataRoute } from "next";

/** Pages publiques indexables : la vitrine, la boutique de bons cadeaux et la demande de devis ; tout le reste est privé. */
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: ["/$", "/photo", "/dj", "/cadeau", "/demande", "/location", "/vitrine/"], disallow: "/" }] };
}
