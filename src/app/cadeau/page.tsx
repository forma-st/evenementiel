import { Logo } from "@/components/Logo";
import { db } from "@/lib/db";
import { getCompany } from "@/lib/company";
import { isStripeConfigured } from "@/lib/stripe";
import { BuyForm } from "./BuyForm";
import { getPayLink } from "@/lib/gifts";

export const metadata = { title: "Offrir un bon cadeau" };
export const dynamic = "force-dynamic";

/** Boutique de bons cadeaux (lien ou iframe sur votre site : /cadeau). */
export default async function GiftShop({ searchParams }: { searchParams: Promise<{ m?: string; de?: string; mail?: string; tel?: string; pour?: string }> }) {
  const sp = await searchParams;
  const cut = (v?: string, n = 120) => (v ? v.slice(0, n) : "");
  const [c, templates] = await Promise.all([getCompany(), db.giftTemplate.findMany({ where: { active: true }, orderBy: [{ position: "asc" }, { price: "asc" }] })]);
  return (
    <div className="min-h-screen px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 flex justify-center"><Logo className="h-12" /></div>
        <div className="card p-6 sm:p-8">
          <h1 className="text-2xl font-semibold">Offrir un bon cadeau</h1>
          <p className="mt-1 mb-8 text-sm text-slate-500">Une séance à vivre, au moment choisi par la personne gâtée : elle réserve son créneau en ligne avec le code du bon.</p>
          {templates.length ? <BuyForm templates={templates.map((t) => ({ id: t.id, title: t.title, description: t.description, price: t.price, emoji: t.emoji, color: t.color, durationMin: t.durationMin, sessions: t.sessions, validityMonths: t.validityMonths, includes: t.includes }))} card={isStripeConfigured()} iban={c.iban} payLink={!!(await getPayLink())} initial={templates.find((t) => t.id === sp.m || (t.slug && t.slug === sp.m))?.id} prefill={{ buyerName: cut(sp.de), buyerEmail: cut(sp.mail, 160), buyerPhone: cut(sp.tel, 30), recipientName: cut(sp.pour) }} /> : <p className="text-sm text-slate-500">Aucun bon cadeau n&apos;est proposé pour le moment.</p>}
        </div>
        <p className="mt-4 text-center text-sm text-slate-500">Vous avez reçu un bon ? <a href="/bon" className="font-medium text-link-600 hover:underline">Réservez votre séance</a></p>
        <p className="mt-2 text-center text-xs text-slate-400">{[c.name, c.phone, c.email].filter(Boolean).join(" · ")}</p>
      </div>
    </div>
  );
}
