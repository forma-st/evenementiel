import { requireStaff } from "@/lib/auth";
import { pagePerm } from "@/lib/permissions";
import { db } from "@/lib/db";
import { getCompany } from "@/lib/company";
import { getEntity } from "@/lib/entities";
import { pickPack } from "@/lib/packs";
import { quoteFormData } from "@/lib/quoteForm";
import { QuoteEditor } from "@/components/QuoteEditor";
import { Back, PageHeader } from "@/components/ui";
import { saveQuote } from "../actions";

export const metadata = { title: "Nouveau devis" };

export default async function NewQuote({ searchParams }: { searchParams: Promise<{ clientId?: string; dossierId?: string }> }) {
  const u = await requireStaff();
  await pagePerm(u, "canCreateQuotes");
  const sp = await searchParams;
  const [data, company] = await Promise.all([quoteFormData(u.id), getCompany()]);
  let clientId = sp.clientId;
  const d = sp.dossierId ? await db.dossier.findUnique({ where: { id: sp.dossierId }, select: { clientId: true, eventType: true, guests: true, entityId: true } }) : null;
  if (d && !clientId) clientId = d.clientId;
  // formule du catalogue proposée d'après le type d'événement et le nombre d'invités
  const packs = await db.catalogItem.findMany({ where: { active: true, category: "PACK" }, orderBy: { position: "asc" } });
  const pack = d ? pickPack(packs, d.eventType, d.guests ?? 0) : null;
  const vat = (await getEntity(d?.entityId ?? null)).vatExempt;
  const lines = pack ? [{ label: pack.label, description: pack.description ?? "", quantity: 1, unitPrice: pack.unitPrice, vatRate: vat ? 0 : pack.vatRate, unit: pack.unit }] : undefined;
  return (
    <div className="max-w-5xl">
      <Back href="/devis">Devis</Back>
      <PageHeader title="Nouveau devis" subtitle={pack ? <>Formule proposée d&apos;après la prestation : <b>{pack.label}</b>. Ajoutez les options depuis le catalogue.</> : "Composez le devis à partir du catalogue : numéro, PDF et lien d'acceptation en ligne sont générés automatiquement."} />
      <QuoteEditor action={saveQuote.bind(null, null)} {...data} vatExempt={company.vatExempt} initial={{ clientId, dossierId: sp.dossierId, lines, isNew: true }} />
    </div>
  );
}
