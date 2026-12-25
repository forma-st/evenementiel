import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { dossierWhere, permsFor } from "@/lib/permissions";
import { date } from "@/lib/format";
import { eventKind } from "@/lib/presta";
import { startOfDay } from "@/lib/tasks";
import { LOOKS } from "@/lib/stage/looks";
import { cleanData, parse, useOf, type StageData } from "@/lib/stage/types";
import { SceneView } from "@/components/stage/SceneView";
import { Empty, PageHeader } from "@/components/ui";

export const metadata = { title: "Installation" };

/** Prestations à venir : où en est l'installation de chacune. */
export default async function InstallationsPage() {
  const me = await requireStaff();
  const p = await permsFor(me);
  const rows = await db.dossier.findMany({
    where: { AND: [dossierWhere(me, p), { eventType: { notIn: ["LOCATION", "PRET", "SEANCE"] }, status: { notIn: ["PERDU", "CLOTURE", "REALISE"] }, OR: [{ eventStart: null }, { eventStart: { gte: startOfDay() } }] }] },
    orderBy: { eventStart: { sort: "asc", nulls: "last" } }, take: 60,
    select: { id: true, title: true, eventType: true, guests: true, eventStart: true, venueName: true, venueCity: true, stagePlan: { select: { data: true, updatedBy: true } } },
  });
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Installation" subtitle="Formule, visite du lieu, plan de scène et de feux, branchements et réglages, prestation par prestation." />
      {rows.length === 0 ? <Empty>Aucune prestation à venir. Créez-en une pour préparer son installation.</Empty> : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((d) => {
            const raw = parse(d.stagePlan?.data) as StageData | null;
            const use = raw?.use ?? useOf(d.eventType);
            const s = raw?.v ? cleanData(raw, { ...raw }) : null;
            return (
              <li key={d.id}>
                <Link href={`/prestations/${d.id}/installation`} className="card block h-full overflow-hidden focus-visible:ring-2 focus-visible:ring-link-500">
                  {s ? <SceneView items={s.items} room={s.room} look={LOOKS[use][Math.min(s.mood, LOOKS[use].length - 1)]} crowd={s.guests} className="block aspect-video w-full" /> : <div className="flex aspect-video items-center justify-center bg-[#0b1020] text-sm text-[#a9b6da]">Plan à préparer</div>}
                  <div className="p-4"><div className="font-semibold">{eventKind(d.eventType).icon} {d.title}</div><div className="mt-1 text-sm text-slate-600">{[d.eventStart ? date(d.eventStart) : "Date à définir", d.guests ? `${d.guests} pers.` : null, d.venueName ?? d.venueCity].filter(Boolean).join(", ")}</div>{d.stagePlan?.updatedBy && <div className="mt-1 text-xs text-slate-500">Modifié par {d.stagePlan.updatedBy}</div>}</div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
