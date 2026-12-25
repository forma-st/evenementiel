"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { CommandPalette, openPalette } from "@/components/CommandPalette";

export type Badges = { lateTasks: number; unreadMessages: number; unreadNotifs: number; teamRequests: number; gearRequests: number; giftRequests: number };

/** Emoji de chaque rubrique (plus parlant que des pictogrammes au trait). */
const EMOJI: Record<string, string> = {
  "/": "🏠", "/assistant": "✨", "/notifications": "🔔", "/messages": "💬", "/prestations": "🎉", "/agenda": "📅", "/clients": "👥",
  "/emails": "✉️", "/taches": "✅", "/devis": "📝", "/factures": "🧾", "/catalogue": "📚", "/comptabilite": "📊",
  "/contrats": "📜", "/signatures": "✍️", "/galeries": "📸", "/materiel": "🔊", "/preparer": "📋", "/installations": "🎚️", "/questionnaires": "🗳️", "/parametres": "⚙️", "/bons-cadeaux": "🎁", "/equipe/demandes": "🙋",
};
const Emo = ({ href, big = false }: { href: string; big?: boolean }) => <span aria-hidden className={`shrink-0 leading-none ${big ? "text-[21px]" : "text-base"}`}>{EMOJI[href] ?? "•"}</span>;

type Item = { group?: string; href: string; label: string; icon: string; badge?: keyof Badges; badgeColor?: string };

