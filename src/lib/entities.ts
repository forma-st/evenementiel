import { cache } from "react";
import type { Prisma, User } from "@prisma/client";
import { db } from "./db";
import { DEFAULT_COMPANY, getCompany, getLogo, type Company } from "./company";
import { DEFAULT_URSSAF, getUrssaf, type UrssafSettings } from "./urssaf";

/**
 * Entités de facturation : chaque associé indépendant facture sous son propre nom (SIRET, numérotation, IBAN, compta).
 * L'entité principale reprend Paramètres › Entreprise ; les autres ont leur fiche dans Paramètres › Ma facturation.
 * Planning, clients et matériel restent communs ; devis, factures et compta sont privés, sauf prestation « en commun ».
 */
export type Entity = Company & { id: string; code: string; primary: boolean; ownerId: string; logo: string | null };
export type EntityProfile = Partial<Company> & { urssaf?: Partial<UrssafSettings> };

/** Entité principale (créée au besoin, rattachée au premier administrateur). */
export const primaryEntity = cache(async () => {
  const p = await db.billingEntity.findFirst({ where: { primary: true } });
  if (p) return p;
  const admin = await db.user.findFirst({ where: { role: "ADMIN" }, orderBy: { createdAt: "asc" }, select: { id: true } });
  if (!admin) throw new Error("Aucun administrateur");
  const existing = await db.billingEntity.findUnique({ where: { ownerId: admin.id } });
  return existing ? db.billingEntity.update({ where: { id: existing.id }, data: { primary: true } }) : db.billingEntity.create({ data: { ownerId: admin.id, primary: true, code: "" } });
});

const parse = (s: string): EntityProfile => { try { return JSON.parse(s) as EntityProfile; } catch { return {}; } };

/** Coordonnées d'une entité au format « entreprise » (PDF, e-mails, Factur-X). `null` = entité principale. */
export const getEntity = cache(async (id: string | null | undefined): Promise<Entity> => {
  const prim = await primaryEntity();
  const row = id && id !== prim.id ? await db.billingEntity.findUnique({ where: { id } }) : null;
  const app = await getCompany();
  if (!row) return { ...app, id: prim.id, code: prim.code, primary: true, ownerId: prim.ownerId, logo: await getLogo() };
  const pr = parse(row.profile);
  // les réglages de l'appli (messagerie, lien d'avis) restent communs
  return { ...DEFAULT_COMPANY, quoteFooter: app.quoteFooter, ...pr, teamChat: app.teamChat, id: row.id, code: row.code, primary: false, ownerId: row.ownerId, logo: row.logo } as Entity;
});

/** Réglages URSSAF de l'entité (régime, fréquence, versement libératoire…). */
export async function urssafOf(id: string | null | undefined): Promise<UrssafSettings> {
  const prim = await primaryEntity();
  if (!id || id === prim.id) return getUrssaf();
  const row = await db.billingEntity.findUnique({ where: { id } });
  return { ...DEFAULT_URSSAF, ...(row ? parse(row.profile).urssaf : {}) };
}

/** Entités dont l'utilisateur gère la facturation. */
export const myEntityIds = cache(async (userId: string): Promise<string[]> => {
  const prim = await primaryEntity();
  const mine = await db.billingEntity.findMany({ where: { ownerId: userId }, select: { id: true } });
  return [...new Set([...mine.map((m) => m.id), ...(prim.ownerId === userId ? [prim.id] : [])])];
});

/** Entité de facturation par défaut de l'utilisateur (null s'il n'en a pas encore). */
export async function myEntity(userId: string) {
  return (await myEntityIds(userId))[0] ?? null;
}

/** Toutes les entités (pour choisir « facturé par »). */
export async function allEntities() {
  const prim = await primaryEntity();
  const rows = await db.billingEntity.findMany({ orderBy: [{ primary: "desc" }, { createdAt: "asc" }] });
  const users = await db.user.findMany({ where: { id: { in: rows.map((r) => r.ownerId) } }, select: { id: true, name: true } });
  return Promise.all(rows.map(async (r) => ({ id: r.id, ownerId: r.ownerId, owner: users.find((u) => u.id === r.ownerId)?.name ?? "", name: (await getEntity(r.id === prim.id ? null : r.id)).name, primary: r.id === prim.id })));
}

/** Filtre des devis et factures visibles : ceux de ses entités, et ceux des prestations en commun. */
export async function financeWhere(user: Pick<User, "id">): Promise<{ OR: Prisma.QuoteWhereInput[] }> {
  const ids = await myEntityIds(user.id);
  const prim = await primaryEntity();
  return { OR: [{ entityId: { in: ids } }, ...(ids.includes(prim.id) ? [{ entityId: null }] : []), { dossier: { shared: true } }] };
}
export async function invoiceWhere(user: Pick<User, "id">): Promise<Prisma.InvoiceWhereInput> {
  return (await financeWhere(user)) as Prisma.InvoiceWhereInput;
}

