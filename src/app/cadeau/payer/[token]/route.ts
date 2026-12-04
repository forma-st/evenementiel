import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createCheckout, isStripeConfigured } from "@/lib/stripe";
import { baseUrl } from "@/lib/merge";
import { rateLimit, requestInfo } from "@/lib/security";

/** Paiement par carte d'un bon cadeau (page sécurisée Stripe). */
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const p = token.length >= 20 ? await db.payment.findFirst({ where: { token, giftCardId: { not: null } } }) : null;
  const g = p?.giftCardId ? await db.giftCard.findUnique({ where: { id: p.giftCardId } }) : null;
  if (!p || !g) return NextResponse.redirect(`${baseUrl()}/cadeau`, 303);
  const back = `${baseUrl()}/cadeau/merci?b=${g.token}`;
  if (p.paidAt || !isStripeConfigured()) return NextResponse.redirect(back, 303);
  const lim = await rateLimit(`gift-pay:${(await requestInfo()).ip}`, 20, 15 * 60e3);
  if (!lim.ok) return NextResponse.redirect(back, 303);
  try {
    const s = await createCheckout({ amount: p.amount, name: `Bon cadeau — ${g.title}`, description: `Pour ${g.recipientName} · code ${g.code}`, email: g.buyerEmail, paymentId: p.id, successUrl: `${back}&paiement=ok`, cancelUrl: `${back}&paiement=annule` });
    await db.payment.update({ where: { id: p.id }, data: { stripeSessionId: s.id } });
    return NextResponse.redirect(s.url, 303);
  } catch (e) {
    console.error("Stripe :", e);
    return NextResponse.redirect(`${back}&paiement=erreur`, 303);
  }
}
