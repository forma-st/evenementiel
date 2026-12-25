import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/security";
import { techAccess } from "@/lib/sonoAccess";

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** Assistant technique : enregistre l'état de la prestation, ou réserve le matériel choisi (?reserver=1). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = await techAccess(id);
  if (!a) return bad("Prestation introuvable ou accès refusé.", 404);
  const lim = await rateLimit(`tech:${a.u.id}`, 600, 60 * 60e3);
  if (!lim.ok) return bad("Trop d'enregistrements, réessayez dans un instant.", 429);
  const raw = await req.text();
  if (raw.length > 200_000) return bad("Données trop volumineuses.", 413);
  let body: { state?: unknown; at?: number; items?: Record<string, number> };
  try { body = JSON.parse(raw); } catch { return bad("Données invalides."); }

  if (new URL(req.url).searchParams.get("reserver") === "1") {
    const items = Object.entries(body.items ?? {}).filter(([k, q]) => typeof k === "string" && Number.isInteger(q) && q > 0 && q < 1000);
    if (!items.length) return bad("Aucun matériel du parc à réserver.");
    const eq = await db.equipment.findMany({ where: { id: { in: items.map(([k]) => k) }, active: true }, select: { id: true, name: true } });
    const existing = await db.dossierEquipment.findMany({ where: { dossierId: id }, select: { equipmentId: true, quantity: true } });
    let added = 0;
    for (const e of eq) {
      const want = items.find(([k]) => k === e.id)![1];
      const cur = existing.find((x) => x.equipmentId === e.id)?.quantity ?? 0;
      if (want <= cur) continue;
      await db.dossierEquipment.upsert({ where: { dossierId_equipmentId: { dossierId: id, equipmentId: e.id } }, create: { dossierId: id, equipmentId: e.id, quantity: want }, update: { quantity: want } });
      added++;
    }
    if (added) await db.activity.create({ data: { dossierId: id, userId: a.u.id, kind: "NOTE", body: `🔊 Matériel réservé depuis l'assistant technique (${added} article${added > 1 ? "s" : ""})` } });
    return NextResponse.json({ ok: true, message: added ? `${added} article${added > 1 ? "s" : ""} ajouté${added > 1 ? "s" : ""} ou augmenté${added > 1 ? "s" : ""} sur la prestation.` : "Tout ce matériel était déjà réservé." });
  }

  if (!body.state || typeof body.state !== "object" || Array.isArray(body.state)) return bad("État invalide.");
  const at = typeof body.at === "number" && body.at > 0 ? new Date(Math.min(body.at, Date.now() + 60e3)) : new Date();
  // le plus récent gagne : un appareil resté hors ligne n'écrase pas un enregistrement plus récent
  const upd = await db.dossier.updateMany({ where: { id, OR: [{ techSavedAt: null }, { techSavedAt: { lte: at } }] }, data: { techState: JSON.stringify(body.state), techSavedAt: at } });
  return NextResponse.json({ ok: true, kept: upd.count === 0 });
}
