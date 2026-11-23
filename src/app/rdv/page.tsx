import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { clientWhere, permsFor } from "@/lib/permissions";
import { getCompany } from "@/lib/company";
import { INTERNAL_CLIENT } from "@/lib/presta";
import { MeetingForm } from "@/components/MeetingForm";

export const metadata = { title: "Rendez-vous client" };
export const viewport = { width: "device-width", initialScale: 1, themeColor: "#102a5c" };

/** Mode rendez-vous : plein écran, pensé pour la tablette ou le téléphone face au client. */
export default async function MeetingPage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const u = await requireStaff();
  const sp = await searchParams;
  const p = await permsFor(u);
  const [clients, items, questionnaires, c] = await Promise.all([
    db.client.findMany({ where: { AND: [clientWhere(u, p), { name: { not: INTERNAL_CLIENT } }] }, select: { id: true, name: true, email: true, phone: true }, orderBy: { updatedAt: "desc" }, take: 800 }),
    db.catalogItem.findMany({ where: { active: true }, orderBy: [{ position: "asc" }, { label: "asc" }], select: { id: true, label: true, category: true, unitPrice: true, description: true, clientOption: true } }),
    db.questionnaire.findMany({ where: { archived: false }, select: { id: true, title: true }, orderBy: { title: "asc" } }),
    getCompany(),
  ]);
  return (
    <div className="mx-auto min-h-screen max-w-3xl">
      <header className="nav-navy px-4 pt-4 pb-5">
        <div className="flex items-center justify-between text-sm"><Link href="/" className="opacity-80">← Tableau de bord</Link><Link href="/prestations/nouveau" className="opacity-80">Formulaire complet</Link></div>
        <h1 className="mt-2 text-2xl font-semibold">🤝 Rendez-vous client</h1>
        <p className="text-sm opacity-80">L&apos;essentiel en quelques touches : la prestation, le devis et les envois sont préparés pour vous.</p>
      </header>
      <div className="p-4">
        <MeetingForm clients={clients} packs={items.filter((x) => x.category === "PACK")} options={items.filter((x) => x.clientOption && x.category !== "PACK")} questionnaires={questionnaires} initialClient={clients.some((x) => x.id === sp.client) ? sp.client : undefined} vatExempt={c.vatExempt} />
      </div>
    </div>
  );
}
