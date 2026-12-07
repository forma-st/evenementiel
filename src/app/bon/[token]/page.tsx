import { notFound } from "next/navigation";
import { Logo } from "@/components/Logo";
import { Badge } from "@/components/ui";
import { db } from "@/lib/db";
import { getCompany } from "@/lib/company";
import { date, eur, longDate, time } from "@/lib/format";
import { BOOKING_STATUSES, freeSlots, isExpired, remaining } from "@/lib/gifts";
import { BookingForm } from "./BookingForm";
import { cancelMyBooking } from "../actions";

export const metadata = { title: "Votre bon cadeau", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Page secrète du bon : la carte, puis la réservation du créneau. */
export default async function GiftPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const g = await db.giftCard.findUnique({ where: { token }, include: { template: true, bookings: { orderBy: { createdAt: "desc" } } } });
  if (!g) notFound();
  const c = await getCompany();
  const active = g.bookings.filter((b) => b.status === "DEMANDE" || b.status === "CONFIRME");
  const left = remaining(g) - active.length;
  const canBook = g.status === "ACTIF" && !isExpired(g) && left > 0;
  const days = canBook && g.bookingMode !== "DEMANDE" ? (await freeSlots(g.durationMin)).slice(0, 30).map((d) => ({ day: d.day, slots: d.slots.map((x) => x.toISOString()) })) : [];
  const color = g.template?.color ?? "#1d5fd6";
  return (
    <div className="min-h-screen px-4 py-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex justify-center"><Logo className="h-11" /></div>
        {/* la carte */}
        <section aria-label="Bon cadeau" className="relative overflow-hidden rounded-[28px] p-7 text-white shadow-xl" style={{ background: `linear-gradient(135deg, ${color}, #0b1630)` }}>
          <div aria-hidden className="absolute -top-6 -right-4 text-[120px] leading-none opacity-20">{g.template?.emoji ?? "🎁"}</div>
          <p className="text-xs tracking-[.25em] uppercase opacity-80">Bon cadeau · {c.name}</p>
          <h1 className="mt-3 max-w-md text-3xl leading-tight font-semibold">{g.title}</h1>
          <p className="mt-2 opacity-90">Pour <b>{g.recipientName}</b>, de la part de {g.buyerName}</p>
          {g.message && <p className="mt-4 max-w-md rounded-2xl bg-[rgba(255,255,255,.12)] p-3 text-sm italic">« {g.message} »</p>}
          <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
            <div><div className="text-xs opacity-75">Code</div><div className="font-mono text-xl tracking-widest">{g.code}</div></div>
            <div className="text-right text-sm opacity-90">{g.sessions > 1 ? `${g.sessions} séances · ` : ""}valable jusqu&apos;au {date(g.expiresAt)}</div>
          </div>
        </section>
        {g.template?.includes && <ul className="card grid gap-1 p-4 text-sm sm:grid-cols-2">{g.template.includes.split("\n").filter(Boolean).map((l) => <li key={l}>✓ {l}</li>)}</ul>}
        <div className="flex flex-wrap justify-center gap-2 print:hidden">
          <a href={`/api/bon/${g.token}/pdf`} className="btn-secondary">📄 Carte à imprimer (PDF)</a>
        </div>

        {g.status === "EN_ATTENTE" && <p className="card p-4 text-sm">Ce bon sera valable dès réception du règlement ({eur(g.amount)}). Une question : {[c.phone, c.email].filter(Boolean).join(" · ")}.</p>}
        {g.status === "ANNULE" && <p className="card p-4 text-sm text-rose-700">Ce bon a été annulé.</p>}
        {g.status === "UTILISE" && <p className="card p-4 text-sm">Ce bon a été utilisé. Merci et à bientôt !</p>}
        {g.status === "ACTIF" && isExpired(g) && <p className="card p-4 text-sm text-amber-800">Ce bon a expiré le {date(g.expiresAt)}. Contactez-nous : {[c.phone, c.email].filter(Boolean).join(" · ")}.</p>}

        {active.length > 0 && (
          <section className="card p-5">
            <h2 className="mb-3 font-semibold">Votre réservation</h2>
            <ul className="space-y-3">{active.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-3 text-sm">
                <Badge className={BOOKING_STATUSES[b.status].color}>{BOOKING_STATUSES[b.status].label}</Badge>
                <span className="flex-1 first-letter:uppercase">{b.start ? `${longDate(b.start)} à ${time(b.start)}` : `Dates proposées : ${b.wishes}`}</span>
                {(!b.start || b.start.getTime() - Date.now() > 48 * 3600e3) && <form action={cancelMyBooking.bind(null, g.token, b.id)}><button className="text-xs text-slate-500 hover:text-rose-600 hover:underline">Annuler pour changer de date</button></form>}
              </li>))}</ul>
            {active.some((b) => b.status === "CONFIRME") && <p className="mt-3 text-sm text-emerald-700">✓ C&apos;est réservé : la confirmation part par e-mail et la séance est dans notre agenda.</p>}
            <p className="mt-3 text-xs text-slate-500">Moins de 48 h avant : merci de nous appeler{c.phone ? ` au ${c.phone}` : ""}.</p>
          </section>
        )}

        {canBook && (
          <section className="card p-5 sm:p-6">
            <h2 className="mb-1 text-lg font-semibold">{g.bookingMode === "DEMANDE" ? "Proposez vos dates" : "Choisissez votre créneau"}</h2>
            <p className="mb-5 text-sm text-slate-500">{g.bookingMode === "DEMANDE" ? "Nous vous recontactons pour fixer le rendez-vous ensemble." : `Séance de ${g.durationMin >= 60 ? `${Math.floor(g.durationMin / 60)} h${g.durationMin % 60 ? ` ${g.durationMin % 60}` : ""}` : `${g.durationMin} min`}.`}{g.sessions > 1 ? ` Il reste ${left} séance(s) sur ce bon.` : ""}</p>
            <BookingForm token={g.token} mode={g.bookingMode} days={days} defaults={{ name: g.recipientName, email: g.recipientEmail ?? "" }} />
          </section>
        )}
        <p className="text-center text-xs text-slate-400">{[c.name, c.phone, c.email].filter(Boolean).join(" · ")}</p>
      </div>
    </div>
  );
}
