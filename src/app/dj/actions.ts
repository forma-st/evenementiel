"use server";
import { db } from "@/lib/db";
import { submitLead, type LeadState } from "@/app/demande/actions";

const s = (f: FormData, k: string, max = 500) => String(f.get(k) ?? "").trim().slice(0, max);
const KINDS = ["MARIAGE", "ENTREPRISE", "ANNIVERSAIRE", "SOIREE", "BAPTEME", "GALA", "CONCERT", "AUTRE"];
const SERVICES = ["DJ", "SONO", "LUMIERE", "PHOTOBOOTH", "VIDEO", "PHOTO"];

/** Demande de devis depuis la page DJ : devient une prestation « Demande » dans le CRM. */
export async function requestEvent(_: LeadState, f: FormData): Promise<LeadState> {
  const pack = s(f, "pack") ? await db.catalogItem.findFirst({ where: { id: s(f, "pack"), active: true } }) : null;
  const g = new FormData();
  for (const k of ["name", "email", "phone", "date", "city", "venue", "guests", "website"]) g.set(k, s(f, k));
  g.set("eventType", KINDS.includes(s(f, "eventType")) ? s(f, "eventType") : "AUTRE");
  const services = f.getAll("services").map(String).filter((x) => SERVICES.includes(x));
  for (const x of services.length ? services : ["DJ", "SONO"]) g.append("services", x);
  g.set("source", "Page DJ");
  if (pack) g.set("budget", String(pack.unitPrice));
  g.set("message", [pack ? `Formule : ${pack.label} (${pack.unitPrice} €)` : "Formule : à définir ensemble", s(f, "message", 2000)].filter(Boolean).join("\n"));
  return submitLead(null, g);
}
