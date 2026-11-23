"use client";
import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import { addOffer, deleteInvestItem, orderItems, receiveItem, refreshOffers, removeOffer, saveInvestItem, setInvestStatus } from "@/app/(staff)/materiel/investissements/actions";
import { SHOPS, shopOf } from "@/lib/shops";
import { toast } from "@/lib/toast";

export type Offer = { id: string; shop: string; url: string | null; price: number; used: boolean; checkedAt: string };
export type Inv = { id: string; name: string; brand: string | null; category: string; quantity: number; priority: string; status: string; reason: string | null; paidPrice: number | null; shop: string | null; orderedAt: string | null; receivedAt: string | null; author: string | null; offers: Offer[] };
type Cat = { id: string; label: string; icon: string };

const eur = (n: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
const PRIO: Record<string, [string, string]> = { URGENT: ["🔴 Urgent", "bg-rose-100 text-rose-700"], BIENTOT: ["🟠 Bientôt", "bg-amber-100 text-amber-800"], PLUS_TARD: ["🟢 Plus tard", "bg-emerald-100 text-emerald-700"] };
const STATUS: Record<string, string> = { IDEE: "Idée", A_COMMANDER: "À commander", COMMANDE: "Commandé", RECU: "Reçu", ABANDON: "Abandonné" };
const best = (i: Inv) => (i.offers.length ? [...i.offers].sort((a, b) => a.price - b.price)[0] : null);
const cost = (i: Inv) => (i.paidPrice ?? best(i)?.price ?? 0) * i.quantity;

function ItemForm({ cats, item, done }: { cats: Cat[]; item?: Inv; done: () => void }) {
  const [state, run, pending] = useActionState(saveInvestItem.bind(null, item?.id ?? null), null);
  useEffect(() => { if (state?.ok) done(); }, [state, done]);
  return (
    <form action={run} className="grid gap-2 sm:grid-cols-6">
      <input name="name" required defaultValue={item?.name} placeholder="Matériel (ex. Enceinte active 15 pouces)" className="input sm:col-span-2" />
      <input name="brand" defaultValue={item?.brand ?? ""} placeholder="Marque / modèle (ex. Yamaha DXR15 mkII)" className="input sm:col-span-2" />
      <select name="category" defaultValue={item?.category ?? "SONO"} className="input">{cats.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.label}</option>)}</select>
      <input name="quantity" type="number" min={1} defaultValue={item?.quantity ?? 1} className="input" aria-label="Quantité" />
      <select name="priority" defaultValue={item?.priority ?? "BIENTOT"} className="input sm:col-span-2">{Object.entries(PRIO).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
      <input name="reason" defaultValue={item?.reason ?? ""} placeholder="Pourquoi ? (ex. 3e enceinte pour les mariages de 150+)" className="input sm:col-span-4" />
      {!item && <><input name="url" type="url" placeholder="Lien produit (facultatif) : Thomann, Sonovente, Bax…" className="input sm:col-span-4" /><input name="price" inputMode="decimal" placeholder="Prix TTC (€)" className="input sm:col-span-2" /></>}
      <div className="flex items-center gap-2 sm:col-span-6"><button className="btn-primary py-1.5 text-sm" disabled={pending}>{pending ? "…" : item ? "Enregistrer" : "Ajouter à la liste"}</button><button type="button" onClick={done} className="btn-secondary py-1.5 text-sm">Annuler</button>{state?.error && <span className="text-sm text-rose-700">{state.error}</span>}</div>
    </form>
  );
}

function OfferForm({ itemId }: { itemId: string }) {
  const [state, run, pending] = useActionState(addOffer.bind(null, itemId), null);
  const [k, setK] = useState(0);
  useEffect(() => { if (state?.ok) { setK((x) => x + 1); toast("Offre ajoutée", { tone: "success" }); } }, [state]);
  return (
    <form key={k} action={run} className="flex flex-wrap items-center gap-2">
      <input name="url" type="url" placeholder="Coller le lien du produit" className="input min-w-56 flex-1 py-1.5 text-sm" />
      <select name="shop" defaultValue="" className="input w-auto py-1.5 text-sm" aria-label="Boutique"><option value="">Boutique (auto)</option>{SHOPS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}<option value="AUTRE">Autre</option></select>
      <input name="price" inputMode="decimal" placeholder="Prix TTC" className="input w-24 py-1.5 text-sm" />
      <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="used" className="accent-brand-600" /> occasion</label>
      <button className="btn-secondary py-1.5 text-sm" disabled={pending}>{pending ? "Recherche du prix…" : "+ Offre"}</button>
      {state?.error && <span className="w-full text-xs text-amber-700">{state.error}</span>}
    </form>
  );
}