/** Filtre des écritures propres (dépenses, déclarations) : uniquement ses entités. */
export async function ownEntityWhere(user: Pick<User, "id">) {
  const ids = await myEntityIds(user.id);
  const prim = await primaryEntity();
  return { OR: [{ entityId: { in: ids } }, ...(ids.includes(prim.id) ? [{ entityId: null }] : [])] };
}

/** L'utilisateur voit-il les finances de la prestation ? */
export async function canSeeFinance(user: Pick<User, "id">, d: { entityId: string | null; shared: boolean }) {
  if (d.shared) return true;
  const ids = await myEntityIds(user.id);
  return d.entityId ? ids.includes(d.entityId) : ids.includes((await primaryEntity()).id);
}

/** Entité à utiliser pour un nouveau document : celle de la prestation, sinon celle de l'utilisateur, sinon la principale. */
export async function entityForNew(userId: string, dossierId?: string | null) {
  if (dossierId) {
    const d = await db.dossier.findUnique({ where: { id: dossierId }, select: { entityId: true } });
    if (d?.entityId) return d.entityId;
  }
  return (await myEntity(userId)) ?? (await primaryEntity()).id;
}

/** Numéro suivant d'un devis (DEV-2026-0001, ou DEV-SL-2026-0001 pour une autre entité). */
export async function nextQuoteNumber(entityId: string | null) {
  const e = await getEntity(entityId);
  const prefix = `DEV-${e.code ? `${e.code}-` : ""}${new Date().getFullYear()}-`;
  const last = await db.quote.findFirst({ where: { number: { startsWith: prefix } }, orderBy: { number: "desc" }, select: { number: true } });
  return `${prefix}${String((last?.number ? Number(last.number.slice(prefix.length)) || 0 : 0) + 1).padStart(4, "0")}`;
}

/** Paiements encaissés par une entité (par sa prestation ou sa facture ; les paiements sans rattachement vont à la principale). */
export async function paymentScope(entityId: string): Promise<Prisma.PaymentWhereInput> {
  const prim = await primaryEntity();
  const isPrim = entityId === prim.id;
  return { OR: [
    { invoice: { entityId } },
    { invoiceId: null, dossier: { entityId } },
    ...(isPrim ? [{ invoice: { entityId: null } }, { invoiceId: null, dossier: { entityId: null } }, { invoiceId: null, dossierId: null }] : []),
  ] };
}

/** Entités sous lesquelles l'utilisateur peut émettre un document (les siennes, et celle d'une prestation en commun). */
export async function allowedEntities(userId: string, dossierId?: string | null) {
  const ids = await myEntityIds(userId);
  if (dossierId) {
    const d = await db.dossier.findUnique({ where: { id: dossierId }, select: { entityId: true, shared: true } });
    if (d?.shared && d.entityId && !ids.includes(d.entityId)) ids.push(d.entityId);
  }
  return ids;
}
/** Entité demandée si elle est permise, sinon l'entité par défaut du document. */
export async function pickEntity(userId: string, wanted: string | null | undefined, dossierId?: string | null) {
  const ok = await allowedEntities(userId, dossierId);
  if (wanted && ok.includes(wanted)) return wanted;
  const def = await entityForNew(userId, dossierId);
  return ok.includes(def) ? def : ok[0] ?? def;
}
/** Le devis ou la facture est-il visible par l'utilisateur ? */
export async function canSeeDoc(userId: string, doc: { entityId: string | null; dossierId: string | null }) {
  const ids = await myEntityIds(userId);
  const prim = await primaryEntity();
  if (doc.entityId ? ids.includes(doc.entityId) : ids.includes(prim.id)) return true;
  if (!doc.dossierId) return false;
  const d = await db.dossier.findUnique({ where: { id: doc.dossierId }, select: { shared: true } });
  return !!d?.shared;
}
/** Choix de « facturé par » sur une prestation : n'importe quel associé si elle est en commun, sinon une de ses entités. */
export async function pickDossierEntity(userId: string, wanted: string | null | undefined, shared: boolean, dossierId?: string | null) {
  if (shared && wanted && (await db.billingEntity.findUnique({ where: { id: wanted }, select: { id: true } }))) return wanted;
  return pickEntity(userId, wanted, dossierId);
}

/** Échéances et encaissements visibles : prestations de ses entités ou en commun, factures de ses entités. */
export async function paymentWhere(user: Pick<User, "id">): Promise<Prisma.PaymentWhereInput> {
  const ids = await myEntityIds(user.id);
  const prim = await primaryEntity();
  const own = ids.includes(prim.id);
  return { OR: [
    { invoice: { entityId: { in: ids } } },
    { dossier: { entityId: { in: ids } } },
    { dossier: { shared: true } },
    ...(own ? [{ dossier: { entityId: null } }, { dossierId: null, invoiceId: null }] : []),
  ] };
}
