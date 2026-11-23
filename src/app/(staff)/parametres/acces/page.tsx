import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { PERM_DEFS, permsFor, roleLabel, type Perms } from "@/lib/permissions";
import { Badge, Card } from "@/components/ui";
import { revokeUserSessions, toggleUserAccess } from "../actions";

export const metadata = { title: "Accès" };
const when = (d: Date | null | undefined) => (d ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" }).format(d) : "jamais");
/** Appareil lisible à partir du navigateur déclaré. */
function device(ua: string | null | undefined) {
  if (!ua) return "—";
  const os = /iPhone|iPad/.test(ua) ? "iPhone / iPad" : /Android/.test(ua) ? "Android" : /Mac OS/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "Autre";
  const br = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "";
  return [os, br].filter(Boolean).join(" · ");
}
const maskIp = (ip: string | null | undefined) => (!ip ? "" : ip.includes(":") ? ip.split(":").slice(0, 3).join(":") + ":…" : ip.split(".").slice(0, 3).join(".") + ".…");

/** Vue d'ensemble des accès : qui peut se connecter, avec quels droits, dernières connexions, alertes de sécurité. */
export default async function AccessPage() {
  const me = await requireAdmin();
  const since = new Date(Date.now() - 30 * 864e5);
  const [users, events, fails, helpers, plans] = await Promise.all([
    db.user.findMany({ orderBy: [{ active: "desc" }, { role: "asc" }, { name: "asc" }], select: { id: true, name: true, email: true, role: true, active: true, totpEnabled: true, lastLoginAt: true, createdAt: true, client: { select: { name: true } } } }),
    db.loginEvent.findMany({ where: { createdAt: { gte: since } }, orderBy: { createdAt: "desc" }, take: 400 }),
    db.loginEvent.count({ where: { createdAt: { gte: since }, success: false } }),
    db.helper.count({ where: { active: true } }),
    db.musicPlan.count({ where: { token: { not: null } } }),
  ]);
  const permsByRole: Record<string, Perms> = {};
  for (const r of ["MANAGER", "MEMBER"]) permsByRole[r] = await permsFor({ role: r });
  const staff = users.filter((u) => u.role !== "CLIENT"), clients = users.filter((u) => u.role === "CLIENT");
  const lastOk = (id: string) => events.find((e) => e.userId === id && e.success);
  const failsOf = (id: string, email: string) => events.filter((e) => !e.success && (e.userId === id || e.email === email)).length;
  const alerts = [
    ...staff.filter((u) => u.active && u.role === "ADMIN" && !u.totpEnabled).map((u) => `${u.name} est administrateur sans vérification en deux étapes.`),
    ...staff.filter((u) => u.active && failsOf(u.id, u.email) >= 5).map((u) => `${failsOf(u.id, u.email)} échecs de connexion sur le compte de ${u.name} en 30 jours.`),
    ...staff.filter((u) => u.active && u.lastLoginAt && u.lastLoginAt < new Date(Date.now() - 90 * 864e5)).map((u) => `${u.name} ne s'est pas connecté depuis plus de 3 mois : désactiver le compte ?`),
  ];
  const summary = (role: string) => {
    if (role === "ADMIN") return "Tout, y compris paramètres, équipe, comptabilité";
    const p = permsByRole[role];
    const on = PERM_DEFS.filter((d) => d.kind === "bool" && p[d.key]).map((d) => d.label.toLowerCase());
    return `${p.dossiersScope === "all" ? "Toutes les prestations" : "Ses prestations"}, ${p.clientsScope === "all" ? "tous les clients" : "ses clients"}${on.length ? ` · ${on.slice(0, 4).join(", ")}${on.length > 4 ? "…" : ""}` : ""}${role === "MANAGER" ? " · comptabilité, automatisations" : ""}`;
  };

  const Row = ({ u }: { u: (typeof users)[number] }) => {
    const ev = lastOk(u.id);
    const f = failsOf(u.id, u.email);
    return (
      <tr className={u.active ? "" : "opacity-50"}>
        <td><div className="font-medium">{u.name}{u.id === me.id && <span className="ml-1 text-xs text-slate-400">(vous)</span>}</div><div className="text-xs text-slate-500">{u.email}{u.client ? ` · ${u.client.name}` : ""}</div></td>
        <td><Badge className={u.role === "ADMIN" ? "bg-brand-600 text-white" : u.role === "MANAGER" ? "bg-brand-50 text-brand-700" : "bg-slate-100 text-slate-600"}>{roleLabel(u.role)}</Badge>{u.role !== "CLIENT" && <div className="mt-1 max-w-64 text-xs text-slate-500">{summary(u.role)}</div>}</td>
        <td>{u.totpEnabled ? <Badge className="bg-emerald-100 text-emerald-700">🔐 activée</Badge> : <Badge className={u.role === "ADMIN" ? "bg-rose-100 text-rose-700" : "bg-slate-100 text-slate-500"}>non</Badge>}</td>
        <td className="text-sm">{when(u.lastLoginAt)}{ev && <div className="text-xs text-slate-500">{device(ev.userAgent)} · {maskIp(ev.ip)}</div>}</td>
        <td className="text-sm">{f ? <span className={f >= 5 ? "font-semibold text-rose-700" : "text-amber-700"}>{f} échec{f > 1 ? "s" : ""}</span> : <span className="text-slate-400">—</span>}</td>
        <td className="text-right text-xs whitespace-nowrap">
          {u.id !== me.id && (
            <div className="flex justify-end gap-3">
              <form action={revokeUserSessions.bind(null, u.id)}><button className="text-link-600 hover:underline" title="Ferme toutes ses sessions ouvertes">Déconnecter</button></form>
              <form action={toggleUserAccess.bind(null, u.id)}><button className={u.active ? "text-rose-600 hover:underline" : "text-emerald-700 hover:underline"}>{u.active ? "Bloquer l'accès" : "Rétablir"}</button></form>
            </div>
          )}
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-4">
        {[["Comptes équipe actifs", staff.filter((u) => u.active).length], ["Espaces clients", clients.filter((u) => u.active).length], ["Échecs de connexion (30 j)", fails], ["Accès sans compte", helpers + plans]].map(([l, n]) => (
          <div key={l as string} className="card p-4"><div className="text-xs text-slate-500">{l}</div><div className="text-2xl font-semibold tabular-nums">{n}</div></div>
        ))}
      </div>
      {alerts.length > 0 && <div className="space-y-1 rounded-xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">{alerts.map((a) => <div key={a}>⚠️ {a}</div>)}</div>}
      <Card title="Équipe" actions={<Link href="/parametres/equipe" className="text-sm text-link-600 hover:underline">Gérer l&apos;équipe et les rôles →</Link>}>
        <div className="overflow-x-auto"><table className="table"><thead><tr><th>Utilisateur</th><th>Rôle et accès</th><th>2 étapes</th><th>Dernière connexion</th><th>Échecs 30 j</th><th /></tr></thead><tbody>{staff.map((u) => <Row key={u.id} u={u} />)}</tbody></table></div>
      </Card>
      {clients.length > 0 && <Card title={`Espaces clients (${clients.length})`}><div className="overflow-x-auto"><table className="table"><thead><tr><th>Client</th><th>Rôle</th><th>2 étapes</th><th>Dernière connexion</th><th>Échecs 30 j</th><th /></tr></thead><tbody>{clients.map((u) => <Row key={u.id} u={u} />)}</tbody></table></div></Card>}
      <Card title="Accès sans compte">
        <ul className="space-y-1 text-sm text-slate-600">
          <li>🤝 <b>{helpers}</b> renfort(s) extérieur(s) : chaque lien ne montre qu&apos;une demande, et les détails seulement s&apos;il est retenu.</li>
          <li>🗒 <b>{plans}</b> lien(s) d&apos;espace organisation client : déroulé, musique et options de leur prestation uniquement.</li>
          <li>📄 Les liens de devis, signature, paiement et galerie sont propres à chaque document.</li>
        </ul>
      </Card>
      <Card title="Journal des connexions (30 jours)">
        {events.length === 0 ? <p className="text-sm text-slate-500">Aucune connexion.</p> : (
          <div className="max-h-96 overflow-y-auto"><table className="table"><thead><tr><th>Date</th><th>Compte</th><th>Résultat</th><th>Appareil</th></tr></thead><tbody>
            {events.slice(0, 120).map((e) => (
              <tr key={e.id}><td className="text-sm whitespace-nowrap">{when(e.createdAt)}</td><td className="text-sm">{users.find((u) => u.id === e.userId)?.name ?? e.email}</td><td>{e.success ? <Badge className="bg-emerald-100 text-emerald-700">réussie</Badge> : <Badge className="bg-rose-100 text-rose-700">{e.reason ?? "échec"}</Badge>}</td><td className="text-xs text-slate-500">{device(e.userAgent)} · {maskIp(e.ip)}</td></tr>
            ))}
          </tbody></table></div>
        )}
      </Card>
    </div>
  );
}
