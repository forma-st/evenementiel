"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { saveStage, sendToField } from "@/app/(staff)/prestations/[id]/installation/actions";
import { EMPTY_VISIT, type Analysis, type Gear, type Photo, type StageData, type Visit } from "@/lib/stage/types";
import type { Cat } from "@/lib/stage/advise";
import { soundCap } from "@/lib/stage/advise";
import { PageHeader } from "@/components/ui";
import { FormulaTab } from "./FormulaTab";
import { VisitTab } from "./VisitTab";
import { PlanTab } from "./PlanTab";

export type Setter = (f: (d: StageData) => StageData, history?: boolean) => void;
const TABS = [["formule", "Formule"], ["visite", "Visite"], ["plan", "Plan"]] as const;
type Tab = (typeof TABS)[number][0];
type Save = "idle" | "wait" | "busy" | "ok" | "offline" | "conflict" | "error";

export function InstallationApp(p: {
  id: string; title: string; subtitle: string; gear: Gear[]; data: StageData; visit: Visit; photos: Photo[]; analysis: Analysis | null; rev: number; updatedBy: string | null; saved: boolean;
  catalog: Cat[]; eventType: string; canQuote: boolean; ai: boolean; canUpload: boolean; reserved: Record<string, number>;
}) {
  const [data, setData] = useState(p.data);
  const [visit, setVisitState] = useState(p.visit ?? EMPTY_VISIT);
  const [past, setPast] = useState<StageData[]>([]);
  const [tab, setTab] = useState<Tab>(p.saved ? "plan" : "formule");
  const [save, setSave] = useState<Save>("idle");
  const [msg, setMsg] = useState("");
  const rev = useRef(p.rev), latest = useRef({ data, visit }), dirty = useRef(false), busy = useRef(false), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const key = `installation-${p.id}`;
  latest.current = { data, visit };
  const conflict = useRef(false);

  const flush = useCallback(async (force = false) => {
    clearTimeout(timer.current);
    if (busy.current || (!dirty.current && !force)) return;
    busy.current = true; dirty.current = false; setSave("busy");
    const sent = latest.current;
    try {
      const r = await saveStage(p.id, rev.current, sent.data, sent.visit, force);
      if (r.ok) { rev.current = r.rev; conflict.current = false; setSave("ok"); try { localStorage.removeItem(key); } catch {} }
      else { dirty.current = true; conflict.current = !!r.conflict; setMsg(r.error); setSave(r.conflict ? "conflict" : "error"); }
      busy.current = false;
      if (r.ok && dirty.current) timer.current = setTimeout(() => flush(), 600);
    } catch { busy.current = false; dirty.current = true; setSave("offline"); }
  }, [p.id, key]);

  const touch = useCallback(() => {
    dirty.current = true;
    if (!conflict.current) setSave("wait");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { try { localStorage.setItem(key, JSON.stringify({ rev: rev.current, ...latest.current })); } catch {} if (!conflict.current) flush(); }, 900);
  }, [flush, key]);
  const set = useCallback<Setter>((f, history = true) => { const before = latest.current.data; if (history) setPast((h) => [...h.slice(-39), before]); setData((d) => f(d)); touch(); }, [touch]);
  const setVisit = useCallback((v: Partial<Visit>) => { setVisitState((x) => ({ ...x, ...v })); touch(); }, [touch]);
  const undo = () => { const prev = past[past.length - 1]; if (!prev) return; setPast(past.slice(0, -1)); setData(prev); touch(); };

  useEffect(() => {
    // travail fait sans réseau : repris si personne n'a modifié le plan depuis
    try { const l = JSON.parse(localStorage.getItem(key) ?? "null"); if (l?.data?.v && l.rev === p.rev) { setData(l.data); setVisitState(l.visit); dirty.current = true; setSave("wait"); timer.current = setTimeout(() => flush(), 500); } } catch {}
    const h = window.location.hash.slice(1); if (TABS.some(([t]) => t === h)) setTab(h as Tab);
    const on = () => flush(), bye = (e: BeforeUnloadEvent) => { if (dirty.current) e.preventDefault(); };
    window.addEventListener("online", on); window.addEventListener("beforeunload", bye);
    return () => { window.removeEventListener("online", on); window.removeEventListener("beforeunload", bye); clearTimeout(timer.current); if (dirty.current) flush(); };
  }, [flush, key, p.rev]);

  const go = (t: Tab) => { setTab(t); history.replaceState(null, "", `#${t}`); window.scrollTo({ top: 0 }); };
  const [leaving, setLeaving] = useState(false);
  /** Enregistre, transmet le choix à l'assistant technique, puis l'ouvre. */
  const field = async () => {
    setLeaving(true);
    await flush();
    if (dirty.current || conflict.current) { setLeaving(false); return; }
    try { const r = await sendToField(p.id, latest.current.data); if (!r.ok) throw new Error(r.error); window.location.href = `/technique/${p.id}#brancher`; }
    catch (e) { setMsg((e as Error).message || "L'assistant technique n'a pas pu s'ouvrir. Réessayez."); setSave("error"); setLeaving(false); }
  };
  const cap = soundCap(p.gear, data.gear, data.use, data.out);
  const state = { idle: p.updatedBy ? `Dernière modification : ${p.updatedBy}` : "", wait: "Modifications en cours", busy: "Enregistrement", ok: "Enregistré", offline: "Hors connexion : gardé sur cet appareil", conflict: "", error: msg }[save];

  return (
    <div className="pb-6">
      <PageHeader title={p.title} subtitle={p.subtitle} actions={<p role="status" className={`text-sm ${save === "offline" || save === "error" ? "font-medium text-amber-700" : "text-slate-500"}`}>{state}</p>} />
      {save === "conflict" && <div role="alert" className="mb-4 flex flex-wrap items-center gap-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200"><span className="flex-1">{msg} Que gardez-vous ?</span><button type="button" className="btn-secondary min-h-11" onClick={() => { dirty.current = false; try { localStorage.removeItem(key); } catch {} window.location.reload(); }}>Sa version</button><button type="button" className="btn-primary min-h-11" onClick={() => { setSave("busy"); flush(true); }}>La mienne</button></div>}
      <div className="sticky top-14 z-20 -mx-4 mb-5 flex gap-2 overflow-x-auto bg-[var(--page-bg)] px-4 py-2 md:top-0 md:mx-0 md:px-0">
        <div role="tablist" aria-label="Étapes de l'installation" className="flex min-w-max flex-1 gap-1 rounded-2xl bg-white p-1 shadow-sm ring-1 ring-slate-200">
          {TABS.map(([t, l]) => <button key={t} id={`tab-${t}`} role="tab" type="button" aria-selected={tab === t} aria-controls="panneau" onClick={() => go(t)} className={`min-h-11 flex-1 rounded-xl px-4 text-sm font-semibold whitespace-nowrap ${tab === t ? "bg-brand-600 text-[#fff]" : "text-slate-600 hover:bg-slate-50"}`}>{l}</button>)}
        </div>
        <button type="button" onClick={field} disabled={leaving} className="btn-secondary min-h-[52px] shrink-0 rounded-2xl">{leaving ? "Ouverture…" : <><span className="sm:hidden">Terrain</span><span className="hidden sm:inline">Passer au terrain</span></>}</button>
      </div>
      <div id="panneau" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === "formule" && <FormulaTab {...{ visit, setVisit, id: p.id, gear: p.gear, data, set, cap, catalog: p.catalog, eventType: p.eventType, canQuote: p.canQuote, reserved: p.reserved, next: () => go("visite") }} />}
        {tab === "visite" && <VisitTab {...{ id: p.id, gear: p.gear, data, set, visit, setVisit, photos: p.photos, analysis: p.analysis, ai: p.ai, canUpload: p.canUpload, before: () => flush(), next: () => go("plan") }} />}
        {tab === "plan" && <PlanTab {...{ title: p.title, gear: p.gear, data, set, undo, canUndo: past.length > 0, cap }} />}
      </div>
    </div>
  );
}
