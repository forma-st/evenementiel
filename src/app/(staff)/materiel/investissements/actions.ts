"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { notify } from "@/lib/notify";
import { fetchPrice } from "@/lib/priceFetch";
import { SHOPS, shopFromUrl, shopOf } from "@/lib/shops";
import { rateLimit } from "@/lib/security";

const PATH = "/materiel/investissements";
const s = (f: FormData, k: string, n = 300) => { const v = f.get(k); return v == null || String(v).trim() === "" ? null : String(v).trim().slice(0, n); };
const money = (v: string | null) => { const n = Number((v ?? "").replace(/\s/g, "").replace(",", ".")); return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null; };
const manager = (u: { role: string }) => u.role === "ADMIN" || u.role === "MANAGER";

export async function saveInvestItem(id: string | null, _: unknown, f: FormData): Promise<{ error?: string; ok?: boolean }> {
  const u = await requireStaff();
  const name = s(f, "name", 160);
  if (!name) return { error: "Indiquez le matériel (ex. « Enceinte active 15 pouces »)." };
  const data = {
    name, brand: s(f, "brand", 120), category: s(f, "category", 20) ?? "SONO",
    quantity: Math.max(1, Math.min(999, Math.round(Number(s(f, "quantity")) || 1))),
    priority: ["URGENT", "BIENTOT", "PLUS_TARD"].includes(s(f, "priority") ?? "") ? s(f, "priority")! : "BIENTOT",
    reason: s(f, "reason", 1000),
  };
  if (id) await db.investItem.update({ where: { id }, data });
  else {
    const it = await db.investItem.create({ data: { ...data, createdById: u.id } });
    const price = money(s(f, "price")), url = s(f, "url", 500);
    if (price || url) await addOfferInternal(it.id, { url, price, shop: null, used: false });
    if (!manager(u)) {
      const ids = (await db.user.findMany({ where: { role: { in: ["ADMIN", "MANAGER"] }, active: true }, select: { id: true } })).map((x) => x.id);
      await notify(ids, { type: "TASK", title: `🛒 ${u.name} propose un achat : ${name}`, link: PATH }, u.id);
    }
  }
  revalidatePath(PATH);
  return { ok: true };
}

