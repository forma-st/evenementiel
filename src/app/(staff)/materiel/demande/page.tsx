import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { dossierWhere, permsFor } from "@/lib/permissions";
import { parisParts } from "@/lib/format";
import { Back, PageHeader } from "@/components/ui";
import { GearRequestForm } from "@/components/GearRequestForm";

export const metadata = { title: "Demander du matériel" };
const hm = (d: Date) => { const p = parisParts(d); return `${String(p.h).padStart(2, "0")}:${String(p.min).padStart(2, "0")}`; };
const ST: Record<string, [string, string]> = { DEMANDE: ["En attente", "bg-amber-100 text-amber-800"], ACCEPTEE: ["Acceptée", "bg-emerald-100 text-emerald-700"], REFUSEE: ["Refusée", "bg-slate-100 text-slate-600"] };

export default async function GearRequestPage({ searchParams }: { searchParams: Promise<{ envoye?: string }> }) {
  const u = await requireStaff();
  const sp = await searchParams;
  const p = await permsFor(u);
  const [dossiers, mine, eq] = await Promise.all([
    db.dossier.findMany({ where: { AND: [dossierWhere(u, p), { status: { in: ["OPTION", "CONFIRME"] }, eventStart: { gte: new Date(Date.now() - 864e5) } }] }, orderBy: { eventStart: "asc" }, take: 60, select: { id: true, reference: true, title: true, eventStart: true, eventEnd: true } }),
    db.gearRequest.findMany({ where: { requesterId: u.id }, orderBy: { createdAt: "desc" }, take: 10 }),
    db.equipment.findMany({ select: { id: true, name: true } }),
  ]);
  const fmt = (d: Date) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" }).format(d);
  return (
    <div className="max-w-3xl space-y-6">
      <Back href="/materiel">Matériel</Back>
      <PageHeader title="📨 Demander du matériel" subtitle="Votre demande part aux responsables : une fois acceptée, le matériel est réservé et ajouté à la liste de préparation." />
      {sp.envoye && <p className="rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-800 ring-1 ring-emerald-200">✅ Demande envoyée ! Vous serez prévenu dès qu&apos;elle est traitée.</p>}
      <GearRequestForm dossiers={dossiers.map((d) => ({ id: d.id, label: `${d.eventStart ? fmt(d.eventStart) : "?"} · ${d.title} (${d.reference})`, date: d.eventStart ? parisParts(d.eventStart).key : null, start: d.eventStart ? hm(d.eventStart) : null, endDate: d.eventEnd ? parisParts(d.eventEnd).key : null, end: d.eventEnd ? hm(d.eventEnd) : null }))} />
      {mine.length > 0 && (
        <section className="card overflow-hidden">
          <h2 className="border-b border-slate-100 px-5 py-3 font-semibold">Mes demandes</h2>
          <ul className="divide-y divide-slate-100 text-sm">
            {mine.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-2.5">
                <span className="min-w-0 flex-1"><b>{r.purpose ?? "Pour une prestation"}</b> · {r.startDate.split("-").reverse().join("/")} <span className="block text-xs text-slate-500">{(JSON.parse(r.items) as { id: string; qty: number }[]).map((i) => `${i.qty} × ${eq.find((e) => e.id === i.id)?.name ?? "?"}`).join(", ")}{r.answer ? ` · « ${r.answer} »` : ""}</span></span>
                <span className={`badge ${ST[r.status][1]}`}>{ST[r.status][0]}</span>
                {r.resultDossierId && <Link href={`/preparer/${r.resultDossierId}`} className="text-xs text-link-600 hover:underline">Préparation</Link>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
