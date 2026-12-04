import { currentUser } from "@/lib/auth";
import { buildInvoiceFiles } from "@/lib/invoices";
import { canSeeDoc } from "@/lib/entities";
import { db } from "@/lib/db";

/** PDF (Factur-X : XML intégré) ou XML seul d'une facture. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string; format: string }> }) {
  const user = await currentUser();
  if (!user) return new Response("Non autorisé", { status: 401 });
  const { id, format } = await params;
  const row = await db.invoice.findUnique({ where: { id }, select: { entityId: true, dossierId: true, clientId: true, number: true } });
  if (!row) return new Response("Introuvable", { status: 404 });
  // un client ne voit que ses factures émises ; un associé, celles de ses entités ou des prestations en commun
  if (user.role === "CLIENT" ? row.clientId !== user.clientId || !row.number : !(await canSeeDoc(user.id, row))) return new Response("Non autorisé", { status: 403 });
  const { pdf, xml, fileName } = await buildInvoiceFiles(id);
  if (format === "xml") return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Content-Disposition": `attachment; filename="${fileName}.xml"` } });
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${fileName}.pdf"` } });
}
