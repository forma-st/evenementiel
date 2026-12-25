import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { deleteStored } from "@/lib/storage";
import { parsePhotos } from "./types";

/** Supprime les plans d'installation concernés et leurs photos de visite. */
export async function deleteStagePhotos(where: Prisma.StagePlanWhereInput) {
  const plans = await db.stagePlan.findMany({ where, select: { id: true, photos: true } });
  if (!plans.length) return;
  await deleteStored(plans.flatMap((p) => parsePhotos(p.photos).map((x) => x.url)));
  await db.stagePlan.deleteMany({ where: { id: { in: plans.map((p) => p.id) } } });
}
