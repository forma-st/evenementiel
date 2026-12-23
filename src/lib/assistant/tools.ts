/**
 * Outils de l'assistant IA : lecture et saisie dans le CRM, avec les droits de l'utilisateur connecté.
 * Règle de sécurité : l'assistant prépare (brouillons, tâches, notes, fiches) mais n'envoie jamais rien
 * à un client et ne supprime rien. Les envois restent un geste humain depuis l'interface.
 */
import { randomBytes } from "crypto";
import { z } from "zod";
import type { User } from "@prisma/client";
import type Anthropic from "@anthropic-ai/sdk";
import { db } from "@/lib/db";
import { clientWhere, dossierWhere, permsFor, taskWhere, type Perms } from "@/lib/permissions";
import { financeWhere, nextQuoteNumber, pickDossierEntity, pickEntity } from "@/lib/entities";
import { nextReference } from "@/lib/reference";
import { prospectCompanies, searchCompanies } from "@/lib/sirene";
import { type QuoteLine, totals } from "@/lib/quotes";
import { EVENT_KINDS, SERVICES, eventKind } from "@/lib/presta";
import { date, dateTime, eur, fromParis, parisParts, quoteStatus, statusOf } from "@/lib/format";
import { startOfDay, addDays, parseDay } from "@/lib/tasks";
import { syncPrestationEvent } from "@/lib/prestaSync";

export type Ctx = { user: User; perms: Perms };
/** Ce que l'interface affiche comme raccourci après une action. */
export type Action = { label: string; href: string };
type Result = { text: string; action?: Action };

const ci = (q: string) => ({ contains: q, mode: "insensitive" as const });
const DAY = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "format AAAA-MM-JJ");
const HM = z.string().regex(/^\d{2}:\d{2}$/, "format HH:MM");
const today = () => parisParts(new Date()).key;

/* ---------- contrôles d'accès ---------- */

async function visibleClient(ctx: Ctx, id: string) {
  const c = await db.client.findFirst({ where: { id, ...clientWhere(ctx.user, ctx.perms) } });
  if (!c) throw new Error(`Client introuvable ou non accessible (id ${id}). Cherchez-le d'abord avec chercher_clients.`);
  return c;
}
async function visibleDossier(ctx: Ctx, id: string) {
  const d = await db.dossier.findFirst({ where: { id, ...dossierWhere(ctx.user, ctx.perms) }, include: { client: true } });
  if (!d) throw new Error(`Prestation introuvable ou non accessible (id ${id}).`);
  return d;
}

/* ---------- définitions ---------- */

