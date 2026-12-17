"use server";
import { db } from "@/lib/db";
import { rateLimit, requestInfo } from "@/lib/security";
import { fromParis } from "@/lib/format";
import { computeGear } from "@/lib/gearSuggest";
import { rentalDays } from "@/lib/rental";
import { nextReference } from "@/lib/reference";
import { syncPrestationEvent } from "@/lib/prestaSync";
import { runAutomations } from "@/lib/automations";
import { notify } from "@/lib/notify";

export type RentalAnswers = { event: string; guests: number; outdoor: boolean; needs: string[]; startDate: string; startTime: string; endDate: string; endTime: string; delivery: boolean };
const NEEDS: Record<string, { services: string[]; text: string; label: string }> = {
  ambiance: { services: ["SONO"], text: "", label: "Musique d'ambiance" },
  danse: { services: ["SONO", "DJ"], text: "", label: "Soirée dansante" },
  micro: { services: [], text: "micro discours", label: "Discours / micro" },
  lumiere: { services: ["LUMIERE"], text: "", label: "Lumières dansantes" },
  effets: { services: [], text: "fumée", label: "Effet fumée" },
  mix: { services: ["DJ"], text: "", label: "Je mixe moi-même" },
  photobooth: { services: ["PHOTOBOOTH"], text: "photobooth", label: "Photobooth" },
};
const day = /^\d{4}-\d{2}-\d{2}$/, hm = /^\d{2}:\d{2}$/;

function clean(a: RentalAnswers) {
  const needs = (Array.isArray(a.needs) ? a.needs : []).filter((n) => n in NEEDS).slice(0, 10);
  const guests = Math.max(0, Math.min(2000, Math.round(Number(a.guests) || 0)));
  const ok = day.test(a.startDate) && day.test(a.endDate) && hm.test(a.startTime) && hm.test(a.endTime);
  const start = ok ? fromParis(a.startDate, a.startTime) : null;
  let end = ok ? fromParis(a.endDate, a.endTime) : null;
  if (start && end && end <= start) end = new Date(start.getTime() + 864e5);
  return { needs, guests, start, end, event: ["ANNIVERSAIRE", "MARIAGE", "SOIREE", "ENTREPRISE", "AUTRE"].includes(a.event) ? a.event : "AUTRE", outdoor: !!a.outdoor, delivery: !!a.delivery };
}

async function recommend(a: RentalAnswers) {
  const c = clean(a);
  // la danse « à fond » : sonorisation dimensionnée sur le nombre d'invités ; l'ambiance seule reste légère
  const services = [...new Set(c.needs.flatMap((n) => NEEDS[n].services))].filter((s) => s !== "DJ" || c.needs.includes("mix"));
  const text = c.needs.map((n) => NEEDS[n].text).join(" ");
  const guests = c.needs.includes("danse") ? c.guests : Math.round(c.guests / 2);
  const list = services.length || text.trim() ? await computeGear({ eventType: "LOCATION", services, guests, text, start: c.start, end: c.end }) : [];
  const days = rentalDays(c.start, c.end);
  const items = list.filter((x) => x.wanted > 0).map((x) => ({ id: x.id, name: x.name, qty: x.wanted, ok: x.available >= x.wanted, price: x.dailyRate != null ? x.dailyRate * x.wanted * days : null }));
  const priced = items.filter((i) => i.price != null);
  return { c, days, items, total: priced.reduce((s, i) => s + i.price!, 0), complete: priced.length === items.length };
}

/** Estimation en direct (publique, limitée en fréquence). Le stock exact n'est pas dévoilé. */
export async function estimateRental(a: RentalAnswers) {
  const lim = await rateLimit(`rent-est:${(await requestInfo()).ip}`, 120, 60 * 60e3);
  if (!lim.ok) return { items: [], total: 0, days: 1, complete: false };
  const r = await recommend(a);
  return { items: r.items.map(({ name, qty, ok, price }) => ({ name, qty, ok, price })), total: r.total, days: r.days, complete: r.complete };
}

