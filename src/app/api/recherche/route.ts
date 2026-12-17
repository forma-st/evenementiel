import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { clientWhere, dossierWhere, permsFor } from "@/lib/permissions";
import { financeWhere, invoiceWhere } from "@/lib/entities";
import { date, eur } from "@/lib/format";

export type SearchHit = { group: string; label: string; sub?: string; href: string };

const ci = (q: string) => ({ contains: q, mode: "insensitive" as const });

/** Recherche globale (palette Ctrl+K) : uniquement ce que l'utilisateur a le droit de voir. */
export async function GET(req: Request) {
  const u = await currentUser();
  if (!u || u.role === "CLIENT") return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return NextResponse.json({ hits: [] });
  const p = await permsFor(u);
  const digits = q.replace(/\D/g, "");

  const clientQ: Prisma.ClientWhereInput = {
    AND: [clientWhere(u, p), { OR: [{ name: ci(q) }, { email: ci(q) }, { city: ci(q) }, ...(digits.length >= 4 ? [{ phone: { contains: digits } }] : []), { contacts: { some: { OR: [{ firstName: ci(q) }, { lastName: ci(q) }, { email: ci(q) }] } } }] }],
  };
  const dossierQ: Prisma.DossierWhereInput = {
    AND: [dossierWhere(u, p), { client: clientWhere(u, p) }, { OR: [{ title: ci(q) }, { reference: ci(q) }, { venueName: ci(q) }, { venueCity: ci(q) }, { client: { name: ci(q) } }] }],
  };

  const [clients, dossiers, quotes, invoices] = await Promise.all([
    db.client.findMany({ where: clientQ, select: { id: true, name: true, city: true, email: true }, orderBy: { updatedAt: "desc" }, take: 5 }),
    db.dossier.findMany({ where: dossierQ, select: { id: true, title: true, reference: true, eventStart: true, client: { select: { name: true } } }, orderBy: { updatedAt: "desc" }, take: 6 }),
    p.canViewQuotes
      ? db.quote.findMany({ where: { AND: [await financeWhere(u), { client: clientWhere(u, p) }, { OR: [{ number: ci(q) }, { label: ci(q) }, { client: { name: ci(q) } }] }] }, select: { id: true, number: true, label: true, totalHT: true, client: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 4 })
      : [],
    p.canViewQuotes
      ? db.invoice.findMany({ where: { AND: [await invoiceWhere(u), { client: clientWhere(u, p) }, { OR: [{ number: ci(q) }, { label: ci(q) }, { client: { name: ci(q) } }] }] }, select: { id: true, number: true, label: true, totalTTC: true, client: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 4 })
      : [],
  ]);

  const hits: SearchHit[] = [
    ...dossiers.map((d) => ({ group: "Prestations", label: d.title, sub: [d.reference, d.client.name, d.eventStart && date(d.eventStart)].filter(Boolean).join(" · "), href: `/prestations/${d.id}` })),
    ...clients.map((c) => ({ group: "Clients", label: c.name, sub: [c.city, c.email].filter(Boolean).join(" · "), href: `/clients/${c.id}` })),
    ...quotes.map((x) => ({ group: "Devis", label: `${x.number ?? "Brouillon"} — ${x.label}`, sub: `${x.client.name} · ${eur(x.totalHT)} HT`, href: `/devis/${x.id}` })),
    ...invoices.map((x) => ({ group: "Factures", label: `${x.number ?? "Brouillon"} — ${x.label}`, sub: `${x.client.name} · ${eur(x.totalTTC)} TTC`, href: `/factures/${x.id}` })),
  ];
  return NextResponse.json({ hits }, { headers: { "Cache-Control": "no-store" } });
}
