"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { primaryEntity } from "@/lib/entities";

export type BillingState = { error?: string; ok?: string } | null;
const KEYS = ["name", "tagline", "legal", "address", "siret", "vat", "phone", "email", "web", "iban", "bic", "quoteFooter"] as const;

/** Fiche de facturation de l'associé (son entreprise individuelle) : en-tête des devis et factures, numérotation, logo. */
export async function saveMyBilling(_: BillingState, f: FormData): Promise<BillingState> {
  const u = await requireStaff();
  const prim = await primaryEntity();
  if (prim.ownerId === u.id) return { error: "Vos informations sont celles de l'entreprise principale : modifiez-les dans Paramètres › Entreprise." };
  const v: Record<string, unknown> = Object.fromEntries(KEYS.map((k) => [k, String(f.get(k) ?? "").trim().slice(0, k === "address" || k === "quoteFooter" ? 600 : 200)]));
  if (!v.name) return { error: "Indiquez le nom sous lequel vous facturez (nom commercial ou prénom nom)." };
  v.vatExempt = f.get("vatExempt") === "on";
  const code = String(f.get("code") ?? "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
  if (code.length < 2) return { error: "Choisissez un préfixe de numérotation de 2 à 5 lettres (ex. vos initiales)." };
  const taken = await db.billingEntity.findFirst({ where: { code, NOT: { ownerId: u.id } } });
  if (taken) return { error: `Le préfixe « ${code} » est déjà utilisé par un associé.` };
  const ex = await db.billingEntity.findUnique({ where: { ownerId: u.id } });
  const profile = { ...(ex ? (() => { try { return JSON.parse(ex.profile); } catch { return {}; } })() : {}), ...v };
  let logo: string | null | undefined = undefined;
  const file = f.get("logo");
  if (file instanceof File && file.size) {
    if (file.size > 600_000 || !/^image\/(png|jpeg)$/.test(file.type)) return { error: "Logo : PNG ou JPEG de moins de 600 Ko." };
    logo = `data:${file.type};base64,${Buffer.from(await file.arrayBuffer()).toString("base64")}`;
  }
  if (f.get("removeLogo") === "on") logo = null;
  // le préfixe est figé dès qu'une facture a été émise (la numérotation doit rester continue)
  const issued = ex ? await db.invoice.count({ where: { entityId: ex.id, number: { not: null } } }) : 0;
  if (ex && issued && ex.code !== code) return { error: `Le préfixe ne peut plus changer : ${issued} facture(s) déjà émise(s) avec « ${ex.code} ».` };
  const data = { code, profile: JSON.stringify(profile), ...(logo !== undefined ? { logo } : {}) };
  if (ex) await db.billingEntity.update({ where: { id: ex.id }, data });
  else await db.billingEntity.create({ data: { ownerId: u.id, ...data } });
  revalidatePath("/", "layout");
  return { ok: ex ? "Fiche de facturation enregistrée." : "Fiche créée : vous pouvez maintenant émettre vos devis et factures et suivre votre comptabilité." };
}