const defs = {
  point_du_jour: {
    description:
      "Fait le point de ce qu'il y a à faire : tâches en retard, tâches des 7 prochains jours, prestations des 14 prochains jours, devis envoyés sans réponse (à relancer) et demandes sans devis. À utiliser pour « qu'est-ce que j'ai à faire ? », « le point du jour », « mes relances ».",
    schema: z.object({}),
  },
  lister_taches: {
    description: "Liste des tâches visibles. filtre : « mes » (assignées à l'utilisateur), « retard », « semaine » (échéance dans les 7 jours), « toutes ». recherche : texte facultatif dans le titre.",
    schema: z.object({
      filtre: z.enum(["mes", "retard", "semaine", "toutes"]).default("mes"),
      recherche: z.string().max(80).optional(),
    }),
  },
  creer_tache: {
    description:
      "Crée une tâche (rappel, appel, relance, rendez-vous…). Assignée à l'utilisateur. Rattachez-la à un client ou une prestation quand c'est pertinent (identifiants obtenus via les outils de recherche).",
    schema: z.object({
      titre: z.string().min(2).max(160),
      description: z.string().max(2000).optional(),
      type: z.enum(["TACHE", "APPEL", "EMAIL", "RDV", "RELANCE"]).default("TACHE"),
      priorite: z.enum(["BASSE", "NORMALE", "HAUTE", "URGENTE"]).default("NORMALE"),
      echeance: DAY.optional().describe("AAAA-MM-JJ"),
      clientId: z.string().optional(),
      dossierId: z.string().optional(),
    }),
  },
  modifier_tache: {
    description: "Met à jour une tâche existante : la marquer faite (statut FAIT), la reporter (nouvelle échéance) ou changer sa priorité.",
    schema: z.object({
      id: z.string(),
      statut: z.enum(["A_FAIRE", "EN_COURS", "BLOQUE", "FAIT"]).optional(),
      echeance: DAY.optional(),
      priorite: z.enum(["BASSE", "NORMALE", "HAUTE", "URGENTE"]).optional(),
    }),
  },
  chercher_clients: {
    description: "Cherche des clients ou prospects déjà enregistrés dans le CRM (nom, e-mail, ville, contact). Toujours vérifier ici avant de créer un client, pour éviter les doublons.",
    schema: z.object({ recherche: z.string().min(2).max(80) }),
  },
  rechercher_entreprise: {
    description: "Cherche une entreprise française dans la base officielle INSEE (SIRENE) par nom ou SIREN/SIRET : adresse du siège, SIREN, activité, effectif, dirigeant. Sert à compléter une fiche client.",
    schema: z.object({ recherche: z.string().min(2).max(120) }),
  },
  prospecter: {
    description:
      "Trouve des entreprises actives à prospecter dans la base INSEE, par activité (code NAF avec point, ex. 82.30Z organisation de salons et événements, 56.10A restauration traditionnelle, 55.10Z hôtels, 68.20B location de salles, 77.11A location de véhicules, 93.29Z loisirs, 70.21Z relations publiques), département (ex. 91), code postal, taille minimale (tranche INSEE : 03 = 6 à 9 salariés, 11 = 10 à 19, 12 = 20 à 49, 21 = 50 à 99, 22 = 100 à 199) et/ou mots-clés.",
    schema: z.object({
      recherche: z.string().max(120).optional(),
      naf: z.string().regex(/^\d{2}\.\d{2}[A-Z]$/i).optional(),
      departement: z.string().regex(/^(\d{2,3}|2A|2B)$/i).optional(),
      code_postal: z.string().regex(/^\d{5}$/).optional(),
      effectif_min: z.enum(["01", "02", "03", "11", "12", "21", "22", "31", "32", "41", "42", "51"]).optional(),
    }),
  },
  creer_client: {
    description:
      "Crée une fiche client ou prospect. Si un SIREN est fourni, l'adresse, l'activité et le n° de TVA sont complétés depuis la base INSEE. prospect=true ajoute l'étiquette « Prospect ». Refuse les doublons (même SIREN ou même nom).",
    schema: z.object({
      nom: z.string().min(2).max(160),
      type: z.enum(["COMPANY", "INDIVIDUAL"]).default("COMPANY"),
      siren: z.string().regex(/^\d{9}$/).optional(),
      email: z.string().email().optional(),
      telephone: z.string().max(30).optional(),
      adresse: z.string().max(200).optional(),
      code_postal: z.string().max(10).optional(),
      ville: z.string().max(80).optional(),
      notes: z.string().max(2000).optional(),
      prospect: z.boolean().default(false),
    }),
  },
  lister_catalogue: {
    description: "Tarifs du catalogue (prix HT, TVA, unité, identifiant). À consulter avant de rédiger un devis, pour reprendre les vrais tarifs.",
    schema: z.object({ categorie: z.enum(["DJ", "SONO", "LUMIERE", "PHOTO", "VIDEO", "PHOTOBOOTH", "DEPLACEMENT", "OPTION", "PACK"]).optional() }),
  },
  chercher_prestations: {
    description: "Cherche des prestations (événements, locations) par texte (titre, référence, lieu, client) et/ou période (du, au en AAAA-MM-JJ).",
    schema: z.object({ recherche: z.string().max(80).optional(), du: DAY.optional(), au: DAY.optional() }),
  },
  creer_prestation: {
    description:
      `Crée une prestation (au statut « Demande ») pour un client existant. type_evenement parmi : ${EVENT_KINDS.filter((k) => k.id !== "PRET").map((k) => `${k.id} (${k.label})`).join(", ")}. services parmi : ${SERVICES.map((s) => s.id).join(", ")}. Heures à l'heure de Paris.`,
    schema: z.object({
      clientId: z.string(),
      type_evenement: z.enum(EVENT_KINDS.filter((k) => k.id !== "PRET").map((k) => k.id) as [string, ...string[]]),
      titre: z.string().max(160).optional(),
      date: DAY,
      heure_debut: HM.default("19:00"),
      heure_fin: HM.default("02:00"),
      lieu: z.string().max(160).optional(),
      ville: z.string().max(80).optional(),
      invites: z.number().int().min(1).max(20000).optional(),
      services: z.array(z.enum(SERVICES.map((s) => s.id) as [string, ...string[]])).default([]),
      source: z.string().max(80).optional(),
      description: z.string().max(4000).optional(),
    }),
  },
  creer_devis: {
    description:
      "Crée un devis en BROUILLON (jamais envoyé : l'utilisateur le relit puis l'envoie lui-même). Chaque ligne reprend de préférence un article du catalogue (catalogueId : libellé, prix et TVA repris automatiquement) ; sinon donnez libelle + prix_unitaire_ht. Rattachez-le à la prestation (dossierId) quand elle existe.",
    schema: z.object({
      clientId: z.string(),
      dossierId: z.string().optional(),
      intitule: z.string().min(2).max(160),
      lignes: z.array(z.object({
        catalogueId: z.string().optional(),
        libelle: z.string().max(200).optional(),
        description: z.string().max(1000).optional(),
        quantite: z.number().positive().max(100000).default(1),
        prix_unitaire_ht: z.number().min(0).max(1_000_000).optional(),
        tva: z.number().min(0).max(20).optional(),
        unite: z.enum(["forfait", "piece", "hour", "day", "km", "person"]).optional(),
        remise_pourcent: z.number().min(0).max(100).optional(),
        en_option: z.boolean().optional().describe("Ligne proposée en option : hors total, le client la coche s'il la veut"),
      })).min(1).max(40),
      remise_ht: z.number().min(0).optional(),
      acompte_pourcent: z.number().min(0).max(100).default(30),
      validite_jours: z.number().int().min(1).max(365).default(30),
      notes: z.string().max(3000).optional(),
    }),
  },
  ajouter_note: {
    description: "Ajoute une note au journal d'une prestation (compte rendu d'appel, informations du client…).",
    schema: z.object({ dossierId: z.string(), texte: z.string().min(2).max(4000) }),
  },
} as const;

