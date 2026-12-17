"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SearchHit } from "@/app/api/recherche/route";

type Entry = SearchHit & { emoji?: string };

/** Ouvre la palette depuis n'importe quel bouton : window.dispatchEvent(new Event("open-palette")). */
export const openPalette = () => window.dispatchEvent(new Event("open-palette"));

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * Palette de commandes (Ctrl+K / ⌘K ou « / ») : recherche clients, prestations, devis, factures,
 * créations rapides et navigation, entièrement au clavier.
 */
export function CommandPalette({ nav, actions }: { nav: { label: string; href: string; emoji: string }[]; actions: { label: string; href: string; emoji: string }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const back = useRef<HTMLElement | null>(null);

  const show = useCallback(() => { back.current = document.activeElement as HTMLElement | null; setOpen(true); }, []);
  const close = useCallback(() => { setOpen(false); setQ(""); setHits([]); setSel(0); back.current?.focus?.(); }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName);
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) { e.preventDefault(); setOpen((o) => { if (!o) back.current = document.activeElement as HTMLElement | null; return !o; }); }
      else if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey) { e.preventDefault(); show(); }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("open-palette", show);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("open-palette", show); };
  }, [show]);

  useEffect(() => { if (open) setTimeout(() => input.current?.focus(), 0); }, [open]);

  // recherche serveur (avec délai pour ne pas interroger à chaque touche)
  useEffect(() => {
    if (q.trim().length < 2) { setHits([]); setLoading(false); return; }
    setLoading(true);
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/recherche?q=${encodeURIComponent(q.trim())}`, { signal: ctl.signal, cache: "no-store" });
        if (r.ok) setHits((await r.json()).hits ?? []);
      } catch {}
      setLoading(false);
    }, 180);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [q]);

  const entries: Entry[] = useMemo(() => {
    const n = norm(q.trim());
    const match = (l: string) => !n || norm(l).includes(n);
    return [
      ...hits,
      ...actions.filter((a) => match(a.label)).map((a) => ({ group: "Créer", label: a.label, href: a.href, emoji: a.emoji })),
      ...nav.filter((a) => match(a.label)).map((a) => ({ group: "Aller à", label: a.label, href: a.href, emoji: a.emoji })),
    ];
  }, [q, hits, actions, nav]);

  useEffect(() => setSel(0), [q, hits.length]);
  useEffect(() => { listRef.current?.querySelector(`[data-i="${sel}"]`)?.scrollIntoView({ block: "nearest" }); }, [sel]);

  const go = (e?: Entry) => { if (!e) return; close(); router.push(e.href); };

  if (!open) return null;
  let last = "";
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-[rgba(11,22,48,.45)] p-3 pt-[12vh] backdrop-blur-[2px] print:hidden" onMouseDown={close}>
      <div role="dialog" aria-modal="true" aria-label="Recherche et commandes" onMouseDown={(e) => e.stopPropagation()}
        className="card flex max-h-[70vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl p-0 shadow-2xl ring-1 ring-slate-200">
        <div className="flex items-center gap-3 border-b border-slate-100 px-4">
          <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-slate-400" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>
          <input ref={input} autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Client, prestation, devis… ou une action"
            role="combobox" aria-expanded="true" aria-controls="palette-list" aria-activedescendant={entries[sel] ? `pal-${sel}` : undefined} aria-autocomplete="list"
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(s + 1, entries.length - 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
              else if (e.key === "Enter") { e.preventDefault(); go(entries[sel]); }
              else if (e.key === "Escape") { e.preventDefault(); close(); }
            }}
            className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-slate-400" />
          {loading && <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-slate-300 border-t-transparent" aria-hidden />}
          <kbd className="hidden rounded-md border border-slate-200 px-1.5 py-0.5 text-[11px] text-slate-500 sm:block">Échap</kbd>
        </div>
        <ul id="palette-list" ref={listRef} role="listbox" aria-label="Résultats" className="overflow-y-auto overscroll-contain p-2">
          {entries.length === 0 && <li className="px-3 py-8 text-center text-sm text-slate-500">{loading ? "Recherche…" : `Aucun résultat pour « ${q} ».`}</li>}
          {entries.map((e, i) => {
            const head = e.group !== last ? e.group : null;
            last = e.group;
            return (
              <li key={`${e.group}-${e.href}-${i}`} role="presentation">
                {head && <div className="px-3 pt-3 pb-1 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">{head}</div>}
                <div id={`pal-${i}`} data-i={i} role="option" aria-selected={i === sel} onMouseMove={() => setSel(i)} onClick={() => go(e)}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 ${i === sel ? "bg-brand-50 text-brand-800" : ""}`}>
                  {e.emoji && <span aria-hidden className="w-5 text-center">{e.emoji}</span>}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{e.label}</div>
                    {e.sub && <div className="truncate text-xs text-slate-500">{e.sub}</div>}
                  </div>
                  {i === sel && <span aria-hidden className="text-xs text-slate-400">↵</span>}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="hidden items-center gap-4 border-t border-slate-100 px-4 py-2 text-[11px] text-slate-500 sm:flex">
          <span><kbd className="font-sans">↑↓</kbd> naviguer</span><span><kbd className="font-sans">↵</kbd> ouvrir</span><span><kbd className="font-sans">Ctrl K</kbd> ou <kbd className="font-sans">/</kbd> depuis n'importe où</span>
        </div>
      </div>
    </div>
  );
}
