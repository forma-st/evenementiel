"use server";
import { db } from "@/lib/db";
import { submitLead, type LeadState } from "@/app/demande/actions";

const s = (f: FormData, k: string, max = 500) => String(f.get(k) ?? "").trim().slice(0, max);

/** Demande de séance depuis la page vitrine : devient une prestation « Demande » dans le CRM. */
export async function requestSession(_: LeadState, f: FormData): Promise<LeadState> {
  const t = s(f, "formule") ? await db.giftTemplate.findFirst({ where: { OR: [{ slug: s(f, "formule") }, { id: s(f, "formule") }] } }) : null;
  const g = new FormData();
  for (const k of ["name", "email", "phone", "date", "city", "website"]) g.set(k, s(f, k));
  g.set("eventType", "SEANCE");
  g.append("services", "PHOTO");
  g.set("source", "Page vitrine");
  if (t) g.set("budget", String(t.price));
  g.set("message", [
    t ? `Formule : ${t.title} (${t.price} €)` : "Formule : à définir ensemble",
    s(f, "place") && `Lieu souhaité : ${s(f, "place")}`,
    s(f, "who") && `Qui : ${s(f, "who", 300)}`,
    s(f, "message", 2000),
  ].filter(Boolean).join("\n"));
  return submitLead(null, g);
}
