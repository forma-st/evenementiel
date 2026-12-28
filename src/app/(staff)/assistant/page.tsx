import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { AssistantChat } from "@/components/AssistantChat";
import { assistantReady, keyDiagnosis } from "@/lib/assistant/agent";
import { permsFor, taskWhere } from "@/lib/permissions";
import { addDays, startOfDay } from "@/lib/tasks";
import { date } from "@/lib/format";

export const metadata = { title: "Assistant" };

export default async function AssistantPage() {
  const user = await requireStaff();
  const ready = assistantReady();
  const diag = ready ? null : keyDiagnosis();
  const start = startOfDay();
  const scope = taskWhere(user, await permsFor(user));
  const mine = { AND: [scope, { assigneeId: user.id, status: { not: "FAIT" } }] };
  const [late, upcoming] = await Promise.all([
    db.task.findMany({ where: { AND: [mine, { dueDate: { lt: start } }] }, include: { client: true }, orderBy: { dueDate: "asc" }, take: 6 }),
    db.task.findMany({ where: { AND: [mine, { dueDate: { gte: start, lt: addDays(start, 8) } }] }, include: { client: true }, orderBy: { dueDate: "asc" }, take: 6 }),
  ]);

  const Row = ({ t, red }: { t: (typeof late)[number]; red?: boolean }) => (
    <li className="flex items-baseline justify-between gap-3 py-1.5">
      <span className="min-w-0 truncate">{t.title}{t.client && <span className="text-slate-500"> · {t.client.name}</span>}</span>
      <span className={`shrink-0 text-xs ${red ? "font-semibold text-red-600 dark:text-red-400" : "text-slate-500"}`}>{date(t.dueDate)}</span>
    </li>
  );

  return (
    <>
      <PageHeader title="Assistant" subtitle="Saisie en langage courant, suivi de vos tâches et prospection" />
      {!ready && (
        <div role="status" className="card mb-4 border-amber-300 p-5 text-sm">
          <p className="font-semibold">L&apos;assistant n&apos;est pas encore activé.</p>
          <p className="mt-1 text-slate-600 dark:text-slate-300">
            {diag?.empty
              ? "La variable ANTHROPIC_API_KEY existe mais elle est vide : recollez la clé dans Vercel, puis redéployez."
              : diag?.near.length
                ? <>Une variable au nom différent a été trouvée : <code>{diag.near.join(", ")}</code>. Renommez-la exactement <code>ANTHROPIC_API_KEY</code> dans Vercel, puis redéployez.</>
                : <>Le serveur ne voit pas la variable <code>ANTHROPIC_API_KEY</code>{diag?.env ? <> (environnement Vercel : {diag.env})</> : null}. Dans Vercel → Settings → Environment Variables, vérifiez le nom exact et que la case <b>{diag?.env === "preview" ? "Preview" : "Production"}</b> est cochée, puis Deployments → … → Redeploy.</>}
          </p>
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <AssistantChat ready={ready} firstName={user.name.split(" ")[0]} />
        <aside className="min-w-0 space-y-4">
          <section className="card p-5">
            <h2 className="font-semibold">Mes tâches</h2>
            {late.length > 0 && (
              <>
                <p className="mt-3 text-xs font-medium text-red-600 dark:text-red-400">En retard ({late.length})</p>
                <ul className="divide-y divide-[var(--glass-edge)] text-sm">{late.map((t) => <Row key={t.id} t={t} red />)}</ul>
              </>
            )}
            <p className="mt-3 text-xs font-medium text-slate-500">7 prochains jours ({upcoming.length})</p>
            {upcoming.length ? (
              <ul className="divide-y divide-[var(--glass-edge)] text-sm">{upcoming.map((t) => <Row key={t.id} t={t} />)}</ul>
            ) : (
              <p className="py-1.5 text-sm text-slate-500">Rien de prévu.</p>
            )}
            <Link href="/taches?filtre=mes" className="mt-3 inline-block text-sm text-link-600 hover:underline">Toutes mes tâches →</Link>
          </section>
          <section className="card p-5 text-sm text-slate-600 dark:text-slate-300">
            <h2 className="font-semibold text-inherit">Ce qu&apos;il sait faire</h2>
            <ul className="mt-2 list-disc space-y-1 pl-4">
              <li>Créer client, prestation et devis brouillon à partir d&apos;une phrase</li>
              <li>Reprendre un devis, une demande ou un bon de commande joint (📎 PDF ou photo) pour tout saisir</li>
              <li>Compléter une entreprise depuis la base INSEE</li>
              <li>Faire le point : retards, relances de devis, demandes sans devis</li>
              <li>Créer, reporter ou clore vos tâches</li>
              <li>Trouver des entreprises à prospecter et les enregistrer</li>
            </ul>
            <p className="mt-2 text-xs text-slate-500">Il n&apos;envoie rien et ne supprime rien.</p>
          </section>
        </aside>
      </div>
    </>
  );
}
