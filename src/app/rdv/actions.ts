"use server";
import { randomBytes } from "crypto";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { fromParis } from "@/lib/format";
import { eventKind } from "@/lib/presta";
import { nextReference } from "@/lib/reference";
import { syncPrestationEvent } from "@/lib/prestaSync";
import { runAutomations } from "@/lib/automations";
import { totals, type QuoteLine } from "@/lib/quotes";
import { getCompany } from "@/lib/company";
import { sendMail } from "@/lib/mail";
import { baseUrl, render, varsForDossier } from "@/lib/merge";
import { sendPlanLink } from "@/app/music-actions";

export type MeetingInput = {
  clientId?: string; name?: string; phone?: string; email?: string;
  eventType: string; date?: string; start?: string; end?: string; venue?: string; city?: string; guests?: number;
  services: string[]; packId?: string; optionIds: string[]; budget?: number; music?: string; notes?: string;
  status: "DEMANDE" | "OPTION"; makeQuote: boolean; sendPlan: boolean; questionnaireId?: string; automations: boolean;
};
const str = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");

/** Pré-création de prestation pendant un rendez-vous client : client, prestation, devis brouillon, envois. */
export async function createFromMeeting(i: MeetingInput): Promise<{ error?: string }> {
  const u = await requireStaff();
  let clientId = str(i.clientId, 40);
  if (clientId) { if (!(await db.client.findUnique({ where: { id: clientId }, select: { id: true } }))) return { error: "Client introuvable." }; }
  else {
    const name = str(i.name, 160);
    if (!name) return { error: "Indiquez le nom du client." };
    const email = str(i.email, 200).toLowerCase() || null;
    const ex = email ? await db.client.findFirst({ where: { email: { equals: email, mode: "insensitive" } }, select: { id: true } }) : null;
    clientId = ex?.id ?? (await db.client.create({ data: { type: "INDIVIDUAL", name, email, phone: str(i.phone, 40) || null, ownerId: u.id, notes: "Créé en rendez-vous." } })).id;
  }
  const day = /^\d{4}-\d{2}-\d{2}$/.test(i.date ?? "") ? i.date! : null;
  const hm = (v?: string, d = "18:00") => (/^\d{2}:\d{2}$/.test(v ?? "") ? v! : d);
  const start = day ? fromParis(day, hm(i.start)) : null;
  let end = day ? fromParis(day, hm(i.end, "02:00")) : null;
  if (start && end && end <= start) end = new Date(end.getTime() + 864e5);
  const cl = await db.client.findUniqueOrThrow({ where: { id: clientId }, select: { name: true, email: true } });
  const guests = Math.max(0, Math.min(5000, Math.round(Number(i.guests) || 0))) || null;
  const notes = [str(i.notes, 3000), i.music ? `Musique : ${str(i.music, 1500)}` : ""].filter(Boolean).join("\n\n") || null;
  const d = await db.dossier.create({
    data: {
      reference: await nextReference(), title: `${eventKind(i.eventType).label} — ${cl.name}`, clientId, assigneeId: u.id, status: i.status === "OPTION" ? "OPTION" : "DEMANDE",
      eventType: eventKind(i.eventType).id, eventStart: start, eventEnd: end, venueName: str(i.venue, 200) || null, venueCity: str(i.city, 120) || null, guests,
      services: (i.services ?? []).filter((x) => /^[A-Z]{2,12}$/.test(x)).join(","), amount: Number(i.budget) > 0 ? Number(i.budget) : null, description: notes, source: "Rendez-vous",
    },
  });
  await db.activity.create({ data: { dossierId: d.id, userId: u.id, kind: "STATUS", body: `🤝 Prestation pré-créée en rendez-vous par ${u.name}` } });
  if (i.music) await db.musicPlan.create({ data: { dossierId: d.id, notes: str(i.music, 1500) } });

  // devis brouillon : formule + options choisies
  if (i.makeQuote) {
    const ids = [i.packId, ...(i.optionIds ?? [])].filter((x): x is string => typeof x === "string" && !!x).slice(0, 30);
    const items = await db.catalogItem.findMany({ where: { id: { in: ids }, active: true } });
    if (items.length) {
      const c = await getCompany();
      const lines: QuoteLine[] = ids.map((id) => items.find((x) => x.id === id)).filter((x): x is NonNullable<typeof x> => !!x).map((x) => ({ label: x.label, description: x.description ?? undefined, quantity: 1, unit: x.unit, unitPrice: x.unitPrice, vatRate: c.vatExempt ? 0 : x.vatRate }));
      const t = totals(lines, 0);
      const year = new Date().getFullYear();
      const last = await db.quote.findFirst({ where: { number: { startsWith: `DEV-${year}-` } }, orderBy: { number: "desc" }, select: { number: true } });
      const number = `DEV-${year}-${String((last?.number ? Number(last.number.split("-")[2]) || 0 : 0) + 1).padStart(4, "0")}`;
      await db.quote.create({ data: { clientId, dossierId: d.id, label: `${eventKind(d.eventType).label}${guests ? ` — ${guests} invités` : ""}`, number, token: randomBytes(18).toString("base64url"), lines: JSON.stringify(lines), totalHT: t.totalHT, totalTTC: t.totalTTC, depositPercent: d.depositPercent, validUntil: new Date(Date.now() + 30 * 864e5) } });
      await db.activity.create({ data: { dossierId: d.id, userId: u.id, kind: "QUOTE", body: `Devis ${number} préparé en brouillon (${lines.length} ligne(s))` } });
    }
  }
  await syncPrestationEvent(d.id);
  if (i.automations) await runAutomations(d.id, d.status, u);
  if (i.sendPlan && cl.email) await sendPlanLink(d.id);
  // questionnaire : visible dans l'espace client et envoyé par e-mail
  const qid = str(i.questionnaireId, 40);
  if (qid && cl.email) {
    const q = await db.questionnaire.findFirst({ where: { id: qid, archived: false } });
    if (q) {
      const as = await db.questionnaireAssignment.create({ data: { token: randomBytes(18).toString("base64url"), questionnaireId: q.id, clientId, dossierId: d.id } });
      const vars = await varsForDossier(d.id);
      await sendMail({ to: cl.email, replyTo: u.email, subject: render(`${q.title} — {{prestation.type}} du {{prestation.date}}`, vars), text: render(`Bonjour {{client.nom}},\n\nMerci pour notre rendez-vous ! Pour préparer au mieux votre {{prestation.type}}, pouvez-vous compléter ce questionnaire :\n${baseUrl()}/q/${as.token}\n\nÀ très vite,\n{{responsable}}`, vars), dossierId: d.id, clientId });
      await db.activity.create({ data: { dossierId: d.id, userId: u.id, kind: "QUESTIONNAIRE", body: `Questionnaire « ${q.title} » envoyé après le rendez-vous` } });
    }
  }
  redirect(`/prestations/${d.id}?rdv=1`);
}
