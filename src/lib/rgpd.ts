import { db } from "./db";
import { deleteStored } from "./storage";
import { deleteStagePhotos } from "./stage/store";

/**
 * Droits des personnes (RGPD) :
 * - export de toutes les données d'un client (droit d'accès / portabilité) ;
 * - anonymisation quand des factures doivent être conservées (obligation comptable de 10 ans).
 * L'historique est conservé (on sait qu'une action a eu lieu) mais son contenu personnel est effacé.
 */

const parse = (v: string | null) => {
  if (!v) return null;
  try { return JSON.parse(v); } catch { return v; }
};

/** Toutes les données personnelles connues d'un client, en un seul objet lisible. */
export async function exportClientData(id: string) {
  const c = await db.client.findUnique({
    where: { id },
    include: {
      contacts: true,
      tagList: { select: { name: true } },
      users: { select: { email: true, name: true, createdAt: true } },
      dossiers: { include: { activities: { select: { kind: true, body: true, createdAt: true }, orderBy: { createdAt: "asc" } } } },
      quotes: true,
      invoices: { include: { payments: true } },
      assignments: { include: { questionnaire: { select: { title: true } } } },
      signatures: { include: { signers: { select: { name: true, email: true, status: true, signedAt: true, ip: true, userAgent: true } } } },
      galleries: { include: { files: { select: { name: true, mime: true, size: true, createdAt: true } } } },
      events: { select: { title: true, type: true, start: true, end: true, location: true, description: true, report: true } },
    },
  });
  if (!c) return null;
  const emails = await db.emailLog.findMany({ where: { clientId: id }, select: { to: true, subject: true, body: true, status: true, createdAt: true }, orderBy: { createdAt: "asc" } });
  return {
    exporteLe: new Date().toISOString(),
    client: {
      type: c.type, nom: c.name, email: c.email, telephone: c.phone, adresse: c.address, codePostal: c.postalCode, ville: c.city, pays: c.country,
      siren: c.siren, siret: c.siret, tva: c.vatNumber, notes: c.notes, etiquettes: c.tagList.map((t) => t.name), creeLe: c.createdAt,
    },
    contacts: c.contacts.map(({ firstName, lastName, email, phone, jobTitle }) => ({ firstName, lastName, email, phone, jobTitle })),
    accesPortail: c.users,
    prestations: c.dossiers.map((d) => ({
      reference: d.reference, titre: d.title, statut: d.status, type: d.eventType, debut: d.eventStart, fin: d.eventEnd,
      lieu: [d.venueName, d.venueAddress, d.venueCity].filter(Boolean).join(", ") || null, contactLieu: d.venueContact,
      invites: d.guests, description: d.description, journal: d.activities,
    })),
    devis: c.quotes.map((q) => ({ numero: q.number, libelle: q.label, statut: q.status, lignes: parse(q.lines), notes: q.notes, creeLe: q.createdAt })),
    factures: c.invoices.map((i) => ({ numero: i.number, type: i.kind, statut: i.status, totalTTC: i.totalTTC, emiseLe: i.issueDate, acheteur: parse(i.buyer), paiements: i.payments.map((p) => ({ montant: p.amount, date: p.paidAt, moyen: p.method })) })),
    questionnaires: c.assignments.map((a) => ({ titre: a.questionnaire.title, statut: a.status, reponses: parse(a.answers), envoyeLe: a.createdAt })),
    signatures: c.signatures.map((s) => ({ document: s.title, statut: s.status, signataires: s.signers, creeLe: s.createdAt })),
    galeries: c.galleries.map((g) => ({ titre: g.title, statut: g.status, fichiers: g.files })),
    rendezVous: c.events,
    emails,
  };
}

/** Supprime les galeries du client ET leurs fichiers (le stockage n'est pas nettoyé par la base). */
export async function deleteClientGalleries(clientId: string) {
  // photos et relevés de visite : pris chez le client
  await deleteStagePhotos({ dossier: { clientId } });
  const files = await db.galleryFile.findMany({ where: { gallery: { clientId } }, select: { url: true, thumbUrl: true } });
  await deleteStored(files.flatMap((f) => [f.url, f.thumbUrl]));
  await db.gallery.deleteMany({ where: { clientId } });
}

/**
 * Anonymisation : efface ce qui identifie la personne, garde les pièces comptables
 * (factures, devis, signatures) et la trace des actions passées, sans leur contenu personnel.
 */
export async function anonymizeClient(id: string, byUserId: string) {
  await deleteClientGalleries(id);
  const dossiers = await db.dossier.findMany({ where: { clientId: id }, select: { id: true, reference: true } });
  const dIds = dossiers.map((d) => d.id);
  const label = `Client anonymisé ${id.slice(-6).toUpperCase()}`;
  await db.$transaction([
    db.user.deleteMany({ where: { clientId: id, role: "CLIENT" } }),
    db.contact.deleteMany({ where: { clientId: id } }),
    db.questionnaireAssignment.updateMany({ where: { clientId: id }, data: { answers: null } }),
    db.emailLog.updateMany({ where: { OR: [{ clientId: id }, { dossierId: { in: dIds } }] }, data: { to: "anonymisé", subject: "[anonymisé]", body: "[contenu effacé — anonymisation RGPD]" } }),
    db.event.updateMany({ where: { clientId: id }, data: { title: "Rendez-vous", description: null, report: null, location: null } }),
    db.activity.updateMany({ where: { dossierId: { in: dIds }, kind: { in: ["NOTE", "EMAIL", "QUESTIONNAIRE", "GALLERY"] } }, data: { body: "[contenu effacé — anonymisation RGPD]" } }),
    ...dossiers.map((d) => db.dossier.update({
      where: { id: d.id },
      data: { title: `Prestation ${d.reference}`, description: null, venueName: null, venueAddress: null, venueContact: null, checkout: null, checkin: null, cautionNote: null, lostReason: null },
    })),
    ...dossiers.map((d) => db.activity.create({ data: { dossierId: d.id, userId: byUserId, kind: "STATUS", body: "🔒 Client anonymisé (RGPD) : données personnelles effacées, pièces comptables conservées" } })),
    db.client.update({
      where: { id },
      data: {
        name: label, email: null, phone: null, address: null, postalCode: null, city: null, notes: null,
        headcount: null, siren: null, siret: null, vatNumber: null, ownerId: null, tagList: { set: [] },
      },
    }),
  ]);
  return label;
}