function Receive({ item, parc, done }: { item: Inv; parc: { id: string; name: string }[]; done: () => void }) {
  const [state, run, pending] = useActionState(receiveItem.bind(null, item.id), null);
  useEffect(() => { if (state?.ok) { toast("Matériel reçu", { body: "Ajouté au parc.", tone: "success" }); done(); } }, [state, done]);
  const match = parc.find((p) => p.name.toLowerCase() === item.name.toLowerCase());
  return (
    <form action={run} className="grid gap-2 rounded-xl bg-emerald-50/60 p-3 text-sm ring-1 ring-emerald-200 sm:grid-cols-2">
      <label className="block"><span className="label">Prix payé TTC (par unité)</span><input name="price" inputMode="decimal" defaultValue={item.paidPrice ?? ""} className="input" /></label>
      <label className="block"><span className="label">Dans le parc</span><select name="equipmentId" defaultValue={match?.id ?? ""} className="input"><option value="">Nouvel article « {item.name} »</option>{parc.map((p) => <option key={p.id} value={p.id}>+{item.quantity} sur « {p.name} »</option>)}</select></label>
      <label className="flex items-center gap-2"><input type="checkbox" name="toParc" defaultChecked className="h-4 w-4 accent-brand-600" /> Ajouter au parc matériel</label>
      <label className="flex items-center gap-2"><input type="checkbox" name="expense" defaultChecked className="h-4 w-4 accent-brand-600" /> Enregistrer la dépense en comptabilité</label>
      <div className="flex gap-2 sm:col-span-2"><button className="btn-primary py-1.5 text-sm" disabled={pending}>✅ Valider la réception</button><button type="button" onClick={done} className="btn-secondary py-1.5 text-sm">Annuler</button>{state?.error && <span className="text-rose-700">{state.error}</span>}</div>
    </form>
  );
}

