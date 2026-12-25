import { db } from "./db";
import { currentUser } from "./auth";
import { dossierWhere, permsFor } from "./permissions";

/** Membre de l'équipe qui voit la prestation (null sinon). */
export async function techAccess(dossierId: string) {
  const u = await currentUser();
  if (!u || u.role === "CLIENT") return null;
  const p = await permsFor(u);
  const d = await db.dossier.findFirst({
    where: { id: dossierId, ...dossierWhere(u, p) },
    select: { id: true, title: true, reference: true, eventType: true, eventStart: true, guests: true, services: true, techState: true, techSavedAt: true },
  });
  return d ? { u, d } : null;
}
