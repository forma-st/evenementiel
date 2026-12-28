import { db } from "@/lib/db";
import { equipmentAvailability } from "@/lib/equipment";
import { adviseGear, autoPlan, defaultRoom } from "./advise";
import { toGear } from "./gear";
import { cleanData, cleanVisit, defaultOpts, parse, parsePhotos, useOf, type Analysis, type Gear, type StageData } from "./types";

type D = { id: string; eventType: string; guests: number | null; eventStart: Date | null; eventEnd: Date | null };

/** Parc compris par le module, avec ce qui reste libre sur le créneau de la prestation. */
export async function stageGear(d: D): Promise<Gear[]> {
  const [items, av] = await Promise.all([db.equipment.findMany({ where: { active: true }, orderBy: [{ category: "asc" }, { name: "asc" }], select: { id: true, name: true, brand: true, category: true, techRole: true, techSpl: true, techCapacity: true, techWatts: true, techDmx: true, techUnits: true } }), equipmentAvailability(d.id, d.eventStart, d.eventEnd)]);
  return items.map((e) => { const a = av.find((x) => x.id === e.id); return toGear({ ...e, stock: a?.stock ?? 0, free: a ? Math.max(0, a.stock - a.elsewhere) : 0 }); }).filter((g) => g.role !== "autre");
}

export function defaults(d: D, gear: Gear[]): StageData {
  const use = useOf(d.eventType), guests = d.guests || 100, level = guests <= 80 ? 1 : 2, room = defaultRoom(guests), opts = defaultOpts(use);
  const g = adviseGear(gear, { use, level, guests, out: false, opts, room });
  return { v: 1, use, level, guests, out: false, room, gear: g, items: autoPlan(gear, { gear: g, room, use, ch: {}, opts }), ch: {}, mood: 0, opts };
}

export async function loadStage(d: D) {
  const [gear, p] = await Promise.all([stageGear(d), db.stagePlan.findUnique({ where: { dossierId: d.id } })]);
  const def = defaults(d, gear);
  const raw = parse(p?.data) as { v?: number } | null;
  return { gear, data: raw?.v ? cleanData(raw, def) : def, visit: cleanVisit(parse(p?.visit)), photos: parsePhotos(p?.photos), analysis: (parse(p?.analysis) as Analysis | null) ?? null, rev: p?.rev ?? 0, updatedBy: p?.updatedBy ?? null, saved: !!raw?.v };
}