async function addOfferInternal(itemId: string, o: { url: string | null; price: number | null; shop: string | null; used: boolean }) {
  let { price } = o;
  let shop = o.shop;
  if (o.url) {
    if (!/^https:\/\//.test(o.url)) return { error: "Le lien doit commencer par https://" };
    const known = shopFromUrl(o.url);
    shop = shop ?? known?.id ?? "AUTRE";
    if (price == null && known) price = (await fetchPrice(o.url)).price;
  }
  if (price == null) return { error: "Prix introuvable automatiquement : saisissez-le." };
  await db.investOffer.create({ data: { itemId, shop: shop ?? "AUTRE", url: o.url, price, used: o.used || !!shopOf(shop)?.used } });
  return { ok: true };
}

/** Ajoute une offre : lien produit (prix récupéré quand la boutique le permet) et/ou prix saisi. */
export async function addOffer(itemId: string, _: unknown, f: FormData): Promise<{ error?: string; ok?: boolean }> {
  const u = await requireStaff();
  if (!(await rateLimit(`offer:${u.id}`, 60, 36e5)).ok) return { error: "Trop de vérifications de prix : réessayez dans un moment." };
  const shopId = s(f, "shop", 20);
  const r = await addOfferInternal(itemId, { url: s(f, "url", 500), price: money(s(f, "price")), shop: shopId && SHOPS.some((x) => x.id === shopId) ? shopId : null, used: s(f, "used") === "on" });
  revalidatePath(PATH);
  return r;
}

export async function removeOffer(id: string) { await requireStaff(); await db.investOffer.delete({ where: { id } }).catch(() => {}); revalidatePath(PATH); }

/** Actualise les prix des offres avec lien (boutiques qui l'autorisent). */
export async function refreshOffers(itemId: string) {
  const u = await requireStaff();
  if (!(await rateLimit(`offer:${u.id}`, 60, 36e5)).ok) return;
  for (const o of await db.investOffer.findMany({ where: { itemId, url: { not: null } } })) {
    const p = await fetchPrice(o.url!);
    if (p.price) await db.investOffer.update({ where: { id: o.id }, data: { price: p.price, checkedAt: new Date() } });
  }
  revalidatePath(PATH);
}

export async function setInvestStatus(id: string, status: string) {
  const u = await requireStaff();
  if (!["IDEE", "A_COMMANDER", "ABANDON"].includes(status) && !manager(u)) return;
  if (!["IDEE", "A_COMMANDER", "COMMANDE", "RECU", "ABANDON"].includes(status)) return;
  await db.investItem.update({ where: { id }, data: { status } });
  revalidatePath(PATH);
}

export async function deleteInvestItem(id: string) { await requireStaff(); await db.investItem.delete({ where: { id } }).catch(() => {}); revalidatePath(PATH); }

/** Valide la commande : chaque article passe en « Commandé », au prix de l'offre retenue (la moins chère par défaut). */
export async function orderItems(choices: { id: string; offerId: string | null }[]) {
  const u = await requireStaff();
  if (!manager(u)) return { error: "Réservé aux responsables." };
  for (const c of choices.slice(0, 100)) {
    const it = await db.investItem.findUnique({ where: { id: c.id }, include: { offers: true } });
    if (!it || ["COMMANDE", "RECU"].includes(it.status)) continue;
    const o = it.offers.find((x) => x.id === c.offerId) ?? [...it.offers].sort((a, b) => a.price - b.price)[0];
    await db.investItem.update({ where: { id: it.id }, data: { status: "COMMANDE", orderedAt: new Date(), paidPrice: o?.price ?? null, shop: o?.shop ?? null } });
  }
  revalidatePath(PATH);
  return { ok: true };
}

/** Réception : ajoute au parc (ou augmente le stock d'un article existant) et peut enregistrer la dépense en comptabilité. */
export async function receiveItem(id: string, _: unknown, f: FormData): Promise<{ error?: string; ok?: boolean }> {
  const u = await requireStaff();
  if (!manager(u)) return { error: "Réservé aux responsables." };
  const it = await db.investItem.findUnique({ where: { id } });
  if (!it) return { error: "Article introuvable." };
  const price = money(s(f, "price")) ?? it.paidPrice;
  let equipmentId = it.equipmentId;
  if (s(f, "toParc") === "on") {
    const target = s(f, "equipmentId", 40);
    const ex = target ? await db.equipment.findUnique({ where: { id: target } }) : await db.equipment.findFirst({ where: { name: { equals: it.name, mode: "insensitive" }, active: true } });
    if (ex) await db.equipment.update({ where: { id: ex.id }, data: { quantity: { increment: it.quantity }, brand: ex.brand ?? it.brand, replacementValue: ex.replacementValue ?? price } });
    equipmentId = ex?.id ?? (await db.equipment.create({ data: { name: it.name, brand: it.brand, category: ["SONO", "DJ", "LUMIERE", "PHOTO", "STRUCTURE"].includes(it.category) ? it.category : "AUTRE", quantity: it.quantity, replacementValue: price } })).id;
  }
  if (s(f, "expense") === "on" && price) await db.expense.create({ data: { date: new Date(), supplier: shopOf(it.shop)?.name ?? it.shop ?? "Fournisseur", label: `${it.quantity > 1 ? `${it.quantity} × ` : ""}${it.name}${it.brand ? ` (${it.brand})` : ""}`, category: "MATERIEL", amountTTC: Math.round(price * it.quantity * 100) / 100, vat: 0 } });
  await db.investItem.update({ where: { id }, data: { status: "RECU", receivedAt: new Date(), paidPrice: price, equipmentId } });
  revalidatePath(PATH);
  revalidatePath("/materiel");
  return { ok: true };
}
