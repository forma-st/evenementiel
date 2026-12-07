import Link from "next/link";
import { notFound } from "next/navigation";
import { Logo } from "@/components/Logo";
import { db } from "@/lib/db";
import { getCompany } from "@/lib/company";
import { eur } from "@/lib/format";
import { fillPayLink, getPayLink } from "@/lib/gifts";

export const metadata = { title: "Merci !", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Thanks({ searchParams }: { searchParams: Promise<{ b?: string; paiement?: string; lien?: string }> }) {
  const { b, paiement, lien } = await searchParams;
  const g = b ? await db.giftCard.findUnique({ where: { token: b } }) : null;
  if (!g) notFound();
  const c = await getCompany();
  const paid = g.status !== "EN_ATTENTE";
  const payLink = await getPayLink();
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="card w-full max-w-lg space-y-4 p-6 text-center sm:p-8">
        <Logo className="mx-auto h-11" />
        <div aria-hidden className="text-5xl">🎁</div>
        <h1 className="text-2xl font-semibold">Merci {g.buyerName.split(" ")[0]} !</h1>
        {paid ? <p>Le bon « {g.title} » pour {g.recipientName} est réglé et {g.sendTo === "BENEFICIAIRE" ? `vient de partir chez ${g.recipientName}` : "vient de vous être envoyé par e-mail"}.</p>
          : paiement === "ok" ? <p>Paiement reçu, confirmation en cours : le bon arrive par e-mail dans un instant.</p>
          : <div className="space-y-2 text-sm"><p className="text-base">Votre commande est enregistrée. Le bon part dès réception de votre règlement de <b>{eur(g.amount)}</b>.</p>
              {payLink && <div className="space-y-2 rounded-xl bg-brand-50 p-4"><a href={fillPayLink(payLink, g.amount, g.code)} target="_blank" rel="noreferrer" className="btn-primary w-full">{lien ? "Payer maintenant" : "Payer en ligne"} · {eur(g.amount)}</a><p className="text-xs text-slate-600">Montant : <b>{eur(g.amount)}</b> · indiquez la référence <b className="font-mono">{g.code}</b> dans le paiement.</p></div>}
              {c.iban && <p className="rounded-xl bg-slate-50 p-3">Virement : IBAN <b className="font-mono">{c.iban}</b>{c.bic ? ` · BIC ${c.bic}` : ""}<br />Référence : <b className="font-mono">{g.code}</b></p>}
              {paiement === "annule" && <p className="text-amber-700">Le paiement par carte a été interrompu : vous pouvez régler par virement, ou nous appeler.</p>}</div>}
        {paid && <Link href={`/bon/${g.token}`} className="btn-primary">Voir et imprimer le bon</Link>}
        <p className="text-xs text-slate-500">{[c.name, c.phone, c.email].filter(Boolean).join(" · ")}</p>
      </div>
    </div>
  );
}
