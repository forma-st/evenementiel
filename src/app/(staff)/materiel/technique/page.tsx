import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { Back, Card, PageHeader } from "@/components/ui";
import { Fold } from "@/components/Fold";
import { EQUIPMENT_CATEGORIES } from "@/lib/presta";
import { ConfirmButton } from "@/components/ConfirmButton";
import { getTechOverrides } from "@/lib/sono";
import { TechEquipmentRow } from "@/components/TechEquipmentRow";
import { MOOD_DEFAULTS, SOS_DEFAULTS, SRC_DEFAULTS } from "@/lib/sonoDefaults";
import { autofillTech, resetTechSettings, saveTechEquipment, saveTechSettings } from "./actions";

export const metadata = { title: "Réglages techniques" };

const TYPES: Record<string, string> = { dj: "Soirée DJ", ceremonie: "Cérémonie", groupe: "Groupe live", conference: "Conférence" };
const CATS: string[] = ["SONO", "DJ", "LUMIERE", "STRUCTURE", "AUTRE"];
/** mêmes icônes et même ordre que la page Matériel */
const ICONS: Record<string, string> = { SONO: "🔊", DJ: "🎛", LUMIERE: "💡", PHOTO: "📷", STRUCTURE: "🏗", AUTRE: "📦" };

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
        {!items.length && <p className="mb-3 text-sm text-slate-500">Aucun matériel sono ou lumière au parc.</p>}
        {items.some((i) => !i.techRole) && <form action={autofillTech} className="mb-4 flex flex-wrap items-center gap-3 rounded-xl bg-brand-50 p-3"><button className="btn-primary">Remplir d&apos;après les noms</button><span className="flex-1 text-sm text-slate-600">Rôle, public couvert, watts et lot des fiches encore vides. À relire ensuite : ce sont des estimations.</span></form>}
        <p className="mb-4 text-xs text-slate-500">Enceintes et caissons : indiquez le SPL max (dB, fiche du fabricant) et la puissance RMS. L&apos;assistant en déduit le public couvert, affiché en grisé dans « Personnes », et le rendement à titre indicatif. Remplissez « Personnes » seulement pour corriger l&apos;estimation avec votre expérience (pour une paire de têtes, ou pour un caisson). Projecteurs : watts = consommation. Lot : nombre d&apos;appareils dans une unité de stock (ex. 6 PAR dans une valise).</p>
      </Card>

      {EQUIPMENT_CATEGORIES.filter((c) => CATS.includes(c.id)).map((c) => {
        const list = items.filter((e) => e.category === c.id);
        if (!list.length) return null;
        const set = list.filter((e) => e.techRole).length;
        return (
          <Fold key={c.id} id={`tech-cat-${c.id}`} defaultOpen
            title={<><span aria-hidden>{ICONS[c.id] ?? "📦"}</span> {c.label}</>}
            summary={`${list.length} article${list.length > 1 ? "s" : ""} · ${set} renseigné${set > 1 ? "s" : ""}`}>
            <div className="divide-y divide-slate-100 px-4 sm:px-5">
              {list.map((e) => (
                <TechEquipmentRow key={e.id} save={saveTechEquipment.bind(null, e.id)} item={{ name: e.name, brand: e.brand, info: [`${e.quantity - e.outOfService} dispo`, e.outOfService ? `${e.outOfService} en réparation` : null].filter(Boolean).join(", "), techRole: e.techRole ?? "", techSpl: e.techSpl, techCapacity: e.techCapacity, techWatts: e.techWatts, techDmx: e.techDmx, techUnits: e.techUnits }} />
              ))}
            </div>
          </Fold>
        );
      })}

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