/** Liste d'investissement : idées d'achat, comparaison des boutiques, budget, commande et réception. */
export function InvestBoard({ items, cats, parc, manager, spentYear }: { items: Inv[]; cats: Cat[]; parc: { id: string; name: string }[]; manager: boolean; spentYear: number }) {
  const [adding, setAdding] = useState(false);
  const [edit, setEdit] = useState<string | null>(null);
  const [recv, setRecv] = useState<string | null>(null);
  const [sel, setSel] = useState<Record<string, string | null>>({});
  const [show, setShow] = useState<"todo" | "ordered" | "done">("todo");
  const [pending, run] = useTransition();
  const todo = items.filter((i) => i.status === "IDEE" || i.status === "A_COMMANDER");
  const ordered = items.filter((i) => i.status === "COMMANDE");
  const done = items.filter((i) => i.status === "RECU" || i.status === "ABANDON");
  const by = (p: string) => todo.filter((i) => i.priority === p).reduce((a, i) => a + cost(i), 0);
  const list = show === "todo" ? todo : show === "ordered" ? ordered : done;
  const chosen = useMemo(() => todo.filter((i) => i.id in sel), [todo, sel]);
  const cart = useMemo(() => {
    const m = new Map<string, { total: number; lines: { name: string; qty: number; price: number; url: string | null }[] }>();
    for (const i of chosen) {
      const o = i.offers.find((x) => x.id === sel[i.id]) ?? best(i);
      const k = o ? shopOf(o.shop)?.name ?? o.shop : "Sans offre";
      const e = m.get(k) ?? { total: 0, lines: [] };
      e.total += (o?.price ?? 0) * i.quantity; e.lines.push({ name: `${i.name}${i.brand ? ` (${i.brand})` : ""}`, qty: i.quantity, price: o?.price ?? 0, url: o?.url ?? null });
      m.set(k, e);
    }
    return [...m.entries()];
  }, [chosen, sel]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[["🔴 Urgent", by("URGENT")], ["🟠 Bientôt", by("BIENTOT")], ["🟢 Plus tard", by("PLUS_TARD")], ["📦 Commandé, non reçu", ordered.reduce((a, i) => a + cost(i), 0)], ["✅ Acheté cette année", spentYear]].map(([l, n]) => (
          <div key={l as string} className={`rounded-2xl p-4 ${l === "🔴 Urgent" ? "tile-navy" : "card"}`}><div className={`text-xs ${l === "🔴 Urgent" ? "muted" : "text-slate-500"}`}>{l}</div><div className="text-2xl font-semibold tabular-nums">{eur(n as number)}</div></div>
        ))}
      </div>
      <p className="text-sm text-slate-500">Budget à prévoir : <b className="text-ink">{eur(todo.reduce((a, i) => a + cost(i), 0))}</b> TTC, calculé avec l&apos;offre la moins chère de chaque article.</p>

      <div className="flex flex-wrap items-center gap-2">
        {([["todo", `À acheter (${todo.length})`], ["ordered", `Commandé (${ordered.length})`], ["done", `Reçu / abandonné (${done.length})`]] as const).map(([k, l]) => <button key={k} onClick={() => setShow(k)} className={`rounded-full px-3 py-1.5 text-sm ring-1 ${show === k ? "bg-ink text-paper ring-ink" : "ring-slate-200"}`}>{l}</button>)}
        <button onClick={() => setAdding(true)} className="btn-primary ml-auto">+ Ajouter un achat</button>
      </div>
      {adding && <div className="card p-4"><ItemForm cats={cats} done={() => setAdding(false)} /></div>}

      {list.length === 0 ? <p className="card p-8 text-center text-sm text-slate-500">{show === "todo" ? "Rien sur la liste : ajoutez le matériel que vous aimeriez acheter." : "Aucun article."}</p> : (
        <ul className="space-y-3">
          {list.map((i) => {
            const b = best(i);
            const q = i.brand?.trim() || i.name;
            return (
              <li key={i.id} className={`card space-y-3 p-4 ${i.id in sel ? "ring-2 ring-brand-500" : ""}`}>
                {edit === i.id ? <ItemForm cats={cats} item={i} done={() => setEdit(null)} /> : (
                  <div className="flex flex-wrap items-start gap-3">
                    {show === "todo" && manager && <input type="checkbox" checked={i.id in sel} onChange={(e) => setSel((x) => { const n = { ...x }; if (e.target.checked) n[i.id] = b?.id ?? null; else delete n[i.id]; return n; })} className="mt-1 h-5 w-5 accent-brand-600" aria-label={`Commander ${i.name}`} />}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{i.quantity > 1 ? `${i.quantity} × ` : ""}{i.name}</span>{i.brand && <span className="text-sm text-slate-500">{i.brand}</span>}<span className={`badge ${PRIO[i.priority]?.[1]}`}>{PRIO[i.priority]?.[0]}</span>{i.status !== "IDEE" && <span className="badge bg-slate-100 text-slate-600">{STATUS[i.status]}</span>}</div>
                      {i.reason && <div className="text-sm text-slate-600">{i.reason}</div>}
                      <div className="text-xs text-slate-400">{cats.find((c) => c.id === i.category)?.label}{i.author ? ` · proposé par ${i.author}` : ""}{i.orderedAt ? ` · commandé le ${new Date(i.orderedAt).toLocaleDateString("fr-FR")}${i.shop ? ` chez ${shopOf(i.shop)?.name ?? i.shop}` : ""}` : ""}</div>
                    </div>
                    <div className="text-right"><div className="text-lg font-semibold tabular-nums">{cost(i) ? eur(cost(i)) : "—"}</div><div className="text-xs text-slate-500">{i.paidPrice ? "prix payé" : b ? `meilleure offre : ${shopOf(b.shop)?.name ?? b.shop}` : "pas encore d'offre"}</div></div>
                  </div>
                )}
                {i.offers.length > 0 && (
                  <ul className="divide-y divide-slate-100 rounded-xl text-sm ring-1 ring-slate-200">
                    {[...i.offers].sort((x, y) => x.price - y.price).map((o, k) => (
                      <li key={o.id} className="flex flex-wrap items-center gap-2 px-3 py-1.5">
                        {i.id in sel && <input type="radio" name={`o-${i.id}`} checked={(sel[i.id] ?? b?.id) === o.id} onChange={() => setSel((x) => ({ ...x, [i.id]: o.id }))} className="accent-brand-600" aria-label="Retenir cette offre" />}
                        <span className="font-medium">{shopOf(o.shop)?.name ?? o.shop}</span>{o.used && <span className="badge bg-sky-100 text-sky-800">occasion</span>}{k === 0 && i.offers.length > 1 && <span className="badge bg-emerald-100 text-emerald-700">la moins chère</span>}
                        <span className="ml-auto tabular-nums">{eur(o.price)}</span>
                        <span className="text-xs text-slate-400">{new Date(o.checkedAt).toLocaleDateString("fr-FR")}</span>
                        {o.url && <a href={o.url} target="_blank" rel="noopener noreferrer" className="text-xs text-link-600 hover:underline">Voir ↗</a>}
                        {show === "todo" && <button onClick={() => run(() => removeOffer(o.id))} className="text-xs text-slate-400 hover:text-rose-600" aria-label="Retirer l'offre">✕</button>}
                      </li>
                    ))}
                  </ul>
                )}
                {show === "todo" && edit !== i.id && (
                  <details className="text-sm">
                    <summary className="cursor-pointer text-link-600">Comparer les prix et ajouter une offre</summary>
                    <div className="mt-2 space-y-2">
                      <div className="flex flex-wrap gap-1.5">{SHOPS.map((s) => <a key={s.id} href={s.search(q)} target="_blank" rel="noopener noreferrer" className={`rounded-full px-2.5 py-1 text-xs ring-1 hover:bg-slate-50 ${s.used ? "ring-sky-200" : "ring-slate-200"}`}>🔎 {s.name}</a>)}</div>
                      <OfferForm itemId={i.id} />
                      <p className="text-xs text-slate-500">Collez le lien du produit : le prix est récupéré automatiquement quand la boutique le permet, sinon saisissez-le.</p>
                    </div>
                  </details>
                )}
                {recv === i.id && <Receive item={i} parc={parc} done={() => setRecv(null)} />}
                <div className="flex flex-wrap gap-3 text-xs">
                  {show === "todo" && <><button onClick={() => setEdit(i.id)} className="text-link-600 hover:underline">Modifier</button>{i.offers.some((o) => o.url) && <button onClick={() => run(async () => { await refreshOffers(i.id); toast("Prix actualisés", { tone: "success" }); })} className="text-link-600 hover:underline">↻ Actualiser les prix</button>}{i.status === "IDEE" && <button onClick={() => run(() => setInvestStatus(i.id, "A_COMMANDER"))} className="text-link-600 hover:underline">Marquer « à commander »</button>}<button onClick={() => run(() => setInvestStatus(i.id, "ABANDON"))} className="text-slate-500 hover:underline">Abandonner</button></>}
                  {show === "ordered" && manager && recv !== i.id && <button onClick={() => setRecv(i.id)} className="btn-primary py-1 text-xs">📦 Reçu</button>}
                  {show === "done" && <button onClick={() => run(() => deleteInvestItem(i.id))} className="text-slate-500 hover:text-rose-600">Supprimer</button>}
                  {show === "done" && i.status === "ABANDON" && <button onClick={() => run(() => setInvestStatus(i.id, "IDEE"))} className="text-link-600 hover:underline">Remettre sur la liste</button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {chosen.length > 0 && (
        <div className="sticky bottom-0 z-20 -mx-4 space-y-2 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur md:-mx-8 md:px-8">
          <div className="flex flex-wrap gap-3 text-sm">{cart.map(([shop, c]) => <span key={shop} className="rounded-lg bg-slate-50 px-2.5 py-1 ring-1 ring-slate-200"><b>{shop}</b> : {c.lines.length} article{c.lines.length > 1 ? "s" : ""}, {eur(c.total)}</span>)}</div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold">Commande : {eur(cart.reduce((a, [, c]) => a + c.total, 0))} TTC</span>
            <button type="button" onClick={async () => { await navigator.clipboard.writeText(cart.map(([shop, c]) => `${shop} (${eur(c.total)})\n${c.lines.map((l) => `- ${l.qty} × ${l.name} : ${eur(l.price)}${l.url ? ` ${l.url}` : ""}`).join("\n")}`).join("\n\n")); toast("Liste de commande copiée", { tone: "success" }); }} className="btn-secondary py-1.5 text-sm">📋 Copier la liste</button>
            <button type="button" disabled={pending} onClick={() => run(async () => { await orderItems(chosen.map((i) => ({ id: i.id, offerId: sel[i.id] }))); setSel({}); toast("Commande validée", { body: "Passez commande sur les sites, puis marquez « Reçu » à la livraison.", tone: "success" }); })} className="btn-primary">✅ Valider la commande</button>
            <button type="button" onClick={() => setSel({})} className="text-sm text-slate-500">Annuler</button>
          </div>
        </div>
      )}
    </div>
  );
}
