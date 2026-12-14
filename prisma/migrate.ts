/**
 * Migrations de données exécutées à chaque déploiement (idempotentes).
 * Crée une seule fois le contenu de départ : questionnaires, modèles d'e-mails et de contrats,
 * catalogue, matériel, automatisations et canal de discussion « Général ».
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function once(key: string, fn: () => Promise<void>) {
  if (await db.setting.findUnique({ where: { key } })) return;
  await fn();
  await db.setting.create({ data: { key, value: new Date().toISOString() } });
}

async function main() {
  const T = await import("../src/lib/questionnaireTemplates");
  const D = await import("../src/lib/defaults");

  // modèles de bons cadeaux proposés au départ (modifiables dans Bons cadeaux)
  await once("seed.gifts.v1", async () => {
    if (await db.giftTemplate.count()) return;
    await db.giftTemplate.createMany({ data: [
      { title: "Séance photo portrait (1 h)", description: "En studio ou en extérieur, 15 photos retouchées livrées en galerie privée.", price: 150, durationMin: 60, emoji: "📸", color: "#1d5fd6", position: 1 },
      { title: "Séance photo couple ou famille (1 h 30)", description: "Jusqu'à 6 personnes, 25 photos retouchées en galerie privée.", price: 220, durationMin: 90, emoji: "👨‍👩‍👧", color: "#0e7490", position: 2 },
      { title: "Séance grossesse ou nouveau-né (1 h 30)", description: "À domicile ou en studio, 20 photos retouchées et 5 tirages.", price: 240, durationMin: 90, emoji: "🍼", color: "#b45309", position: 3, bookingMode: "DEMANDE" },
      { title: "Initiation DJ (2 h)", description: "Prise en main des platines, calage des morceaux et premier mix enregistré.", price: 90, durationMin: 120, emoji: "🎧", color: "#7c3aed", position: 4 },
    ] });
  });
  // formules « séance photo animaux » : catalogue (devis) et bons cadeaux
  await once("seed.animaux.v1", async () => {
    const includes = "Déplacement compris dans les Yvelines et l'Eure-et-Loir\nÉchange et conseils avant la séance\nGalerie privée en ligne et retouche\nLivraison des fichiers HD\nTous les animaux du foyer, avec ou sans leurs humains";
    const F = [
      { slug: "decouverte-animaux", title: "Séance photo animaux · Découverte (30 à 40 min)", short: "6 photos HD retouchées", price: 120, durationMin: 40, emoji: "🐾", color: "#0e7490" },
      { slug: "essentielle-animaux", title: "Séance photo animaux · Essentielle (1 h)", short: "12 photos HD retouchées", price: 190, durationMin: 60, emoji: "🐕", color: "#b45309" },
      { slug: "complicite-animaux", title: "Séance photo animaux · Complicité (1 h 30)", short: "25 photos HD retouchées + 1 tirage 20×30", price: 290, durationMin: 90, emoji: "💛", color: "#7c3aed" },
    ];
    for (const [k, f] of F.entries()) {
      if (!(await db.giftTemplate.findFirst({ where: { slug: f.slug } })))
        await db.giftTemplate.create({ data: { slug: f.slug, title: f.title, description: `${f.short}. En extérieur, à domicile ou en studio.`, includes, price: f.price, durationMin: f.durationMin, validityMonths: 12, bookingMode: "DEMANDE", emoji: f.emoji, color: f.color, position: -10 + k } });
      const label = f.title.replace("Séance photo animaux · ", "Séance photo animaux — ");
      if (!(await db.catalogItem.findFirst({ where: { label } })))
        await db.catalogItem.create({ data: { category: "PHOTO", label, description: `${f.short}. ${includes.split("\n").join(" · ")}.`, unit: "forfait", unitPrice: f.price, position: (await db.catalogItem.count()) } });
    }
  });
  // studio mobile et lifestyle : catalogue (devis) et bons cadeaux
  await once("seed.famille.v1", async () => {
    const base = "Déplacement compris dans les Yvelines et l'Eure-et-Loir\nÉchange et conseils avant la séance\nGalerie privée en ligne et retouche\nLivraison des fichiers HD\nAnimaux bienvenus";
    const studio = "Studio mobile installé chez vous, dans une salle ou chez un partenaire : fond papier et éclairage professionnel";
    const life = "À domicile ou en extérieur, en lumière naturelle : des moments vrais, sans poses figées";
    const F = [
      { slug: "mini-studio", title: "Studio mobile · Mini-studio (20 à 30 min)", short: "5 photos HD retouchées", more: studio, price: 110, durationMin: 30, emoji: "📸", color: "#1d5fd6" },
      { slug: "studio-famille", title: "Studio mobile · Studio famille (1 h)", short: "12 photos HD retouchées", more: studio, price: 190, durationMin: 60, emoji: "👨‍👩‍👧‍👦", color: "#0f766e" },
      { slug: "mini-seance-theme", title: "Mini-séance à thème (15 min)", short: "4 photos HD retouchées, décor de saison (Noël, fête des mères…)", more: "Journées de mini-séances en studio mobile, dates annoncées à l'avance", price: 69, durationMin: 15, emoji: "🎄", color: "#b91c1c" },
      { slug: "lifestyle", title: "Lifestyle · Séance famille (1 h)", short: "15 photos HD retouchées", more: life, price: 220, durationMin: 60, emoji: "🏡", color: "#a16207" },
      { slug: "lifestyle-journee", title: "Lifestyle · Une journée chez nous (2 h)", short: "30 photos HD retouchées + 1 tirage 20×30", more: life, price: 340, durationMin: 120, emoji: "☀️", color: "#c2410c" },
    ];
    for (const [k, f] of F.entries()) {
      if (!(await db.giftTemplate.findFirst({ where: { slug: f.slug } })))
        await db.giftTemplate.create({ data: { slug: f.slug, title: f.title, description: `${f.short}. ${f.more}.`, includes: base, price: f.price, durationMin: f.durationMin, validityMonths: 12, bookingMode: "DEMANDE", emoji: f.emoji, color: f.color, position: -5 + k } });
      const label = f.title.replace(" · ", " — ");
      if (!(await db.catalogItem.findFirst({ where: { label } })))
        await db.catalogItem.create({ data: { category: "PHOTO", label, description: `${f.short}. ${f.more}. ${base.split("\n").join(" · ")}.`, unit: "forfait", unitPrice: f.price, position: await db.catalogItem.count() } });
    }
    const opts = [
      { label: "Photo HD retouchée supplémentaire", unit: "piece", unitPrice: 15 },
      { label: "Tirage d'art 30×40", unit: "piece", unitPrice: 45 },
      { label: "Album photo 25×25 (20 pages)", unit: "forfait", unitPrice: 250 },
    ];
    for (const o of opts) if (!(await db.catalogItem.findFirst({ where: { label: o.label } })))
      await db.catalogItem.create({ data: { category: "OPTION", label: o.label, unit: o.unit, unitPrice: o.unitPrice, clientOption: true, position: await db.catalogItem.count() } });
  });
  // rubriques des séances sur la page vitrine
  await once("seed.vitrine.v1", async () => {
    const fam: Record<string, string> = { "decouverte-animaux": "Animaux", "essentielle-animaux": "Animaux", "complicite-animaux": "Animaux", "mini-studio": "Studio mobile", "studio-famille": "Studio mobile", "mini-seance-theme": "Studio mobile", lifestyle: "Lifestyle", "lifestyle-journee": "Lifestyle" };
    for (const [slug, family] of Object.entries(fam)) await db.giftTemplate.updateMany({ where: { slug, family: null }, data: { family } });
  });
  // page vitrine : ajoute à une galerie déjà enregistrée les photos reprises de matthieulandon.fr
  await once("seed.vitrine.photos.v2", async () => {
    const row = await db.setting.findUnique({ where: { key: "vitrine" } });
    if (!row) return;
    const v = JSON.parse(row.value) as { gallery?: { url: string; cat: string; caption: string }[] };
    if (!v.gallery) return;
    const range = (cat: string, from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => ({ url: `/vitrine/${cat}-${from + i}.jpg`, cat, caption: "" }));
    const add = [...range("mariage", 7, 10), ...range("evenement", 10, 44), ...range("nature", 6, 13), ...range("immobilier", 4, 8)];
    const have = new Set(v.gallery.map((x) => x.url));
    v.gallery.push(...add.filter((x) => !have.has(x.url)));
    await db.setting.update({ where: { key: "vitrine" }, data: { value: JSON.stringify(v) } });
  });
  // page vitrine : style noir par défaut, y compris pour une page déjà enregistrée
  await once("vitrine.theme.noir", async () => {
    const row = await db.setting.findUnique({ where: { key: "vitrine" } });
    if (!row) return;
    const v = JSON.parse(row.value) as { theme?: string };
    v.theme = "noir";
    await db.setting.update({ where: { key: "vitrine" }, data: { value: JSON.stringify(v) } });
  });
  await once("seed.questionnaires.v1", async () => {
    for (const t of [T.DEMANDE_DEVIS, T.PREPARATION_SOIREE, T.PREPARATION_PHOTO, T.SATISFACTION])
      await db.questionnaire.create({ data: { title: t.title, description: t.description, fields: JSON.stringify(t.fields) } });
    console.log("Questionnaires créés.");
  });

  await once("seed.emails.v1", async () => {
    const ids: Record<string, string> = {};
    for (const e of D.DEFAULT_EMAILS) ids[e.key] = (await db.emailTemplate.create({ data: { name: e.name, subject: e.subject, body: e.body } })).id;
    await db.setting.create({ data: { key: "seed.emails.ids", value: JSON.stringify(ids) } });
    console.log("Modèles d'e-mails créés.");
  });

  await once("seed.contracts.v1", async () => {
    for (const c of D.DEFAULT_CONTRACTS) await db.contractTemplate.create({ data: c });
    console.log("Modèles de contrats créés.");
  });

  await once("seed.catalog.v1", async () => {
    let i = 0;
    for (const c of D.DEFAULT_CATALOG) await db.catalogItem.create({ data: { ...c, position: i++ } });
    console.log("Catalogue créé.");
  });

  await once("seed.equipment.v1", async () => {
    await db.equipment.createMany({ data: D.DEFAULT_EQUIPMENT });
    console.log("Parc matériel créé.");
  });

  await once("seed.automations.v1", async () => {
    const row = await db.setting.findUnique({ where: { key: "seed.emails.ids" } });
    const email = row ? (JSON.parse(row.value) as Record<string, string>) : {};
    const find = async (title: string) => (await db.questionnaire.findFirst({ where: { title, archived: false }, orderBy: { createdAt: "asc" } }))?.id ?? null;
    const rules = D.defaultRules({
      email,
      demande: await find(T.DEMANDE_DEVIS.title),
      prepaDj: await find(T.PREPARATION_SOIREE.title),
      satisfaction: await find(T.SATISFACTION.title),
    });
    for (const r of rules)
      await db.automationRule.create({
        data: { name: r.name, trigger: r.trigger, toStatus: r.toStatus ?? "", offsetDays: r.offsetDays ?? 0, onlyStatuses: r.onlyStatuses ?? "", eventTypes: r.eventTypes ?? "", actions: JSON.stringify(r.actions) },
      });
    console.log("Automatisations créées.");
  });

  // Lien de paiement en ligne dans les e-mails existants (sans écraser vos modifications)
  await once("seed.emails.paylink.v1", async () => {
    const add: Record<string, string> = {
      "Confirmation de réservation": "Régler l'acompte en ligne (carte ou virement) : {{lien.paiement}}",
      "Rappel du solde": "Régler en ligne (carte ou virement) : {{lien.paiement}}",
      "Relance paiement en retard": "Régler en ligne (carte ou virement) : {{lien.paiement}}",
    };
    for (const [name, line] of Object.entries(add)) {
      const t = await db.emailTemplate.findFirst({ where: { name } });
      if (!t || t.body.includes("{{lien.paiement}}")) continue;
      const parts = t.body.split("\n\n");
      parts.splice(Math.max(1, parts.length - 1), 0, line);
      await db.emailTemplate.update({ where: { id: t.id }, data: { body: parts.join("\n\n") } });
    }
  });

  // Règle « J-3 : liste de préparation du matériel » pour les installations existantes
  await once("seed.catalog.clientOptions.v1", async () => {
    const n = await db.catalogItem.updateMany({ where: { active: true, category: { in: ["OPTION", "PHOTOBOOTH"] } }, data: { clientOption: true } });
    console.log(`${n.count} option(s) du catalogue proposée(s) aux clients.`);
  });

  await once("seed.organisation.v1", async () => {
    const tpl = async (e: { name: string; subject: string; body: string }) =>
      (await db.emailTemplate.findFirst({ where: { name: e.name } })) ?? (await db.emailTemplate.create({ data: e }));
    const invite = await tpl(D.ORGANISATION_EMAIL);
    const remind = await tpl(D.ORGANISATION_REMINDER);
    if (!(await db.automationRule.findFirst({ where: { name: "Prestation confirmée : espace organisation au client" } })))
      await db.automationRule.create({ data: { name: "Prestation confirmée : espace organisation au client", trigger: "STATUS", toStatus: "CONFIRME", eventTypes: D.ORGANISATION_EVENT_TYPES, actions: JSON.stringify([{ kind: "SEND_EMAIL", templateId: invite.id }]) } });
    if (!(await db.automationRule.findFirst({ where: { name: "J-10 : rappel de l'espace organisation" } })))
      await db.automationRule.create({ data: { name: "J-10 : rappel de l'espace organisation", trigger: "EVENT_OFFSET", offsetDays: -10, onlyStatuses: "CONFIRME", eventTypes: D.ORGANISATION_EVENT_TYPES, actions: JSON.stringify([{ kind: "SEND_EMAIL", templateId: remind.id }]) } });
    console.log("Espace organisation : modèles et automatisations créés.");
  });

  await once("seed.gear.rules.v1", async () => {
    const items = await db.equipment.findMany({ where: { autoServices: "", autoKeywords: "" } });
    let n = 0;
    for (const e of items) {
      const r = D.DEFAULT_GEAR_RULES.find((x) => e.name.toLowerCase().includes(x.match));
      if (!r) continue;
      await db.equipment.update({ where: { id: e.id }, data: { autoServices: r.services, autoTypes: r.types ?? "", autoBase: r.base, autoPerGuests: r.perGuests ?? null, autoMax: r.max ?? null, autoKeywords: r.keywords ?? "" } });
      n++;
    }
    console.log(`${n} matériel(s) avec proposition automatique.`);
  });

  await once("seed.catalog.2026.v1", async () => {
    let pos = await db.catalogItem.count(), n = 0;
    for (const c of D.CATALOG_2026) {
      if (await db.catalogItem.findFirst({ where: { label: c.label } })) continue;
      await db.catalogItem.create({ data: { ...c, position: pos++, clientOption: ["OPTION", "PHOTOBOOTH", "LUMIERE"].includes(c.category) || c.label.startsWith("Heure supplémentaire") || c.label.startsWith("Micro sans fil") } });
      n++;
    }
    console.log(`${n} formule(s) et option(s) 2026 ajoutées au catalogue.`);
  });

  await once("seed.gear.rates.v1", async () => {
    // tarifs de location à la journée, bas de fourchette du marché (packs sono 24 h ≈ 90 € pour 100 personnes)
    const rates: [string, number][] = [["enceinte active", 35], ["caisson", 40], ["batterie", 30], ["micro", 10], ["contrôleur", 40], ["par 64", 8], ["lyre", 25], ["fumée", 40], ["photobooth", 250], ["façade", 20]];
    let n = 0;
    for (const e of await db.equipment.findMany({ where: { dailyRate: null } })) {
      const r = rates.find(([k]) => e.name.toLowerCase().includes(k));
      if (r) { await db.equipment.update({ where: { id: e.id }, data: { dailyRate: r[1] } }); n++; }
    }
    console.log(`${n} tarif(s) de location à la journée renseigné(s).`);
  });

  await once("seed.catalog.cleanup.v1", async () => {
    // doublons de l'ancien catalogue (désactivés seulement s'ils n'ont pas été modifiés depuis)
    const old: [string, number][] = [
      ["Formule Mariage Complète", 1490], ["Formule Soirée — DJ + sono + lumières", 990], ["Formule Photo Reportage — journée", 1690],
      ["Heure supplémentaire DJ", 90], ["Sonorisation cérémonie laïque", 190], ["Sonorisation vin d'honneur (2e espace)", 150],
      ["Location sono 2 x 1000 W (sans technicien)", 120], ["Mise en lumière de la salle (projecteurs LED d'ambiance)", 180],
      ["Machine à fumée lourde (première danse)", 120], ["Photobooth avec impressions illimitées", 390], ["Frais de déplacement", 0.6], ["Remise fidélité / partenaire", -50],
    ];
    let off = 0;
    for (const [label, price] of old) off += (await db.catalogItem.updateMany({ where: { label, unitPrice: price }, data: { active: false, clientOption: false } })).count;
    // on garde le prix le plus accessible quand l'ancien était plus bas
    await db.catalogItem.updateMany({ where: { label: "Fumée lourde pour l'ouverture de bal", unitPrice: 150 }, data: { unitPrice: 120 } });
    await db.catalogItem.updateMany({ where: { label: "Photobooth — soirée, impressions illimitées", unitPrice: 400 }, data: { unitPrice: 390 } });
    // options proposées aux clients : les vraies options, pas les formules
    await db.catalogItem.updateMany({ where: { category: "PACK" }, data: { clientOption: false } });
    const opts = ["Heure supplémentaire DJ (fin de soirée)", "Éclairage dancefloor / architectural", "Fumée lourde pour l'ouverture de bal", "Micro sans fil supplémentaire", "Photobooth — soirée, impressions illimitées", "Photographe — soirée (3 à 4 h)", "Séance engagement / couple", "Vin d'honneur — ambiance musicale", "Cérémonie laïque — sonorisation", "Film souvenir 5 minutes"];
    await db.catalogItem.updateMany({ where: { label: { in: opts }, active: true }, data: { clientOption: true } });
    // ordre logique : formules par type et taille, cérémonies, options, photo/vidéo, logistique
    const order = ["Mariage —", "Soirée d'entreprise —", "Anniversaire /", "Cérémonie civile", "Cérémonie laïque", "Vin d'honneur", "Pack cérémonie", "Heure supplémentaire DJ", "Éclairage", "Fumée", "Micro sans fil", "Photobooth", "Photographe", "Séance", "Heure de reportage", "Album", "Vidéaste", "Film souvenir", "Location sono", "Déplacement"];
    const all = await db.catalogItem.findMany({ orderBy: [{ position: "asc" }] });
    const rank = (l: string) => { const k = order.findIndex((o) => l.startsWith(o)); return k < 0 ? 99 : k; };
    const sorted = [...all].sort((a, b) => rank(a.label) - rank(b.label) || a.unitPrice - b.unitPrice);
    for (let k = 0; k < sorted.length; k++) await db.catalogItem.update({ where: { id: sorted[k].id }, data: { position: k } });
    console.log(`Catalogue nettoyé : ${off} doublon(s) masqué(s), ordre et options client mis à jour.`);
  });

  await once("seed.entities.v1", async () => {
    // entité principale = Paramètres › Entreprise, rattachée au premier administrateur ; l'existant lui appartient
    const admin = await db.user.findFirst({ where: { role: "ADMIN" }, orderBy: { createdAt: "asc" }, select: { id: true } });
    if (!admin) return;
    const prim = (await db.billingEntity.findFirst({ where: { primary: true } })) ?? (await db.billingEntity.create({ data: { ownerId: admin.id, primary: true, code: "" } }));
    const w = { where: { entityId: null }, data: { entityId: prim.id } };
    const n = [await db.dossier.updateMany(w), await db.quote.updateMany(w), await db.invoice.updateMany(w), await db.expense.updateMany(w), await db.urssafDeclaration.updateMany(w)].reduce((a, r) => a + r.count, 0);
    console.log(`Entité de facturation principale créée ; ${n} élément(s) rattaché(s).`);
  });

  await once("seed.automations.prep.v1", async () => {
    if (await db.automationRule.findFirst({ where: { name: "J-3 : liste de préparation du matériel" } })) return;
    await db.automationRule.create({
      data: { name: "J-3 : liste de préparation du matériel", trigger: "EVENT_OFFSET", offsetDays: -3, onlyStatuses: "CONFIRME", actions: JSON.stringify([{ kind: "PREP_LIST", dueInDays: 1, assignTo: "DOSSIER_ASSIGNEE" }]) },
    });
  });

  // Canal Général
  let general = await db.conversation.findFirst({ where: { kind: "CHANNEL", name: "Général" } });
  if (!general) general = await db.conversation.create({ data: { kind: "CHANNEL", name: "Général" } });
  const staff = await db.user.findMany({ where: { role: { not: "CLIENT" } }, select: { id: true } });
  const members = await db.conversationMember.findMany({ where: { conversationId: general.id }, select: { userId: true } });
  const missing = staff.filter((u) => !members.some((m) => m.userId === u.id));
  if (missing.length) await db.conversationMember.createMany({ data: missing.map((u) => ({ conversationId: general.id, userId: u.id })) });
}

main()
  .catch((e) => {
    console.error("Migration de données :", e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
