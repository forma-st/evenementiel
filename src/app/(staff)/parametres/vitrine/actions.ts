"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { getVitrine, vitrineKey, vitrinePath, type GalleryItem, type Vitrine, type VitrineKind } from "@/lib/vitrine";
import { blobToken, isBlobConfigured, saveLocal } from "@/lib/storage";

export type Res = { ok?: string; error?: string } | null;
const s = (f: FormData, k: string, max = 3000) => String(f.get(k) ?? "").trim().slice(0, max);

async function requireManager() {
  const u = await requireStaff();
  if (u.role !== "ADMIN" && u.role !== "MANAGER") throw new Error("Réservé aux gérants.");
  return u;
}
const kindOf = (x: unknown): VitrineKind => (x === "dj" ? "dj" : "photo");
async function store(kind: VitrineKind, v: Vitrine) {
  const key = vitrineKey(kind);
  await db.setting.upsert({ where: { key }, update: { value: JSON.stringify(v) }, create: { key, value: JSON.stringify(v) } });
  revalidatePath(vitrinePath(kind));
  revalidatePath("/parametres/vitrine");
}
const urlOk = (u: string) => /^\/vitrine\/[\w.-]+$|^\/api\/fichiers\/|^https:\/\//.test(u);

export async function saveVitrine(_: Res, f: FormData): Promise<Res> {
  try { await requireManager(); } catch (e) { return { error: (e as Error).message }; }
  const kind = kindOf(f.get("kind"));
  const cur = await getVitrine(kind);
  // galerie : ordre, catégorie, légende, suppression
  const urls = f.getAll("g_url").map(String), cats = f.getAll("g_cat").map(String), caps = f.getAll("g_cap").map(String), del = new Set(f.getAll("g_del").map(String));
  const gallery: GalleryItem[] = urls.map((url, i) => ({ url, cat: cats[i] || "famille", caption: (caps[i] || "").slice(0, 120) })).filter((g) => urlOk(g.url) && !del.has(g.url));
  const hero = s(f, "heroImage", 500);
  const v: Vitrine = {
    ...cur,
    enabled: f.get("enabled") === "on",
    name: s(f, "name", 80),
    tagline: s(f, "tagline", 160), intro: s(f, "intro", 400), about: s(f, "about", 3000), zone: s(f, "zone", 160),
    domain: s(f, "domain", 100).toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/[^a-z0-9.-]/g, ""),
    heroImage: urlOk(hero) ? hero : cur.heroImage, heroPosition: s(f, "heroPosition", 40) || "center 35%",
    aboutImage: urlOk(s(f, "aboutImage", 500)) ? s(f, "aboutImage", 500) : "",
    email: s(f, "email", 160), phone: s(f, "phone", 30), whatsapp: s(f, "whatsapp", 20).replace(/\D/g, ""),
    instagram: /^https:\/\//.test(s(f, "instagram", 300)) ? s(f, "instagram", 300) : "",
    facebook: /^https:\/\//.test(s(f, "facebook", 300)) ? s(f, "facebook", 300) : "",
    accent: /^#[0-9a-f]{6}$/i.test(s(f, "accent")) ? s(f, "accent") : cur.accent,
    families: f.getAll("families").map(String).filter(Boolean),
    steps: s(f, "steps", 2000),
    theme: (["clair", "noir", "blanc", "sombre"] as const).find((x) => x === s(f, "theme")) ?? "noir",
    quotes: s(f, "quotes", 4000),
    showGift: f.get("showGift") === "on", showEvents: f.get("showEvents") === "on",
    gallery,
  };
  await store(kind, v);
  return { ok: "Page enregistrée." };
}

/** Ajout de photos (déjà réduites dans le navigateur à 1 600 px). */
export async function addPhotos(kindIn: string, cat: string, f: FormData): Promise<Res> {
  const kind = kindOf(kindIn);
  try { await requireManager(); } catch (e) { return { error: (e as Error).message }; }
  const files = f.getAll("photos").filter((x): x is File => x instanceof File && x.size > 0).slice(0, 20);
  if (!files.length) return { error: "Choisissez au moins une photo." };
  const v = await getVitrine(kind);
  for (const file of files) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 4_000_000) continue;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const url = isBlobConfigured()
      ? (await (await import("@vercel/blob")).put(`vitrine/${file.name}`, Buffer.from(bytes), { access: "public", addRandomSuffix: true, token: blobToken(), contentType: file.type })).url
      : await saveLocal("vitrine", file.name, bytes);
    v.gallery.push({ url, cat: cat || "famille", caption: "" });
  }
  await store(kind, v);
  return { ok: `${files.length} photo(s) ajoutée(s).` };
}
