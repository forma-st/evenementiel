import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { assertDossierVisible, permsFor } from "@/lib/permissions";
import { canSeeFinance } from "@/lib/entities";
import { date } from "@/lib/format";
import { eventKind, isGearOnly } from "@/lib/presta";
import { assistantReady } from "@/lib/assistant/agent";
import { onVercelWithoutBlob } from "@/lib/storage";
import { loadStage } from "@/lib/stage/load";
import { Back } from "@/components/ui";
import { InstallationApp } from "@/components/stage/InstallationApp";

export const metadata = { title: "Installation" };

export default async function InstallationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireStaff();
  const [, perms] = await Promise.all([assertDossierVisible(me, id), permsFor(me)]);
  const d = await db.dossier.findUnique({ where: { id }, select: { id: true, title: true, eventType: true, guests: true, eventStart: true, eventEnd: true, venueName: true, venueCity: true, entityId: true, shared: true, equipment: { select: { equipmentId: true, quantity: true } } } });
  if (!d || isGearOnly(d.eventType)) notFound();
  const [s, catalog, fin] = await Promise.all([
    loadStage(d),
    perms.canViewQuotes ? db.catalogItem.findMany({ where: { active: true }, orderBy: [{ position: "asc" }], select: { id: true, category: true, label: true, unitPrice: true } }) : [],
    canSeeFinance(me, d),
  ]);
  return (
    <div className="mx-auto max-w-6xl">
      <Back href={`/prestations/${id}`}>{d.title}</Back>
      <InstallationApp
        id={id} title={`${eventKind(d.eventType).icon} ${d.title}`}
        subtitle={[d.eventStart ? date(d.eventStart) : "Date à définir", d.venueName, d.venueCity].filter(Boolean).join(", ")}
        {...s}
        catalog={catalog} eventType={d.eventType}
        canQuote={perms.canCreateQuotes && fin} ai={assistantReady()} canUpload={!onVercelWithoutBlob()}
        reserved={Object.fromEntries(d.equipment.map((e) => [e.equipmentId, e.quantity]))}
      />
    </div>
  );
}
