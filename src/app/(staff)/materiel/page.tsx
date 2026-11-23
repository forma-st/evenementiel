import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { EQUIPMENT_CATEGORIES, eventKind } from "@/lib/presta";
import { startOfDay, addDays } from "@/lib/tasks";
import { HOLDING_STATUSES } from "@/lib/equipment";
import { EquipmentBoard, type BoardItem } from "@/components/EquipmentBoard";
import { gearTracking } from "@/lib/gearTracking";
import { GearTracking } from "@/components/GearTracking";
import { Fold } from "@/components/Fold";
import { GearRequestsPanel, type GearReqView } from "@/components/GearRequestsPanel";
import { deleteEquipment, saveEquipment } from "../catalogue/actions";

export const metadata = { title: "Matériel" };

const PERIODS = [[30, "30 jours"], [90, "3 mois"], [180, "6 mois"], [365, "1 an"]] as const;
const ICONS: Record<string, string> = { SONO: "🔊", DJ: "🎛", LUMIERE: "💡", PHOTO: "📷", STRUCTURE: "🏗", AUTRE: "📦" };

export default async function EquipmentPage({ searchParams }: { searchParams: Promise<{ jours?: string }> }) {
  const me = await requireStaff();
  const decider = me.role === "ADMIN" || me.role === "MANAGER";
  const sp = await searchParams;
  const days = PERIODS.some(([n]) => String(n) === sp.jours) ? Number(sp.jours) : 90;
  const from = startOfDay();
  const [items, track] = await Promise.all([db.equipment.findMany({
    where: { active: true },
    orderBy: [{ category: "asc" }, { name: "asc" }],
    include: {
      bookings: {
        where: { dossier: { status: { in: HOLDING_STATUSES }, eventEnd: { gte: from }, eventStart: { lt: addDays(from, days) } } },
        include: { dossier: { select: { id: true, reference: true, title: true, status: true, eventType: true, eventStart: true, eventEnd: true, venueCity: true, venueName: true, client: { select: { name: true } } } } },
      },
    },
  }), gearTracking(14)]);
  const reqs = decider ? await db.gearRequest.findMany({ where: { status: "DEMANDE" }, orderBy: { createdAt: "asc" } }) : [];
  const [reqUsers, reqDossiers] = await Promise.all([db.user.findMany({ where: { id: { in: reqs.map((r) => r.requesterId) } }, select: { id: true, name: true } }), db.dossier.findMany({ where: { id: { in: reqs.map((r) => r.dossierId).filter((x): x is string => !!x) } }, select: { id: true, title: true } })]);
  const reqView: GearReqView[] = reqs.map((r) => ({ id: r.id, requester: reqUsers.find((x) => x.id === r.requesterId)?.name ?? "?", purpose: r.purpose, dossier: reqDossiers.find((x) => x.id === r.dossierId)?.title ?? null, when: `du ${r.startDate.split("-").reverse().join("/")} ${r.startTime} au ${r.endDate.split("-").reverse().join("/")} ${r.endTime}`, items: (JSON.parse(r.items) as { id: string; qty: number }[]).map((i) => `${i.qty} × ${items.find((e) => e.id === i.id)?.name ?? "?"}`).join(", "), notes: r.notes }));
  const data: BoardItem[] = items.map((i) => ({
    id: i.id, name: i.name, brand: i.brand, auto: { services: i.autoServices, types: i.autoTypes, base: i.autoBase, perGuests: i.autoPerGuests, max: i.autoMax, keywords: i.autoKeywords }, category: i.category, quantity: i.quantity, outOfService: i.outOfService, notes: i.notes, dailyRate: i.dailyRate, replacementValue: i.replacementValue,
    bookings: i.bookings
      .map((b) => ({
        dossierId: b.dossier.id, reference: b.dossier.reference, title: b.dossier.title, status: b.dossier.status, icon: eventKind(b.dossier.eventType).icon,
        start: b.dossier.eventStart!.toISOString(), end: (b.dossier.eventEnd ?? b.dossier.eventStart!).toISOString(),
        city: b.dossier.venueCity, venue: b.dossier.venueName, client: b.dossier.client.name, quantity: b.quantity,
      }))
      .sort((a, b) => a.start.localeCompare(b.start)),
  }));
  return (
    <EquipmentBoard
      items={data}
      cats={EQUIPMENT_CATEGORIES.map((c) => ({ id: c.id, label: c.label, icon: ICONS[c.id] ?? "📦" }))}
      days={days}
      periods={PERIODS}
      save={saveEquipment}
      remove={deleteEquipment}
      top={<>
        {reqView.length > 0 && <div id="demandes" className="scroll-mt-6"><Fold id="gear-requests" defaultOpen title={<>📨 Demandes de matériel <span className="ml-1 badge bg-amber-100 text-amber-800">{reqView.length}</span></>} summary="à valider"><GearRequestsPanel rows={reqView} /></Fold></div>}
        <GearTracking toPrepare={track.toPrepare} out={track.out} horizon={14} />
      </>}
    />
  );
}