/** Envoi : client + demande de location (matériel proposé, non bloqué tant que ce n'est pas confirmé) + accusé de réception. */
export async function submitRental(a: RentalAnswers, contact: { name: string; email: string; phone: string; address: string; message: string; website?: string }) {
  if (contact.website) return { ok: true };
  const { ip } = await requestInfo();
  const lim = await rateLimit(`rent:${ip}`, 5, 60 * 60e3);
  const limAll = await rateLimit("rent:all", 100, 24 * 60 * 60e3);
  if (!lim.ok || !limAll.ok) return { error: "Vous avez déjà envoyé plusieurs demandes : nous revenons vers vous rapidement." };
  const name = String(contact.name ?? "").trim().slice(0, 120), email = String(contact.email ?? "").trim().toLowerCase().slice(0, 200);
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) return { error: "Indiquez votre nom et une adresse e-mail valide." };
  const r = await recommend(a);
  if (!r.c.start) return { error: "Indiquez les dates de retrait et de retour." };
  const actor = await db.user.findFirst({ where: { role: "ADMIN", active: true }, orderBy: { createdAt: "asc" } });
  if (!actor) return { error: "Service indisponible." };
  let client = await db.client.findFirst({ where: { email: { equals: email, mode: "insensitive" } } });
  if (!client) client = await db.client.create({ data: { type: "INDIVIDUAL", name, email, phone: String(contact.phone ?? "").slice(0, 40) || null, notes: "Créé depuis le formulaire de location en ligne." } });
  const summary = [
    `Événement : ${r.c.event.toLowerCase()}, ${r.c.guests} personnes, ${r.c.outdoor ? "en extérieur" : "en intérieur"}`,
    `Besoins : ${r.c.needs.map((n) => NEEDS[n].label).join(", ") || "à préciser"}`,
    `${r.c.delivery ? `Livraison souhaitée : ${String(contact.address ?? "").slice(0, 300) || "adresse à préciser"}` : "Retrait sur place"}`,
    r.items.length ? `Matériel proposé : ${r.items.map((i) => `${i.qty} × ${i.name}`).join(", ")}${r.complete && r.total ? ` (estimation ${r.total} € pour ${r.days} jour(s))` : ""}` : "",
    String(contact.message ?? "").trim().slice(0, 2000),
  ].filter(Boolean).join("\n");
  const d = await db.dossier.create({
    data: {
      reference: await nextReference(), title: `Location de matériel — ${name}`, clientId: client.id, status: "DEMANDE", eventType: "LOCATION",
      eventStart: r.c.start, eventEnd: r.c.end, guests: r.c.guests || null, source: "Formulaire de location", description: summary, amount: r.complete && r.total ? r.total : null,
      venueAddress: r.c.delivery ? String(contact.address ?? "").slice(0, 300) || null : null, assigneeId: client.ownerId ?? null,
      equipment: r.items.length ? { create: r.items.map((i) => ({ equipmentId: i.id, quantity: i.qty })) } : undefined,
    },
  });
  await db.activity.create({ data: { dossierId: d.id, kind: "STATUS", body: "📥 Demande de location reçue depuis le formulaire en ligne (matériel proposé automatiquement)" } });
  await syncPrestationEvent(d.id);
  if ((await rateLimit(`lead-mail:${email}`, 2, 24 * 60 * 60e3)).ok) await runAutomations(d.id, "DEMANDE", actor);
  const managers = await db.user.findMany({ where: { role: { in: ["ADMIN", "MANAGER"] }, active: true }, select: { id: true } });
  await notify(managers.map((m) => m.id), { type: "SYSTEM", title: `📥 Demande de location : ${name}`, body: `${r.items.length} matériel(s) proposé(s)`, link: `/prestations/${d.id}` });
  return { ok: true };
}