export function Sidebar({ user, mail, badges: initial, show }: {
  user: { name: string; role: string; roleLabel: string };
  mail: boolean;
  badges: Badges;
  show: { quotes: boolean; questionnaires: boolean; signatures: boolean; accounting: boolean; chat: boolean };
}) {
  const path = usePathname();
  const [badges, setBadges] = useState(initial);
  useEffect(() => setBadges(initial), [initial]);

  // rafraîchit les compteurs toutes les 30 secondes
  useEffect(() => {
    const tick = async () => {
      try {
        const r = await fetch("/api/badges", { cache: "no-store" });
        if (r.ok) setBadges(await r.json());
      } catch {}
    };
    const t = setInterval(tick, 30_000);
    const onFocus = () => tick();
    window.addEventListener("focus", onFocus);
    return () => { clearInterval(t); window.removeEventListener("focus", onFocus); };
  }, []);

  // rubriques classées par moment de travail
  const items: Item[] = [
    { group: "Au quotidien", href: "/", label: "Tableau de bord", icon: "home" },
    { group: "Au quotidien", href: "/prestations", label: "Prestations", icon: "headphones" },
    { group: "Au quotidien", href: "/agenda", label: "Agenda", icon: "calendar" },
    { group: "Au quotidien", href: "/taches", label: "Tâches", icon: "check", badge: "lateTasks", badgeColor: "bg-brand-600" },
    { group: "Au quotidien", href: "/notifications", label: "Notifications", icon: "bell", badge: "unreadNotifs", badgeColor: "bg-link-600" },
    { group: "Au quotidien", href: "/assistant", label: "Assistant", icon: "search" },
    { group: "Jour J", href: "/installations", label: "Installation", icon: "layers" },
    { group: "Jour J", href: "/materiel", label: "Matériel", icon: "box", badge: "gearRequests", badgeColor: "bg-amber-500" },
    { group: "Jour J", href: "/preparer", label: "Préparation", icon: "clipboard" },
    { group: "Jour J", href: "/galeries", label: "Galeries", icon: "camera" },
    ...(show.questionnaires ? [{ group: "Jour J", href: "/questionnaires", label: "Questionnaires", icon: "form" }] : []),
    { group: "Clients et ventes", href: "/clients", label: "Clients", icon: "users" },
    ...(show.quotes ? [{ group: "Clients et ventes", href: "/devis", label: "Devis", icon: "file" }, { group: "Clients et ventes", href: "/factures", label: "Factures", icon: "receipt" }, { group: "Clients et ventes", href: "/catalogue", label: "Catalogue", icon: "list" }] : []),
    ...(show.signatures ? [{ group: "Clients et ventes", href: "/contrats", label: "Contrats", icon: "pen" }, { group: "Clients et ventes", href: "/signatures", label: "Signatures", icon: "signature" }] : []),
    { group: "Clients et ventes", href: "/emails", label: "E-mails groupés", icon: "send" },
    { group: "Clients et ventes", href: "/bons-cadeaux", label: "Bons cadeaux", icon: "gift", badge: "giftRequests", badgeColor: "bg-amber-500" },
    ...(show.chat ? [{ group: "Équipe et gestion", href: "/messages", label: "Messages", icon: "chat", badge: "unreadMessages" as const, badgeColor: "bg-link-600" }] : []),
    { group: "Équipe et gestion", href: "/equipe/demandes", label: "Demandes équipe", icon: "users", badge: "teamRequests", badgeColor: "bg-amber-500" },
    ...(show.accounting ? [{ group: "Équipe et gestion", href: "/comptabilite", label: "Comptabilité", icon: "chart" }] : []),
    { group: "Équipe et gestion", href: "/parametres", label: "Paramètres", icon: "settings" },
  ];
  // onglets du bas sur téléphone : les rubriques du quotidien ; le reste dans « Plus »
  const tabs: (Item & { short?: string })[] = [
    { href: "/", label: "Accueil", icon: "home" },
    { href: "/prestations", label: "Prestations", icon: "headphones" },
    { href: "/agenda", label: "Agenda", icon: "calendar" },
    { href: "/taches", label: "Tâches", icon: "check", badge: "lateTasks" },
  ];
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [path]);
  useEffect(() => { if (!more) return; const k = (e: KeyboardEvent) => e.key === "Escape" && setMore(false); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [more]);
  const moreBadge = items.filter((i) => !tabs.some((t) => t.href === i.href) && i.href !== "/notifications").reduce((a, i) => a + (i.badge ? badges[i.badge] : 0), 0);
  const active = (h: string) => (h === "/" ? path === "/" : path === h || path.startsWith(h + "/"));
  const [wide, setWide] = useState(false);
  const [tip, setTip] = useState<{ label: string; top: number } | null>(null);
  useEffect(() => { try { setWide(localStorage.getItem("nav") === "full"); } catch {} }, []);
  const toggle = () => { setTip(null); return setWide((w) => { try { localStorage.setItem("nav", w ? "rail" : "full"); } catch {} return !w; }); };
  const create = [
    { label: "Nouvelle prestation", href: "/prestations/nouveau", emoji: "🎉" },
    { label: "Nouveau client", href: "/clients/nouveau", emoji: "👥" },
    { label: "Nouveau rendez-vous", href: "/agenda/nouveau", emoji: "📅" },
    ...(show.quotes ? [{ label: "Nouveau devis", href: "/devis/nouveau", emoji: "📝" }, { label: "Nouvelle facture", href: "/factures/nouvelle", emoji: "🧾" }] : []),
    { label: "Nouvelle galerie", href: "/galeries/nouvelle", emoji: "📸" },
    ...(show.signatures ? [{ label: "Nouveau document à signer", href: "/signatures/nouveau", emoji: "✍️" }] : []),
  ];
  const navList = [...items.map((i) => ({ label: i.label, href: i.href, emoji: EMOJI[i.href] ?? "•" })), { label: "Mon compte", href: "/parametres/compte", emoji: "👤" }];
  const initials = user.name.split(/\s+/).map((x) => x[0]).slice(0, 2).join("").toUpperCase();
  const hint = (label: string) => ({
    onMouseEnter: (e: React.MouseEvent<HTMLElement>) => { if (!wide) { const r = e.currentTarget.getBoundingClientRect(); setTip({ label, top: r.top + r.height / 2 }); } },
    onMouseLeave: () => setTip(null),
  });

  return (
    <>
      {/* téléphone : barre du haut compacte + onglets en bas (pouce) + menu « Plus » */}
      <header className="nav-navy sticky top-0 z-30 flex items-center gap-2 px-4 pt-[max(.75rem,env(safe-area-inset-top))] pb-3 print:hidden md:hidden">
        <Link href="/" aria-label="Tableau de bord" className="mr-auto"><Logo className="h-8" /></Link>
        <button type="button" onClick={openPalette} aria-label="Rechercher" className="flex h-11 w-11 items-center justify-center rounded-xl text-[rgba(255,255,255,.85)] hover:bg-[rgba(255,255,255,.12)]"><Icon name="search" className="h-5 w-5" /></button>
        <Link href="/notifications" aria-label={`Notifications${badges.unreadNotifs ? ` (${badges.unreadNotifs} non lues)` : ""}`} className="relative flex h-11 w-11 items-center justify-center rounded-xl text-[rgba(255,255,255,.85)] hover:bg-[rgba(255,255,255,.12)]">
          <Emo href="/notifications" big />
          {badges.unreadNotifs > 0 && <span className="absolute top-1 right-1 rounded-full bg-rose-500 px-1.5 text-[10px] leading-4 font-semibold text-white">{badges.unreadNotifs > 99 ? "99+" : badges.unreadNotifs}</span>}
        </Link>
        <ThemeSwitch cycle />
      </header>
      <nav aria-label="Navigation principale" className="nav-navy fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-[rgba(255,255,255,.10)] pb-[env(safe-area-inset-bottom)] print:hidden md:hidden">
        {tabs.map((i) => {
          const n = i.badge ? badges[i.badge] : 0;
          const on = !more && active(i.href);
          return (
            <Link key={i.href} href={i.href} aria-current={on ? "page" : undefined} onClick={() => setMore(false)} className={`relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] ${on ? "font-semibold text-white" : "text-[rgba(255,255,255,.70)]"}`}>
              <span className={`flex h-8 w-12 items-center justify-center rounded-full ${on ? "bg-[rgba(255,255,255,.18)]" : ""}`}><Emo href={i.href} big /></span>
              {i.short ?? i.label}
              {n > 0 && <span className="absolute top-1 left-[calc(50%+8px)] rounded-full bg-rose-500 px-1.5 text-[10px] leading-4 font-semibold text-white">{n > 99 ? "99+" : n}</span>}
            </Link>
          );
        })}
        <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} aria-controls="menu-plus" className={`relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] ${more || !tabs.some((i) => active(i.href)) ? "font-semibold text-white" : "text-[rgba(255,255,255,.70)]"}`}>
          <span className={`flex h-8 w-12 items-center justify-center rounded-full text-lg leading-none ${more ? "bg-[rgba(255,255,255,.18)]" : ""}`} aria-hidden>{more ? "✕" : "☰"}</span>
          Plus
          {moreBadge > 0 && !more && <span className="absolute top-1 left-[calc(50%+8px)] h-2.5 w-2.5 rounded-full bg-rose-500" />}
        </button>
      </nav>
      {more && (
        <div id="menu-plus" role="dialog" aria-modal="true" aria-label="Toutes les rubriques" className="fixed inset-x-0 top-0 bottom-[calc(56px+env(safe-area-inset-bottom))] z-30 overflow-y-auto bg-[color:var(--page-bg,#f3f6fb)] px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-6 md:hidden">
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-sky-300 to-blue-500 font-semibold text-white">{initials}</span>
            <div className="min-w-0 flex-1"><div className="truncate font-semibold">{user.name}</div><div className="truncate text-xs text-slate-500">{user.roleLabel} · e-mails {mail ? "activés" : "en simulation"}</div></div>
            <form action="/logout" method="post"><button className="btn-secondary min-h-11 text-sm">Se déconnecter</button></form>
          </div>
          <ul className="grid grid-cols-3 gap-2">
            {items.filter((i) => !tabs.some((t) => t.href === i.href)).map((i, k, list) => {
              const n = i.badge ? badges[i.badge] : 0;
              return (
                <Fragment key={i.href}>
                {i.group !== list[k - 1]?.group && <li className="col-span-3 pt-3 text-sm font-semibold text-slate-600 first:pt-0">{i.group}</li>}
                <li>
                  <Link href={i.href} onClick={() => setMore(false)} aria-current={active(i.href) ? "page" : undefined} className={`relative flex min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-2xl px-1 text-center text-xs font-medium ring-1 ${active(i.href) ? "bg-brand-50 text-brand-700 ring-brand-500" : "card ring-slate-200"}`}>
                    <Emo href={i.href} big />{i.label}
                    {n > 0 && <span className="absolute top-1.5 right-1.5 rounded-full bg-rose-500 px-1.5 text-[10px] leading-4 font-semibold text-white">{n > 99 ? "99+" : n}</span>}
                  </Link>
                </li>
                </Fragment>
              );
            })}
            <li><Link href="/parametres/compte" onClick={() => setMore(false)} className="card relative flex min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-2xl px-1 text-center text-xs font-medium ring-1 ring-slate-200"><span aria-hidden className="text-[21px] leading-none">👤</span>Mon compte</Link></li>
          </ul>
        </div>
      )}

      {/* ordinateur et tablette : rail flottant */}
      <aside className={`nav-navy nav-rail sticky top-3 z-30 m-3 mr-0 hidden h-[calc(100vh-1.5rem)] shrink-0 flex-col rounded-[28px] py-4 shadow-[0_20px_50px_-20px_rgba(11,22,48,.7)] transition-[width] duration-200 print:hidden md:flex ${wide ? "w-60" : "w-[76px]"}`}>
        <div className={`flex items-center ${wide ? "justify-between px-4" : "justify-center"}`}>
          {wide ? <Logo className="h-9" /> : <Link href="/" aria-label="Tableau de bord" className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl bg-[#fff] p-1 shadow-lg">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/api/logo?mark=1" alt="Logo" className="h-full w-full object-contain" /></Link>}
          {wide && <button onClick={toggle} aria-label="Réduire le menu" className="rounded-lg p-1.5 text-[rgba(255,255,255,.70)] hover:bg-[rgba(255,255,255,.10)] hover:text-[#fff]"><Icon name="chevronLeft" className="h-4 w-4" /></button>}
        </div>
        <button type="button" onClick={openPalette} aria-label="Rechercher (Ctrl K)" aria-keyshortcuts="Control+K Meta+K" {...hint("Rechercher · Ctrl K")}
          className={`mt-4 flex shrink-0 items-center gap-2 rounded-2xl bg-[rgba(255,255,255,.12)] text-sm text-[rgba(255,255,255,.85)] ring-1 ring-[rgba(255,255,255,.14)] transition hover:bg-[rgba(255,255,255,.2)] ${wide ? "mx-3 px-3 py-2" : "mx-auto h-10 w-10 justify-center"}`}>
          <Icon name="search" className="h-4 w-4" />
          {wide && <><span className="flex-1 text-left">Rechercher…</span><kbd className="rounded border border-[rgba(255,255,255,.25)] px-1 text-[10px]">Ctrl K</kbd></>}
        </button>
        <nav className={`mt-3 flex flex-1 flex-col gap-1 overflow-y-auto ${wide ? "px-3" : "items-center px-2"} pb-6 [scrollbar-width:none] [mask-image:linear-gradient(to_bottom,#000_calc(100%-28px),transparent)]`}>
          {items.map((i, k) => {
            const n = i.badge ? badges[i.badge] : 0;
            const on = active(i.href);
            return (
              <Fragment key={i.href}>
              {k > 0 && i.group !== items[k - 1].group && (wide ? <div className="px-3 pt-3 pb-1 text-xs font-medium text-[rgba(255,255,255,.65)]">{i.group}</div> : <div aria-hidden className="my-1 h-px w-7 shrink-0 bg-[rgba(255,255,255,.28)]" />)}
              <Link href={i.href} aria-label={i.label} {...hint(i.label)}
                className={`relative flex shrink-0 items-center gap-3 rounded-2xl text-sm transition ${wide ? "px-3 py-2" : "h-10 w-10 justify-center [@media(max-height:960px)]:h-8 [@media(max-height:960px)]:rounded-xl"} ${on ? "nav-on font-medium text-white" : `text-[rgba(255,255,255,.80)] hover:bg-[rgba(255,255,255,.16)] hover:text-[#fff] ${wide ? "" : "bg-[rgba(255,255,255,.07)]"}`}`}>
                <Emo href={i.href} big={!wide} />
                {wide && <span className="truncate">{i.label}</span>}
                {n > 0 && <span className={`rounded-full bg-rose-500 px-1.5 text-[10px] leading-4 font-semibold text-white ${wide ? "ml-auto" : "absolute -top-0.5 -right-0.5"}`}>{n > 99 ? "99+" : n}</span>}
              </Link>
              </Fragment>
            );
          })}
        </nav>
        <div className={`mt-3 flex flex-col gap-2 border-t border-[rgba(255,255,255,.10)] pt-3 ${wide ? "px-4" : "items-center"}`}>
          {!wide && <button onClick={toggle} aria-label="Afficher les libellés" {...hint("Afficher les libellés")} className="flex h-9 w-9 items-center justify-center rounded-xl text-[rgba(255,255,255,.70)] hover:bg-[rgba(255,255,255,.10)] hover:text-[#fff]"><Icon name="chevronRight" className="h-4 w-4" /></button>}
          {wide ? <ThemeSwitch full /> : <ThemeSwitch cycle />}
          {wide && <div className={`rounded-lg px-3 py-2 text-xs ${mail ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>E-mails : {mail ? "envoi activé" : "mode simulation"}</div>}
          <div className={`flex items-center gap-2 ${wide ? "" : "flex-col"}`}>
            <Link href="/parametres/compte" {...hint(`${user.name} · ${user.roleLabel}${mail ? "" : " · e-mails en simulation"}`)} className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-300 to-blue-500 text-sm font-semibold text-white ring-2 ring-[rgba(255,255,255,.30)]">
              {initials}{!mail && !wide && <span className="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full bg-amber-400 ring-2 ring-[#1a4bab]" />}
            </Link>
            {wide && <div className="min-w-0 flex-1 text-sm"><div className="truncate font-medium text-white">{user.name}</div><div className="truncate text-xs text-[rgba(255,255,255,.60)]">{user.roleLabel}</div></div>}
            <form action="/logout" method="post"><button aria-label="Se déconnecter" {...hint("Se déconnecter")} className="flex h-9 w-9 items-center justify-center rounded-xl text-[rgba(255,255,255,.60)] hover:bg-[rgba(255,255,255,.10)] hover:text-[#fff]"><Icon name="logout" className="h-4 w-4" /></button></form>
          </div>
        </div>
      </aside>
      <CommandPalette nav={navList} actions={create} />
      {tip && <div role="tooltip" style={{ top: tip.top, left: 100 }} className="pointer-events-none fixed z-50 -translate-y-1/2 rounded-lg bg-[#0b1630] px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-white shadow-lg">{tip.label}</div>}
    </>
  );
}