type Name = keyof typeof defs;
type Input<N extends Name> = z.infer<(typeof defs)[N]["schema"]>;

/** Définitions envoyées au modèle (JSON Schema tiré des schémas zod). */
export const toolDefs: Anthropic.Beta.Messages.BetaTool[] = (Object.keys(defs) as Name[]).map((name) => {
  const { $schema: _drop, ...schema } = z.toJSONSchema(defs[name].schema, { io: "input" }) as Record<string, unknown>;
  return { name, description: defs[name].description, input_schema: schema as Anthropic.Beta.Messages.BetaTool["input_schema"] };
});

/** Libellé court affiché pendant l'exécution. */
export const STEP_LABEL: Record<string, string> = {
  point_du_jour: "Je fais le point…", lister_taches: "Je regarde les tâches…", creer_tache: "Je crée la tâche…",
  modifier_tache: "Je mets à jour la tâche…", chercher_clients: "Je cherche dans vos clients…",
  rechercher_entreprise: "Je consulte la base INSEE…", prospecter: "Je cherche des entreprises à prospecter…",
  creer_client: "Je crée la fiche client…", lister_catalogue: "Je consulte le catalogue…",
  chercher_prestations: "Je cherche dans les prestations…", creer_prestation: "Je crée la prestation…",
  creer_devis: "Je prépare le devis…", ajouter_note: "J'ajoute la note…", web_search: "Je cherche sur le web…",
};

