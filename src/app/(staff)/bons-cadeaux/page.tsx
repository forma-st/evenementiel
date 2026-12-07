import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { date, eur } from "@/lib/format";
import { baseUrl } from "@/lib/merge";
import { GIFT_STATUSES, getSlotSettings, isExpired } from "@/lib/gifts";
import { Badge, Card, PageHeader } from "@/components/ui";
import { ResultForm } from "@/components/ResultForm";
import { CopyLink } from "@/components/CopyLink";
import { Fold } from "@/components/Fold";
import { TemplateFields } from "./TemplateFields";
import { savePayLink, saveSlots, saveTemplate, sellGift, toggleTemplate } from "./actions";
import { LinkMaker } from "./LinkMaker";
import { getPayLink } from "@/lib/gifts";
import { isStripeConfigured } from "@/lib/stripe";
import { getCompany } from "@/lib/company";

export const metadata = { title: "Bons cadeaux" };
const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

export default async function Gifts({ searchParams }: { searchParams: Promise<{ f?: string; q?: string }> }) {
  const me = await requireStaff();
  const manager = me.role === "ADMIN" || me.role === "MANAGER";
  const { f = "", q = "" } = await searchParams;
  const [cards, templates, slots, pendingBookings] = await Promise.all([
    db.giftCard.findMany({
      where: { ...(f === "attente" ? { status: "EN_ATTENTE" } : f === "valables" ? { status: "ACTIF" } : f === "utilises" ? { status: { in: ["UTILISE", "ANNULE"] } } : {}), ...(q ? { OR: [{ code: { contains: q.toUpperCase() } }, { buyerName: { contains: q, mode: "insensitive" as const } }, { recipientName: { contains: q, mode: "insensitive" as const } }] } : {}) },
      orderBy: { createdAt: "desc" }, take: 200,
      include: { bookings: { where: { status: { in: ["DEMANDE", "CONFIRME"] } }, orderBy: { createdAt: "desc" }, take: 1 } },
    }),
    db.giftTemplate.findMany({ orderBy: [{ active: "desc" }, { position: "asc" }, { price: "asc" }], include: { _count: { select: { cards: true } } } }),
    getSlotSettings(),
    db.giftBooking.count({ where: { status: "DEMANDE" } }),
  ]);
  const [payLink, company] = await Promise.all([getPayLink(), getCompany()]);
  const sold = await db.giftCard.aggregate({ where: { status: { in: ["ACTIF", "UTILISE"] }, paidAt: { gte: new Date(new Date().getFullYear(), 0, 1) } }, _sum: { amount: true }, _count: true });
  const open = await db.giftCard.aggregate({ where: { status: "ACTIF", expiresAt: { gte: new Date() } }, _sum: { amount: true }, _count: true });
  const tab = (k: string, l: string) => <Link href={`?f=${k}`} className={`rounded-full px-3 py-1.5 text-sm ${f === k ? "bg-ink text-white" : "card hover:bg-slate-50"}`}>{l}</Link>;
  return (
    <div className="space-y-6">
      <PageHeader title="Bons cadeaux" subtitle="Séances à offrir : le bénéficiaire réserve ensuite son créneau en ligne avec le code du bon."
        actions={<><CopyLink url={`${baseUrl()}/cadeau`} label="Lien de la boutique" /><a href="/cadeau" target="_blank" className="btn-secondary">Voir la boutique ↗</a></>} />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card p-4"><div className="text-xs text-slate-500">Vendus cette année</div><div className="text-2xl font-semibold tabular-nums">{eur(sold._sum.amount ?? 0)}</div><div className="text-xs text-slate-500">{sold._count} bon(s)</div></div>
        <div className="card p-4"><div className="text-xs text-slate-500">Séances à honorer</div><div className="text-2xl font-semibold tabular-nums">{open._count}</div><div className="text-xs text-slate-500">{eur(open._sum.amount ?? 0)} encaissés d&apos;avance</div></div>
        <Link href="?f=valables" className="card p-4 hover:bg-slate-50"><div className="text-xs text-slate-500">Demandes de créneau à confirmer</div><div className={`text-2xl font-semibold tabular-nums ${pendingBookings ? "text-amber-700" : ""}`}>{pendingBookings}</div><div className="text-xs text-slate-500">voir les bons valables</div></Link>
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {tab("", "Tous")}{tab("attente", "À encaisser")}{tab("valables", "Valables")}{tab("utilises", "Utilisés / annulés")}
          <form className="ml-auto"><input type="hidden" name="f" value={f} /><input name="q" defaultValue={q} placeholder="Code, acheteur, bénéficiaire…" aria-label="Rechercher un bon" className="input w-64" /></form>
        </div>
        <div className="card overflow-x-auto">
          <table className="table table-cards">
            <thead><tr><th>Code</th><th>Objet</th><th>Client</th><th>Date</th><th className="text-right">Montant</th><th>Statut</th></tr></thead>
            <tbody>
              {cards.map((g) => { const st = GIFT_STATUSES[g.status]; const b = g.bookings[0]; return (
                <tr key={g.id} className="hover:bg-slate-50">
                  <td data-label="Code"><Link href={`/bons-cadeaux/${g.id}`} className="font-mono font-medium text-link-600 hover:underline">{g.code}</Link></td>
                  <td data-label="Objet"><Link href={`/bons-cadeaux/${g.id}`}>{g.title}</Link></td>
                  <td data-label="Client">{g.recipientName} <span className="text-slate-500">· de {g.buyerName}</span></td>
                  <td data-label="Date">{b?.start ? <span className="text-sky-700">séance le {date(b.start)}</span> : b ? <span className="text-amber-700">créneau à confirmer</span> : <span className="text-slate-500">jusqu&apos;au {date(g.expiresAt)}</span>}</td>
                  <td data-label="Montant" className="text-right tabular-nums">{eur(g.amount)}</td>
                  <td data-label="Statut">{g.status === "ACTIF" && isExpired(g) ? <Badge className="bg-rose-100 text-rose-700">Expiré</Badge> : <Badge className={st.color}>{st.label}</Badge>}</td>
                </tr>); })}
              {!cards.length && <tr><td colSpan={6} className="py-8 text-center text-sm text-slate-500">Aucun bon cadeau pour l&apos;instant. Partagez le lien de la boutique, ou vendez-en un au bureau ci-dessous.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <Fold id="gift-link" title="🔗 Envoyer un lien prérempli à un client" summary="le bon choisi et ses coordonnées déjà remplis" defaultOpen>
        <div className="p-5"><LinkMaker base={baseUrl()} templates={templates.filter((t) => t.active).map((t) => ({ key: t.slug ?? t.id, label: `${t.emoji} ${t.title} — ${eur(t.price)}` }))} /></div>
      </Fold>

      <Fold id="gift-pay" title="💳 Moyens de paiement de la boutique" summary={[company.iban ? "virement" : "", isStripeConfigured() ? "carte (Stripe)" : "", payLink ? "lien de paiement" : ""].filter(Boolean).join(" · ") || "aucun en ligne"}>
        <div className="space-y-4 p-5 text-sm">
          <ul className="space-y-1">
            <li>{company.iban ? "✅" : "⚠️"} <b>Virement</b> : {company.iban ? `l'IBAN de Paramètres › Entreprise est affiché, avec le code du bon en référence.` : "renseignez votre IBAN dans Paramètres › Entreprise pour l'afficher."}</li>
            <li>{isStripeConfigured() ? "✅" : "➖"} <b>Carte bancaire via Stripe</b> : {isStripeConfigured() ? "actif, le bon part dès le paiement." : "non configuré (variables STRIPE_SECRET_KEY et STRIPE_WEBHOOK_SECRET)."}</li>
            <li>{payLink ? "✅" : "➖"} <b>Lien de paiement</b> (Revolut, SumUp, PayPal…) : {payLink ? "proposé sur la boutique ; validez le bon à réception." : "à renseigner ci-dessous."}</li>
          </ul>
          {manager && <ResultForm action={savePayLink} submit="Enregistrer le lien" className="space-y-2">
            <label className="block"><span className="label">Lien de paiement</span><input name="payLink" defaultValue={payLink} placeholder="https://revolut.me/votre-nom" className="input" /></label>
            <p className="text-xs text-slate-500">Dans le lien, <code>{"{montant}"}</code> est remplacé par le prix du bon et <code>{"{code}"}</code> par son code, si votre outil de paiement les accepte. Sinon le montant et le code sont affichés au client à côté du bouton.</p>
          </ResultForm>}
        </div>
      </Fold>

      <Fold id="gift-sell" title="🧾 Vendre un bon au bureau" summary="paiement sur place, salon, téléphone" defaultOpen={false}>
        <div className="p-5">
          {templates.some((t) => t.active) ? (
            <ResultForm action={sellGift} submit="Créer le bon" className="grid gap-3 sm:grid-cols-2">
              <label className="sm:col-span-2"><span className="label">Modèle</span><select name="templateId" className="input">{templates.filter((t) => t.active).map((t) => <option key={t.id} value={t.id}>{t.emoji} {t.title} — {eur(t.price)}</option>)}</select></label>
              <label><span className="label">Acheteur *</span><input name="buyerName" required className="input" /></label>
              <label><span className="label">E-mail de l&apos;acheteur *</span><input name="buyerEmail" type="email" required className="input" /></label>
              <label><span className="label">Bénéficiaire *</span><input name="recipientName" required className="input" /></label>
              <label><span className="label">E-mail du bénéficiaire</span><input name="recipientEmail" type="email" className="input" /></label>
              <label className="sm:col-span-2"><span className="label">Petit mot</span><input name="message" className="input" /></label>
              <label><span className="label">Prix appliqué (€)</span><input name="price" inputMode="decimal" placeholder="prix du modèle" className="input" /></label>
              <label><span className="label">Envoyer le bon à</span><select name="sendTo" className="input"><option value="ACHETEUR">l&apos;acheteur</option><option value="BENEFICIAIRE">le bénéficiaire</option></select></label>
              <label className="sm:col-span-2"><span className="label">Règlement</span><select name="method" className="input"><option value="">pas encore réglé</option><option>Carte bancaire (TPE)</option><option>Espèces</option><option>Chèque</option><option>Virement</option></select></label>
            </ResultForm>
          ) : <p className="text-sm text-slate-500">Créez d&apos;abord un modèle de bon ci-dessous.</p>}
        </div>
      </Fold>

      <Fold id="gift-templates" title="🎁 Modèles de bons" summary={`${templates.filter((t) => t.active).length} proposé(s) sur la boutique`} defaultOpen={!templates.length}>
        <div className="space-y-3 p-5">
          {templates.map((t) => (
            <details key={t.id} className={`rounded-xl ring-1 ring-slate-200 ${t.active ? "" : "opacity-60"}`}>
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 px-4 py-3">
                <span aria-hidden className="text-xl">{t.emoji}</span><b className="flex-1">{t.title}</b>
                <span className="text-xs text-slate-500">{t.durationMin} min{t.sessions > 1 ? ` × ${t.sessions}` : ""} · {t.validityMonths} mois · {t.bookingMode === "CRENEAU" ? "créneau libre" : "sur demande"} · {t._count.cards} vendu(s)</span>
                <b className="tabular-nums">{eur(t.price)}</b>{!t.active && <Badge className="bg-slate-100 text-slate-500">masqué</Badge>}
              </summary>
              {manager && <div className="space-y-3 border-t border-slate-100 p-4">
                <ResultForm action={saveTemplate.bind(null, t.id)} submit="Enregistrer"><TemplateFields t={t} /></ResultForm>
                <form action={toggleTemplate.bind(null, t.id)}><button className="text-sm text-slate-500 hover:underline">{t.active ? "Masquer de la boutique" : "Proposer à nouveau"}</button></form>
              </div>}
            </details>
          ))}
          {manager && <details className="rounded-xl bg-slate-50 p-4" open={!templates.length}><summary className="cursor-pointer font-medium text-link-600">+ Nouveau modèle</summary><div className="mt-3"><ResultForm action={saveTemplate.bind(null, null)} submit="Créer le modèle"><TemplateFields /></ResultForm></div></details>}
        </div>
      </Fold>

      <Fold id="gift-slots" title="🗓️ Créneaux proposés aux bénéficiaires" summary={Object.keys(slots.days).map((d) => DAYS[Number(d) - 1].slice(0, 3).toLowerCase()).join(", ") || "aucun jour ouvert"}>
        <div className="p-5">
          {manager ? (
            <ResultForm action={saveSlots} submit="Enregistrer les disponibilités">
              <p className="text-sm text-slate-500">Les créneaux proposés sont pris dans ces plages, moins tout ce qui est déjà dans l&apos;agenda (rendez-vous, indisponibilités, prestations : une prestation bloque sa journée).</p>
              <div className="space-y-2">
                {DAYS.map((d, i) => { const r = slots.days[String(i + 1)] ?? []; return (
                  <div key={d} className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="w-24 font-medium">{d}</span>
                    {[0, 1].map((k) => <span key={k} className="flex items-center gap-1"><input name={`d${i + 1}a${k}`} type="time" defaultValue={r[k]?.[0] ?? ""} aria-label={`${d}, plage ${k + 1}, début`} className="input w-28" />–<input name={`d${i + 1}b${k}`} type="time" defaultValue={r[k]?.[1] ?? ""} aria-label={`${d}, plage ${k + 1}, fin`} className="input w-28" /></span>)}
                  </div>); })}
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <label><span className="label">Délai minimum (heures)</span><input name="leadHours" type="number" min={0} defaultValue={slots.leadHours} className="input" /></label>
                <label><span className="label">Proposer jusqu&apos;à (jours)</span><input name="horizonDays" type="number" min={7} max={365} defaultValue={slots.horizonDays} className="input" /></label>
                <label><span className="label">Un départ toutes les</span><select name="stepMin" defaultValue={slots.stepMin} className="input"><option value="15">15 min</option><option value="30">30 min</option><option value="60">heure</option></select></label>
              </div>
              <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="autoConfirm" defaultChecked={slots.autoConfirm} className="mt-1" /> Le créneau choisi est réservé directement (sinon, chaque choix arrive en demande à confirmer)</label>
            </ResultForm>
          ) : <p className="text-sm text-slate-500">Réglé par les gérants.</p>}
        </div>
      </Fold>
      <Card title="Où mettre le lien ?"><p className="text-sm text-slate-600">Sur votre site, vos réseaux et vos devis : <b>{baseUrl()}/cadeau</b> pour offrir un bon, <b>{baseUrl()}/bon</b> pour réserver avec un code. La boutique peut aussi s&apos;intégrer dans une page de votre site (iframe).</p></Card>
    </div>
  );
}
