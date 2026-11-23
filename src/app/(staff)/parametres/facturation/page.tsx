import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { primaryEntity } from "@/lib/entities";
import { getCompany } from "@/lib/company";
import { Card } from "@/components/ui";
import { BillingForm } from "@/components/BillingForm";

export const metadata = { title: "Ma facturation" };

/** Chaque associé indépendant facture sous son propre nom : SIRET, IBAN, numérotation, comptabilité. */
export default async function MyBilling({ searchParams }: { searchParams: Promise<{ compta?: string }> }) {
  const u = await requireStaff();
  const sp = await searchParams;
  const prim = await primaryEntity();
  if (prim.ownerId === u.id) {
    const c = await getCompany();
    return (
      <Card title="Ma facturation">
        <p className="text-sm text-slate-600">Vous facturez sous l&apos;entreprise principale <b>{c.name}</b>{c.siret ? ` (SIRET ${c.siret})` : ""}. Ses coordonnées, son IBAN et son logo se règlent dans <Link href="/parametres/entreprise" className="text-link-600 hover:underline">Paramètres › Entreprise</Link>.</p>
        <p className="mt-2 text-sm text-slate-600">Chaque associé indépendant crée sa propre fiche ici, avec son compte : ses devis, ses factures, son URSSAF et ses exports restent séparés des vôtres. Sur une prestation, « Facturé par » indique qui facture ; « prestation en commun » rend les documents visibles par les deux.</p>
      </Card>
    );
  }
  const me = await db.billingEntity.findUnique({ where: { ownerId: u.id } });
  const profile = me ? (() => { try { return JSON.parse(me.profile); } catch { return {}; } })() : { vatExempt: true };
  const locked = me ? (await db.invoice.count({ where: { entityId: me.id, number: { not: null } } })) > 0 : false;
  const initials = u.name.split(/\s+/).map((x) => x[0]).join("").toUpperCase().slice(0, 3);
  return (
    <div className="space-y-4">
      {sp.compta && !me && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">Pour accéder à votre comptabilité, créez d&apos;abord votre fiche de facturation.</p>}
      <p className="text-sm text-slate-600">Vous êtes indépendant : vos devis et factures sortent à votre nom, avec votre numérotation, et votre comptabilité (CA, URSSAF, exports) est séparée. Le planning, les clients et le matériel restent communs à l&apos;équipe.</p>
      <BillingForm profile={profile} code={me?.code ?? initials} logo={me?.logo ?? null} locked={locked} />
    </div>
  );
}
