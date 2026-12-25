import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { Back, Card, PageHeader } from "@/components/ui";
import { ConfirmButton } from "@/components/ConfirmButton";
import { TECH_ROLES, getTechOverrides } from "@/lib/sono";
import { MOOD_DEFAULTS, SOS_DEFAULTS, SRC_DEFAULTS } from "@/lib/sonoDefaults";
import { autofillTech, resetTechSettings, saveTechEquipment, saveTechSettings } from "./actions";

export const metadata = { title: "Réglages techniques" };

const TYPES: Record<string, string> = { dj: "Soirée DJ", ceremonie: "Cérémonie", groupe: "Groupe live", conference: "Conférence" };
const CATS = ["SONO", "LUMIERE", "DJ", "STRUCTURE", "AUTRE"];

export default async function TechSettingsPage() {
  await requireStaff();
  const [items, ov] = await Promise.all([
    db.equipment.findMany({ where: { active: true, category: { in: CATS } }, orderBy: [{ category: "asc" }, { name: "asc" }] }),
    getTechOverrides(),
  ]);
  const configured = items.filter((i) => i.techRole).length;
  const src = Object.entries(SRC_DEFAULTS).map(([k, d]) => [k, { ...d, ...(ov.src?.[k] ?? {}) }, !!ov.src?.[k]] as const);
  const sosText = (k: string) => (ov.sos?.[k] ?? SOS_DEFAULTS[k][1]).map((x) => `${x[0]} : ${x[1]}`).join("\n");
  const moodText = (k: string) => (ov.mood?.[k] ?? MOOD_DEFAULTS[k].map((m) => [m[0], m[2], m[3], m[4]])).map((m) => m.join(" | ")).join("\n");
  const changed = (n: number) => (n ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">{n} modifié{n > 1 ? "s" : ""}</span> : null);
  const resetBtn = (part: "src" | "sos" | "mood", n: number) => n ? <ConfirmButton action={resetTechSettings.bind(null, part)} label="Revenir aux valeurs d'origine" title="Revenir aux valeurs d'origine ?" message="Vos modifications de cette rubrique seront effacées." confirmLabel="Revenir aux valeurs d'origine" className="btn-secondary py-1.5 text-sm" /> : null;

  return (
    <div className="space-y-6">
      <Back href="/materiel">Matériel</Back>
      <PageHeader
        title="🎚 Réglages techniques"
        subtitle="Ce que l'assistant sono & lumière sait de votre parc et vos réglages de départ. Il s'ouvre depuis chaque prestation, onglet Technique."
        actions={<Link href="/technique" className="btn-primary">🔊 Ouvrir l&apos;assistant</Link>}
      />

      <Card title="Matériel utilisé par l'assistant">
        <p className="mb-3 text-sm text-slate-600">
          Donnez un rôle aux enceintes, caissons et projecteurs : l&apos;assistant les propose alors selon le public, avec le stock réel (unités en réparation déduites).
          {configured ? ` ${configured} fiche${configured > 1 ? "s" : ""} renseignée${configured > 1 ? "s" : ""}.` : " Tant qu'aucune fiche n'a de rôle, l'assistant utilise un parc d'exemple."}
        </p>
        {items.some((i) => !i.techRole) && <form action={autofillTech} className="mb-4 flex flex-wrap items-center gap-3 rounded-xl bg-brand-50 p-3"><button className="btn-primary">Remplir d&apos;après les noms</button><span className="flex-1 text-sm text-slate-600">Rôle, public couvert, watts et lot des fiches encore vides. À relire ensuite : ce sont des estimations.</span></form>}
        <p className="mb-4 text-xs text-slate-500">Personnes : public couvert par une paire de têtes, ou par un caisson. Lot : nombre d&apos;appareils dans une unité de stock (ex. 6 PAR dans une valise).</p>
        <div className="divide-y divide-slate-100">
          {items.map((e) => (
            <form key={e.id} action={saveTechEquipment.bind(null, e.id)} className="grid grid-cols-2 items-end gap-2 py-3 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1.4fr)_repeat(4,5.5rem)_auto]">
              <div className="col-span-2 min-w-0 sm:col-span-1">
                <p className="truncate font-medium">{e.name}</p>
                <p className="text-xs text-slate-500">{[e.brand, `${e.quantity - e.outOfService} dispo`, e.outOfService ? `${e.outOfService} en réparation` : null].filter(Boolean).join(", ")}</p>
              </div>
              <label className="col-span-2 text-xs text-slate-500 sm:col-span-1">Rôle
                <select name="techRole" defaultValue={e.techRole ?? ""} className="input mt-1">
                  <option value="">Non utilisé</option>
                  {TECH_ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                </select>
              </label>
              <label className="text-xs text-slate-500">Personnes<input name="techCapacity" type="number" min={0} inputMode="numeric" defaultValue={e.techCapacity ?? ""} className="input mt-1" /></label>
              <label className="text-xs text-slate-500">Watts<input name="techWatts" type="number" min={0} inputMode="numeric" defaultValue={e.techWatts ?? ""} className="input mt-1" /></label>
              <label className="text-xs text-slate-500">Canaux DMX<input name="techDmx" type="number" min={0} max={64} inputMode="numeric" defaultValue={e.techDmx ?? ""} className="input mt-1" /></label>
              <label className="text-xs text-slate-500">Lot<input name="techUnits" type="number" min={1} inputMode="numeric" defaultValue={e.techUnits ?? ""} placeholder="1" className="input mt-1" /></label>
              <button className="btn-secondary col-span-2 py-2 text-sm sm:col-span-1">Enregistrer</button>
            </form>
          ))}
          {!items.length && <p className="py-4 text-sm text-slate-500">Aucun matériel sono ou lumière au parc.</p>}
        </div>
      </Card>

      <Card title="Réglages des voies" actions={<div className="flex items-center gap-2">{changed(Object.keys(ov.src ?? {}).length)}{resetBtn("src", Object.keys(ov.src ?? {}).length)}</div>}>
        <p className="mb-4 text-sm text-slate-600">Points de départ affichés dans l&apos;onglet Régler. Égaliseur : une bande par groupe « fréquence gain largeur », séparés par des virgules (ex. 300 -3 0.8, 3500 2 0.9).</p>
        <form action={saveTechSettings.bind(null, "src")} className="space-y-3">
          {src.map(([k, d, mod]) => (
            <details key={k} className="rounded-lg border border-slate-200 p-3 open:bg-slate-50/60">
              <summary className="cursor-pointer font-medium">{d.n}{mod && <span className="ml-2 text-xs font-normal text-amber-700">modifié</span>}</summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-4">
                <label className="text-xs text-slate-500">Coupe-bas (Hz, 0 = éteint)<input name={`${k}.h`} type="number" min={0} defaultValue={d.h} className="input mt-1" /></label>
                <label className="text-xs text-slate-500 sm:col-span-3">Égaliseur<input name={`${k}.b`} defaultValue={d.b.map((x) => x.join(" ")).join(", ")} className="input mt-1" /></label>
                <label className="text-xs text-slate-500">Compresseur (ratio)<input name={`${k}.c`} defaultValue={d.c} placeholder="éteint" className="input mt-1" /></label>
                <label className="text-xs text-slate-500">Réduction<input name={`${k}.r`} defaultValue={d.r} className="input mt-1" /></label>
                <label className="text-xs text-slate-500 sm:col-span-2">Effets, pour finir<input name={`${k}.f`} defaultValue={d.f} className="input mt-1" /></label>
                <label className="text-xs text-slate-500 sm:col-span-4">Conseil d&apos;égalisation<textarea name={`${k}.s`} defaultValue={d.s} rows={2} className="input mt-1" /></label>
              </div>
            </details>
          ))}
          <button className="btn-primary">Enregistrer les réglages des voies</button>
        </form>
      </Card>

      <Card title="Fiches SOS" actions={<div className="flex items-center gap-2">{changed(Object.keys(ov.sos ?? {}).length)}{resetBtn("sos", Object.keys(ov.sos ?? {}).length)}</div>}>
        <p className="mb-4 text-sm text-slate-600">Un essai par ligne, du plus rapide au plus radical : « Titre : détail ».</p>
        <form action={saveTechSettings.bind(null, "sos")} className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            {Object.entries(SOS_DEFAULTS).map(([k, d]) => (
              <label key={k} className="block text-sm font-medium">{d[0]}{ov.sos?.[k] && <span className="ml-2 text-xs font-normal text-amber-700">modifié</span>}
                <textarea name={k} defaultValue={sosText(k)} rows={6} className="input mt-1 text-sm font-normal" />
              </label>
            ))}
          </div>
          <button className="btn-primary">Enregistrer les fiches SOS</button>
        </form>
      </Card>

      <Card title="Ambiances lumière" actions={<div className="flex items-center gap-2">{changed(Object.keys(ov.mood ?? {}).length)}{resetBtn("mood", Object.keys(ov.mood ?? {}).length)}</div>}>
        <p className="mb-4 text-sm text-slate-600">Un moment par ligne : « Moment | lyres | wash | PAR ». Les couleurs d&apos;un moment déjà connu sont gardées.</p>
        <form action={saveTechSettings.bind(null, "mood")} className="space-y-4">
          {Object.keys(MOOD_DEFAULTS).map((k) => (
            <label key={k} className="block text-sm font-medium">{TYPES[k]}{ov.mood?.[k] && <span className="ml-2 text-xs font-normal text-amber-700">modifié</span>}
              <textarea name={k} defaultValue={moodText(k)} rows={Math.min(10, MOOD_DEFAULTS[k].length + 1)} className="input mt-1 text-sm font-normal" />
            </label>
          ))}
          <button className="btn-primary">Enregistrer les ambiances</button>
        </form>
      </Card>
    </div>
  );
}
