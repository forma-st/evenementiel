import { currentUser } from "@/lib/auth";
import { permsFor } from "@/lib/permissions";
import { buildQuotePdf } from "@/lib/quotePdf";
import { canSeeDoc } from "@/lib/entities";
import { db } from "@/lib/db";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user || user.role === "CLIENT" || !(await permsFor(user)).canViewQuotes) return new Response("Non autorisé", { status: 401 });
  const { id } = await params;
  // finances privées entre associés : même règle que la page du devis
  const q = await db.quote.findUnique({ where: { id }, select: { entityId: true, dossierId: true } });
  if (!q) return new Response("Introuvable", { status: 404 });
  if (!(await canSeeDoc(user.id, q))) return new Response("Non autorisé", { status: 403 });
  const { pdf, fileName } = await buildQuotePdf(id);
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${fileName}"` } });
}
