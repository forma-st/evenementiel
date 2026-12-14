import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { date, dateTime, eur, longDate, time } from "@/lib/format";
import { baseUrl } from "@/lib/merge";
import { BOOKING_STATUSES, GIFT_STATUSES, isExpired, remaining } from "@/lib/gifts";
import { Back, Badge, Card, PageHeader } from "@/components/ui";
import { ResultForm } from "@/components/ResultForm";
import { mailProblem } from "@/lib/mail";
import { CopyLink } from "@/components/CopyLink";
import { cancelBooking, cancelGift, confirmGiftBooking, extendGift, markBookingDone, markGiftPaid, resendGift } from "../actions";

export const metadata = { title: "Bon cadeau" };
const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(d);

export default async function GiftCardPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const g = await db.giftCard.findUnique({ where: { id }, include: { template: true, bookings: { orderBy: { createdAt: "desc" } } } });
  if (!g) notFound();
  const st = g.status === "ACTIF" && isExpired(g) ? { label: "Expiré", color: "bg-rose-100 text-rose-700" } : GIFT_STATUSES[g.status];
  const open = g.bookings.filter((b) => b.status === "DEMANDE" || b.status === "CONFIRME");
  const mailTo = g.sendTo === "BENEFICIAIRE" && g.recipientEmail ? g.recipientEmail : g.buyerEmail;
  const lastMail = await db.emailLog.findFirst({ where: { to: mailTo, createdAt: { gte: g.createdAt }, OR: [{ subject: { contains: g.code } }, { subject: { contains: g.buyerName } }] }, orderBy: { createdAt: "desc" } });
  const client = g.clientId ? await db.client.findUnique({ where: { id: g.clientId }, select: { id: true, name: true } }) : null;
  return (
    <div className="max-w-4xl space-y-5">
      <Back href="/bons-cadeaux">Bons cadeaux</Back>
      <PageHeader title={`${g.template?.emoji ?? "🎁"} ${g.title}`} subtitle={<span className="flex flex-wrap items-center gap-2"><span className="font-mono">{g.code}</span><Badge className={st.color}>{st.label}</Badge><span>{eur(g.amount)} · vendu {g.source === "SITE" ? "en ligne" : "au bureau"} le {date(g.createdAt)}</span></span>}
        actions={<><a href={`/api/bon/${g.token}/pdf`} target="_blank" className="btn-secondary">📄 Carte PDF</a><CopyLink url={`${baseUrl()}/bon/${g.token}`} label="Lien du bon" /></>} />

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-4 text-sm"><div className="text-xs text-slate-500">Offert par</div><b>{g.buyerName}</b><div className="text-slate-600">{g.buyerEmail}{g.buyerPhone ? ` · ${g.buyerPhone}` : ""}</div></div>
        <div className="card p-4 text-sm"><div className="text-xs text-slate-500">Pour</div><b>{g.recipientName}</b><div className="text-slate-600">{g.recipientEmail ?? "e-mail non connu"}</div>{client && <Link href={`/clients/${client.id}`} className="text-xs text-link-600 hover:underline">Fiche client →</Link>}</div>
        <div className="card p-4 text-sm"><div className="text-xs text-slate-500">Séances</div><b>{g.used} / {g.sessions} utilisée(s)</b><div className="text-slate-600">valable jusqu&apos;au {date(g.expiresAt)}</div></div>
      </div>
      {g.message && <p className="card p-4 text-sm italic">« {g.message} »</p>}

      {g.status === "EN_ATTENTE" && (
        <Card title="💶 En attente de règlement">
          <ResultForm action={markGiftPaid.bind(null, g.id)} submit="Règlement reçu : activer et envoyer le bon" className="flex flex-wrap items-end gap-3">
            <label><span className="label">Moyen</span><select name="method" className="input"><option>Virement</option><option>Chèque</option><option>Espèces</option><option>Carte bancaire (TPE)</option></select></label>
          </ResultForm>
          <p className="mt-2 text-xs text-slate-500">Référence de virement attendue : {g.code}.</p>
        </Card>
      )}

      <Card title="🗓️ Séances">
        <ul className="divide-y divide-slate-100">
          {g.bookings.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
              <Badge className={BOOKING_STATUSES[b.status].color}>{BOOKING_STATUSES[b.status].label}</Badge>
              <div className="min-w-0 flex-1"><div className="font-medium first-letter:uppercase">{b.start ? `${longDate(b.start)} à ${time(b.start)}` : "Date à fixer"}</div>
                <div className="text-xs text-slate-500">{b.name}{b.email ? ` · ${b.email}` : ""}{b.phone ? ` · ${b.phone}` : ""} · demandé le {dateTime(b.createdAt)}</div>
                {b.wishes && <div className="text-xs text-slate-700">Disponibilités : {b.wishes}</div>}{b.message && <div className="text-xs text-slate-700">« {b.message} »</div>}</div>
              {b.status === "CONFIRME" && <><form action={markBookingDone.bind(null, b.id)}><button className="btn-secondary py-1.5 text-xs">✓ Séance faite</button></form>{b.eventId && <Link href={`/agenda/${b.eventId}`} className="text-xs text-link-600 hover:underline">agenda</Link>}</>}
              {(b.status === "DEMANDE" || b.status === "CONFIRME") && <form action={cancelBooking.bind(null, b.id)}><button className="text-xs text-slate-500 hover:text-rose-600">annuler</button></form>}
              {b.status === "DEMANDE" && (
                <div className="w-full rounded-xl bg-amber-50 p-3">
                  <ResultForm action={confirmGiftBooking.bind(null, g.id, b.id)} submit="Confirmer ce rendez-vous" className="flex flex-wrap items-end gap-2">
                    <label><span className="label">Jour</span><input name="day" type="date" required defaultValue={b.start ? day(b.start) : ""} className="input" /></label>
                    <label><span className="label">Heure</span><input name="time" type="time" required defaultValue={b.start ? time(b.start) : ""} className="input" /></label>
                  </ResultForm>
                </div>
              )}
            </li>
          ))}
          {!g.bookings.length && <li className="py-3 text-sm text-slate-500">Pas encore de réservation. Le bénéficiaire réserve depuis le lien du bon, ou fixez le rendez-vous ici s&apos;il vous appelle.</li>}
        </ul>
        {g.status === "ACTIF" && remaining(g) > open.length && (
          <details className="mt-3"><summary className="cursor-pointer text-sm text-link-600">+ Fixer un rendez-vous (pris au téléphone)</summary>
            <ResultForm action={confirmGiftBooking.bind(null, g.id, null)} submit="Ajouter à l'agenda" className="mt-2 flex flex-wrap items-end gap-2">
              <label><span className="label">Jour</span><input name="day" type="date" required className="input" /></label>
              <label><span className="label">Heure</span><input name="time" type="time" required className="input" /></label>
            </ResultForm>
          </details>
        )}
      </Card>

      <Card title="Gestion du bon">
        <div className="flex flex-wrap items-start gap-6">
          {g.status !== "EN_ATTENTE" && g.status !== "ANNULE" && (
            <div className="max-w-md">
              <ResultForm action={resendGift.bind(null, g.id)} submit={g.sentAt ? "✉️ Renvoyer le bon par e-mail" : "✉️ Envoyer le bon par e-mail"} className="space-y-2">{null}</ResultForm>
              <p className="mt-1 text-xs text-slate-500">{g.sentAt ? `Envoyé le ${dateTime(g.sentAt)}` : "Pas encore envoyé"} à {mailTo}</p>
              {lastMail && !g.sentAt && mailProblem(lastMail) && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-800 ring-1 ring-amber-200">Dernier essai ({dateTime(lastMail.createdAt)}) : {mailProblem(lastMail)}</p>}
            </div>
          )}
          <ResultForm action={extendGift.bind(null, g.id)} submit="Prolonger" className="flex flex-wrap items-end gap-2"><label><span className="label">Valable jusqu&apos;au</span><input name="until" type="date" defaultValue={day(g.expiresAt)} className="input" /></label></ResultForm>
          {g.status !== "ANNULE" && g.status !== "UTILISE" && <details><summary className="cursor-pointer text-sm text-rose-600">Annuler le bon</summary><form action={cancelGift.bind(null, g.id)} className="mt-2"><button className="rounded-lg bg-rose-600 px-3 py-1.5 text-sm text-white">Confirmer l&apos;annulation</button><p className="mt-1 text-xs text-slate-500">Remboursement éventuel à faire à part.</p></form></details>}
        </div>
      </Card>
    </div>
  );
}
