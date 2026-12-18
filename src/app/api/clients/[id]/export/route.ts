import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { clientWhere, permsFor } from "@/lib/permissions";
import { exportClientData } from "@/lib/rgpd";

/** RGPD : toutes les données d'un client en JSON (à transmettre sur demande de la personne). */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await currentUser();
  if (!u || u.role === "CLIENT") return new Response("Non autorisé", { status: 401 });
  const { id } = await params;
  const p = await permsFor(u);
  if (!(await db.client.count({ where: { id, ...clientWhere(u, p) } }))) return new Response("Introuvable", { status: 404 });
  const data = await exportClientData(id);
  if (!data) return new Response("Introuvable", { status: 404 });
  const slug = data.client.nom.normalize("NFD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase().slice(0, 40) || "client";
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="donnees-${slug}-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