/* ---------- exécution ---------- */

const impl: { [N in Name]: (ctx: Ctx, i: Input<N>) => Promise<Result> } = {
  async point_du_jour(ctx) {
    const start = startOfDay();
    const tw = taskWhere(ctx.user, ctx.perms);
    const [late, soon, events, waiting, newLeads] = await Promise.all([
      db.task.findMany({ where: { ...tw, status: { not: "FAIT" }, dueDate: { lt: start } }, include: { client: true }, orderBy: { dueDate: "asc" }, take: 15 }),
      db.task.findMany({ where: { ...tw, status: { not: "FAIT" }, dueDate: { gte: start, lt: addDays(start, 8) } }, include: { client: true }, orderBy: { dueDate: "asc" }, take: 15 }),
      db.dossier.findMany({ where: { ...dossierWhere(ctx.user, ctx.perms), eventStart: { gte: start, lt: addDays(start, 15) }, status: { notIn: ["PERDU", "CLOTURE"] } }, include: { client: true }, orderBy: { eventStart: "asc" }, take: 15 }),
      ctx.perms.canViewQuotes
        ? db.quote.findMany({ where: { AND: [await financeWhere(ctx.user), { status: "ENVOYE", sentAt: { lt: addDays(new Date(), -5) } }] }, include: { client: true }, orderBy: { sentAt: "asc" }, take: 10 })
        : Promise.resolve([]),
      db.dossier.findMany({ where: { ...dossierWhere(ctx.user, ctx.perms), status: "DEMANDE", quotes: { none: {} }, eventType: { notIn: ["LOCATION", "PRET"] } }, include: { client: true }, orderBy: { createdAt: "desc" }, take: 10 }),
    ]);
    const t = (x: (typeof late)[number]) => `- [${x.id}] ${x.title}${x.client ? ` (${x.client.name})` : ""} — échéance ${date(x.dueDate)}, priorité ${x.priority}`;
    return {
      text: [
        `Aujourd'hui : ${date(new Date())}`,
        `TÂCHES EN RETARD (${late.length}) :\n${late.map(t).join("\n") || "aucune"}`,
        `TÂCHES DES 7 PROCHAINS JOURS (${soon.length}) :\n${soon.map(t).join("\n") || "aucune"}`,
        `PRESTATIONS DES 14 PROCHAINS JOURS (${events.length}) :\n${events.map((d) => `- [${d.id}] ${d.reference} ${d.title} — ${d.client.name} — ${d.eventStart ? dateTime(d.eventStart) : "date ?"} — ${statusOf(d.status).label}`).join("\n") || "aucune"}`,
        `DEVIS ENVOYÉS SANS RÉPONSE DEPUIS PLUS DE 5 JOURS (${waiting.length}) :\n${waiting.map((q) => `- [${q.id}] ${q.number} ${q.label} — ${q.client.name} — ${eur(q.totalTTC)} TTC — envoyé le ${date(q.sentAt)}${q.viewedAt ? ", consulté" : ", jamais ouvert"}`).join("\n") || "aucun"}`,
        `DEMANDES SANS DEVIS (${newLeads.length}) :\n${newLeads.map((d) => `- [${d.id}] ${d.reference} ${d.title} — ${d.client.name} — reçue le ${date(d.createdAt)}`).join("\n") || "aucune"}`,
      ].join("\n\n"),
    };
  },

  async lister_taches(ctx, i) {
    const start = startOfDay();
    const where = {
      AND: [
        taskWhere(ctx.user, ctx.perms),
        i.filtre === "mes" ? { assigneeId: ctx.user.id, status: { not: "FAIT" } } : {},
        i.filtre === "retard" ? { status: { not: "FAIT" }, dueDate: { lt: start } } : {},
        i.filtre === "semaine" ? { status: { not: "FAIT" }, dueDate: { gte: start, lt: addDays(start, 8) } } : {},
        i.filtre === "toutes" ? { status: { not: "FAIT" } } : {},
        i.recherche ? { title: ci(i.recherche) } : {},
      ],
    };
    const rows = await db.task.findMany({ where, include: { client: true, dossier: true, assignee: true }, orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }], take: 30 });
    return {
      text: rows.length
        ? rows.map((x) => `- [${x.id}] ${x.title} — ${x.type}, ${x.status}, priorité ${x.priority}, échéance ${x.dueDate ? date(x.dueDate) : "aucune"}${x.assignee ? `, pour ${x.assignee.name}` : ""}${x.client ? `, client ${x.client.name}` : ""}${x.dossier ? `, prestation ${x.dossier.reference}` : ""}`).join("\n")
        : "Aucune tâche.",
    };
  },

  async creer_tache(ctx, i) {
    let clientId = i.clientId ?? null;
    if (i.dossierId) clientId = (await visibleDossier(ctx, i.dossierId)).clientId;
    else if (clientId) await visibleClient(ctx, clientId);
    const t = await db.task.create({
      data: {
        title: i.titre, description: i.description ?? null, type: i.type, priority: i.priorite,
        dueDate: parseDay(i.echeance), assigneeId: ctx.user.id, createdById: ctx.user.id, clientId, dossierId: i.dossierId ?? null,
      },
    });
    return { text: `Tâche créée [${t.id}] « ${t.title} »${t.dueDate ? `, échéance ${date(t.dueDate)}` : ""}.`, action: { label: `✅ ${t.title}`, href: "/taches?filtre=mes" } };
  },

  async modifier_tache(ctx, i) {
    const t = await db.task.findFirst({ where: { id: i.id, ...taskWhere(ctx.user, ctx.perms) } });
    if (!t) throw new Error("Tâche introuvable ou non accessible.");
    const u = await db.task.update({
      where: { id: t.id },
      data: {
        ...(i.statut ? { status: i.statut, completedAt: i.statut === "FAIT" ? new Date() : null } : {}),
        ...(i.echeance ? { dueDate: parseDay(i.echeance) } : {}),
        ...(i.priorite ? { priority: i.priorite } : {}),
      },
    });
    return { text: `Tâche « ${u.title} » mise à jour : ${u.status}, échéance ${u.dueDate ? date(u.dueDate) : "aucune"}, priorité ${u.priority}.` };
  },

  async chercher_clients(ctx, i) {
    const q = i.recherche.trim();
    const rows = await db.client.findMany({
      where: { AND: [clientWhere(ctx.user, ctx.perms), { OR: [{ name: ci(q) }, { email: ci(q) }, { city: ci(q) }, { siren: q.replace(/\s/g, "") }, { contacts: { some: { OR: [{ firstName: ci(q) }, { lastName: ci(q) }, { email: ci(q) }] } } }] }] },
      include: { tagList: true, _count: { select: { dossiers: true, quotes: true } } },
      orderBy: { updatedAt: "desc" }, take: 8,
    });
    return {
      text: rows.length
        ? rows.map((c) => `- [${c.id}] ${c.name} (${c.type === "COMPANY" ? "entreprise" : "particulier"})${c.siren ? `, SIREN ${c.siren}` : ""}${c.city ? `, ${c.city}` : ""}${c.email ? `, ${c.email}` : ""}${c.phone ? `, ${c.phone}` : ""} — ${c._count.dossiers} prestation(s), ${c._count.quotes} devis${c.tagList.length ? ` — étiquettes : ${c.tagList.map((t) => t.name).join(", ")}` : ""}`).join("\n")
        : `Aucun client ne correspond à « ${q} ».`,
    };
  },

  async rechercher_entreprise(_ctx, i) {
    const rows = await searchCompanies(i.recherche);
    return {
      text: rows.length
        ? rows.slice(0, 6).map((c) => `- ${c.name} — SIREN ${c.siren} — ${c.address}, ${c.postalCode} ${c.city} — NAF ${c.nafCode ?? "?"}${c.legalForm ? `, ${c.legalForm}` : ""}${c.headcount ? `, effectif ${c.headcount}` : ""}${c.director ? `, dirigeant ${c.director}` : ""}${c.active ? "" : " — FERMÉE"}`).join("\n")
        : "Aucune entreprise trouvée dans la base INSEE.",
    };
  },

  async prospecter(ctx, i) {
    if (!i.recherche && !i.naf && !i.departement && !i.code_postal) throw new Error("Donnez au moins une activité (NAF), un lieu ou des mots-clés.");
    const r = await prospectCompanies({ q: i.recherche, naf: i.naf, departement: i.departement, codePostal: i.code_postal, minEffectif: i.effectif_min });
    // signale celles déjà dans le CRM
    const known = new Set((await db.client.findMany({ where: { siren: { in: r.companies.map((c) => c.siren) } }, select: { siren: true } })).map((c) => c.siren));
    return {
      text: r.companies.length
        ? `${r.total} entreprise(s) correspondent ; les ${r.companies.length} premières :\n` + r.companies.map((c) => `- ${c.name} — SIREN ${c.siren} — ${c.postalCode} ${c.city} — NAF ${c.nafCode ?? "?"}${c.headcount ? `, effectif ${c.headcount}` : ""}${c.director ? `, dirigeant ${c.director}` : ""}${known.has(c.siren) ? " — DÉJÀ DANS LE CRM" : ""}`).join("\n")
        : "Aucune entreprise ne correspond à ces critères.",
    };
  },

  async creer_client(ctx, i) {
    const dup = await db.client.findFirst({ where: { OR: [...(i.siren ? [{ siren: i.siren }] : []), { name: { equals: i.nom.trim(), mode: "insensitive" } }] }, select: { id: true, name: true } });
    if (dup) return { text: `Ce client existe déjà : [${dup.id}] ${dup.name}. Utilisez cet identifiant.`, action: { label: `👥 ${dup.name}`, href: `/clients/${dup.id}` } };
    let co: Awaited<ReturnType<typeof searchCompanies>>[number] | undefined;
    if (i.siren) co = (await searchCompanies(i.siren).catch(() => [])).find((c) => c.siren === i.siren);
    const c = await db.client.create({
      data: {
        type: i.type, name: i.nom.trim(), email: i.email?.toLowerCase() ?? null, phone: i.telephone ?? null,
        siren: i.siren ?? null, siret: co?.siret ?? null, vatNumber: co?.vatNumber || null, nafCode: co?.nafCode ?? null,
        legalForm: co?.legalForm ?? null, headcount: co?.headcount ?? null,
        address: i.adresse ?? co?.address ?? null, postalCode: i.code_postal ?? co?.postalCode ?? null, city: i.ville ?? co?.city ?? null,
        notes: [i.notes, co?.director ? `Dirigeant : ${co.director}` : null, "Fiche créée par l'assistant IA."].filter(Boolean).join("\n"),
        ownerId: ctx.user.id,
        ...(i.prospect ? { tagList: { connectOrCreate: [{ where: { name: "Prospect" }, create: { name: "Prospect", color: "amber" } }] } } : {}),
      },
    });
    return {
      text: `Client créé [${c.id}] ${c.name}${co ? ` — complété depuis l'INSEE : ${c.address}, ${c.postalCode} ${c.city}` : ""}.`,
      action: { label: `👥 ${c.name}`, href: `/clients/${c.id}` },
    };
  },

  async lister_catalogue(_ctx, i) {
    const rows = await db.catalogItem.findMany({ where: { active: true, ...(i.categorie ? { category: i.categorie } : {}) }, orderBy: [{ category: "asc" }, { position: "asc" }] });
    return { text: rows.map((r) => `- [${r.id}] ${r.category} · ${r.label} — ${eur(r.unitPrice)} HT / ${r.unit}, TVA ${r.vatRate} %${r.description ? ` — ${r.description.slice(0, 140)}` : ""}`).join("\n") || "Catalogue vide." };
  },

  async chercher_prestations(ctx, i) {
    const rows = await db.dossier.findMany({
      where: {
        AND: [
          dossierWhere(ctx.user, ctx.perms), { client: clientWhere(ctx.user, ctx.perms) },
          i.recherche ? { OR: [{ title: ci(i.recherche) }, { reference: ci(i.recherche) }, { venueName: ci(i.recherche) }, { venueCity: ci(i.recherche) }, { client: { name: ci(i.recherche) } }] } : {},
          i.du ? { eventStart: { gte: fromParis(i.du) } } : {},
          i.au ? { eventStart: { lt: addDays(fromParis(i.au), 1) } } : {},
        ],
      },
      include: { client: true, quotes: { select: { number: true, status: true } } },
      orderBy: { eventStart: { sort: "asc", nulls: "last" } }, take: 15,
    });
    return {
      text: rows.length
        ? rows.map((d) => `- [${d.id}] ${d.reference} ${d.title} — client [${d.clientId}] ${d.client.name} — ${d.eventStart ? dateTime(d.eventStart) : "sans date"}${d.venueName || d.venueCity ? ` — ${[d.venueName, d.venueCity].filter(Boolean).join(", ")}` : ""}${d.guests ? ` — ${d.guests} invités` : ""} — ${statusOf(d.status).label}${d.quotes.length ? ` — devis : ${d.quotes.map((q) => `${q.number} (${quoteStatus(q.status).label})`).join(", ")}` : ""}`).join("\n")
        : "Aucune prestation trouvée.",
    };
  },

  async creer_prestation(ctx, i) {
    const client = await visibleClient(ctx, i.clientId);
    const start = fromParis(i.date, i.heure_debut);
    let end = fromParis(i.date, i.heure_fin);
    if (end <= start) end = new Date(end.getTime() + 864e5);
    const d = await db.dossier.create({
      data: {
        reference: await nextReference(), clientId: client.id, title: i.titre?.trim() || `${eventKind(i.type_evenement).label} — ${client.name}`,
        eventType: i.type_evenement, eventStart: start, eventEnd: end, venueName: i.lieu ?? null, venueCity: i.ville ?? null,
        guests: i.invites ?? null, services: i.services.join(","), source: i.source ?? null, description: i.description ?? null,
        status: "DEMANDE", assigneeId: ctx.user.id, entityId: await pickDossierEntity(ctx.user.id, null, false),
      },
    });
    await db.activity.create({ data: { dossierId: d.id, userId: ctx.user.id, kind: "STATUS", body: "Prestation créée par l'assistant IA" } });
    await syncPrestationEvent(d.id);
    return { text: `Prestation créée [${d.id}] ${d.reference} « ${d.title} » le ${dateTime(start)}.`, action: { label: `🎉 ${d.reference} · ${d.title}`, href: `/prestations/${d.id}` } };
  },

  async creer_devis(ctx, i) {
    if (!ctx.perms.canCreateQuotes) throw new Error("L'utilisateur n'a pas le droit de créer des devis.");
    const client = await visibleClient(ctx, i.clientId);
    const dossier = i.dossierId ? await visibleDossier(ctx, i.dossierId) : null;
    if (dossier && dossier.clientId !== client.id) throw new Error("Cette prestation appartient à un autre client.");
    const ids = i.lignes.map((l) => l.catalogueId).filter((x): x is string => !!x);
    const cat = new Map((await db.catalogItem.findMany({ where: { id: { in: ids } } })).map((c) => [c.id, c]));
    const lines: QuoteLine[] = i.lignes.map((l, n) => {
      const c = l.catalogueId ? cat.get(l.catalogueId) : undefined;
      if (l.catalogueId && !c) throw new Error(`Ligne ${n + 1} : article de catalogue inconnu (${l.catalogueId}).`);
      const label = l.libelle?.trim() || c?.label;
      const unitPrice = l.prix_unitaire_ht ?? c?.unitPrice;
      if (!label || unitPrice == null) throw new Error(`Ligne ${n + 1} : il faut un article du catalogue, ou un libellé et un prix HT.`);
      return { label, description: l.description?.trim() || c?.description || undefined, quantity: l.quantite, unitPrice, vatRate: l.tva ?? c?.vatRate ?? 20, unit: l.unite ?? c?.unit ?? "forfait", ...(l.remise_pourcent ? { discount: l.remise_pourcent } : {}), ...(l.en_option ? { optional: true } : {}) };
    });
    const discount = i.remise_ht ?? 0;
    const t = totals(lines, discount);
    const entityId = await pickEntity(ctx.user.id, null, dossier?.id ?? null);
    const q = await db.quote.create({
      data: {
        clientId: client.id, dossierId: dossier?.id ?? null, label: i.intitule, lines: JSON.stringify(lines), discount,
        depositPercent: i.acompte_pourcent, notes: i.notes ?? null, totalHT: t.totalHT, totalTTC: t.totalTTC,
        validUntil: new Date(Date.now() + i.validite_jours * 864e5), status: "BROUILLON",
        entityId, number: await nextQuoteNumber(entityId), token: randomBytes(18).toString("base64url"),
      },
    });
    if (dossier) {
      await db.activity.create({ data: { dossierId: dossier.id, userId: ctx.user.id, kind: "QUOTE", body: `Devis ${q.number} « ${q.label} » préparé par l'assistant IA (brouillon)` } });
      await db.dossier.update({ where: { id: dossier.id }, data: { amount: t.totalTTC } });
    }
    return {
      text: `Devis brouillon créé [${q.id}] ${q.number} « ${q.label} » : ${eur(t.totalHT)} HT, ${eur(t.totalTTC)} TTC, acompte ${i.acompte_pourcent} %. Non envoyé.`,
      action: { label: `📝 ${q.number} · ${eur(t.totalTTC)} TTC`, href: `/devis/${q.id}` },
    };
  },

  async ajouter_note(ctx, i) {
    const d = await visibleDossier(ctx, i.dossierId);
    await db.activity.create({ data: { dossierId: d.id, userId: ctx.user.id, kind: "NOTE", body: `🤖 ${i.texte}` } });
    return { text: `Note ajoutée à ${d.reference}.`, action: { label: `🎉 ${d.reference} · ${d.title}`, href: `/prestations/${d.id}` } };
  },
};

/** Valide l'entrée du modèle puis exécute l'outil. Les erreurs sont renvoyées au modèle, pas à l'écran. */
export async function runTool(ctx: Ctx, name: string, input: unknown): Promise<Result & { error?: boolean }> {
  if (!(name in defs)) return { text: `Outil inconnu : ${name}`, error: true };
  const parsed = defs[name as Name].schema.safeParse(input ?? {});
  if (!parsed.success) return { text: `Paramètres invalides : ${parsed.error.issues.map((x) => `${x.path.join(".")} ${x.message}`).join(" ; ")}`, error: true };
  try {
    return await (impl[name as Name] as (c: Ctx, i: unknown) => Promise<Result>)(ctx, parsed.data);
  } catch (e) {
    return { text: (e as Error).message || "Erreur", error: true };
  }
}

export async function contextFor(user: User): Promise<Ctx> {
  return { user, perms: await permsFor(user) };
}

export const todayKey = today;
