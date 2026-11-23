import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { Back, PageHeader } from "@/components/ui";
import { InvestBoard, type Inv } from "@/components/InvestBoard";
import { EQUIPMENT_CATEGORIES } from "@/lib/presta";

export const metadata = { title: "Investissements matériel" };
const ICONS: Record<string, string> = { SONO: "🔊", DJ: "🎛", LUMIERE: "💡", PHOTO: "📷", STRUCTURE: "🏗", AUTRE: "📦" };

export default async function InvestPage() {
  const u = await requireStaff();
  const year = new Date(new Date().getFullYear(), 0, 1);
  const [rows, parc, users, spent] = await Promise.all([
    db.investItem.findMany({ include: { offers: true }, orderBy: [{ updatedAt: "desc" }] }),
    db.equipment.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.user.findMany({ select: { id: true, name: true } }),
    db.investItem.findMany({ where: { status: "RECU", receivedAt: { gte: year } }, select: { paidPrice: true, quantity: true } }),
  ]);
  const prio = { URGENT: 0, BIENTOT: 1, PLUS_TARD: 2 } as Record<string, number>;
  const items: Inv[] = rows.sort((a, b) => (prio[a.priority] ?? 9) - (prio[b.priority] ?? 9)).map((r) => ({
    id: r.id, name: r.name, brand: r.brand, category: r.category, quantity: r.quantity, priority: r.priority, status: r.status, reason: r.reason, paidPrice: r.paidPrice, shop: r.shop,
    orderedAt: r.orderedAt?.toISOString() ?? null, receivedAt: r.receivedAt?.toISOString() ?? null, author: users.find((x) => x.id === r.createdById)?.name ?? null,
    offers: r.offers.map((o) => ({ id: o.id, shop: o.shop, url: o.url, price: o.price, used: o.used, checkedAt: o.checkedAt.toISOString() })),
  }));
  return (
    <div className="space-y-6">
      <Back href="/materiel">Matériel</Back>
      <PageHeader title="🛒 Investissements matériel" subtitle="La liste du matériel à acheter : comparez Thomann, Sonovente, Bax, Woodbrass et les autres, suivez le budget et validez la commande quand c'est le moment." />
      <InvestBoard items={items} cats={EQUIPMENT_CATEGORIES.map((c) => ({ id: c.id, label: c.label, icon: ICONS[c.id] ?? "📦" }))} parc={parc} manager={u.role === "ADMIN" || u.role === "MANAGER"} spentYear={spent.reduce((a, x) => a + (x.paidPrice ?? 0) * x.quantity, 0)} />
    </div>
  );
}
