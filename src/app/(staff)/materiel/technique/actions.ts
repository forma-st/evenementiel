"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { TECH_ROLES } from "@/lib/sonoCalc";
import { getTechOverrides, saveTechOverrides, type TechOverrides } from "@/lib/sono";
import { MARGIN, techRoleOf, toGear } from "@/lib/stage/gear";
import { MOOD_DEFAULTS, SOS_DEFAULTS, SRC_DEFAULTS } from "@/lib/sonoDefaults";

const int = (v: FormDataEntryValue | null, max: number) => {
  const x = Math.round(Number(String(v ?? "").replace(",", ".")));
  return String(v ?? "").trim() === "" || !Number.isFinite(x) ? null : Math.max(0, Math.min(max, x));
};

/** Fiche technique d'un matériel (rôle, puissance couverte, consommation, DMX). */
export async function saveTechEquipment(id: string, f: FormData): Promise<{ ok: true } | { error: string }> {
  await requireStaff();
  try {
  const role = String(f.get("techRole") ?? "");
  await db.equipment.update({
    where: { id },
    data: {
      techRole: TECH_ROLES.some((r) => r.id === role) ? role : null,
      techSpl: (() => { const v = int(f.get("techSpl"), 160); return v && v >= 90 ? v : null; })(),
      techCapacity: int(f.get("techCapacity"), 5000),
      techWatts: int(f.get("techWatts"), 5000),
      techDmx: int(f.get("techDmx"), 64),
      techUnits: int(f.get("techUnits"), 50) || null,
    },
  });
  } catch { return { error: "Enregistrement impossible, réessayez." }; }
  revalidatePath("/materiel/technique");
  return { ok: true };
}

const txt = (f: FormData, k: string, max = 600) => String(f.get(k) ?? "").trim().slice(0, max);
/** "300 -3 0.8, 3500 2 0.9" → bandes d'égaliseur */
function parseBands(s: string): [number, number, number][] {
  return s.split(/[,;\n]+/).map((b) => b.trim().replace(/hz|db/gi, "").split(/\s+/).map((x) => Number(x.replace(",", "."))))
    .filter((b) => b.length >= 2 && b[0] >= 20 && b[0] <= 20000 && Math.abs(b[1]) <= 15)
    .slice(0, 6).map((b) => [b[0], b[1], b[2] > 0 && b[2] <= 4 ? b[2] : 0.8]);
}
const bandsText = (b: [number, number, number][]) => b.map((x) => x.join(" ")).join(", ");
const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 20);

/** Enregistre les réglages modifiés ; seuls les écarts avec les valeurs d'origine sont gardés. */
export async function saveTechSettings(part: "src" | "sos" | "mood", f: FormData) {
  await requireStaff();
  const o: TechOverrides = await getTechOverrides();
  if (part === "src") {
    const src: NonNullable<TechOverrides["src"]> = {};
    for (const [k, d] of Object.entries(SRC_DEFAULTS)) {
      const v: NonNullable<TechOverrides["src"]>[string] = {};
      const h = int(f.get(`${k}.h`), 1000) ?? 0;
      if (h !== d.h) v.h = h;
      const bt = txt(f, `${k}.b`);
      if (bt !== bandsText(d.b)) v.b = parseBands(bt);
      for (const key of ["c", "r", "s", "f"] as const) { const t = txt(f, `${k}.${key}`); if (t !== d[key]) v[key] = t; }
      if (Object.keys(v).length) src[k] = v;
    }
    o.src = src;
  }
  if (part === "sos") {
    const sos: NonNullable<TechOverrides["sos"]> = {};
    for (const [k, d] of Object.entries(SOS_DEFAULTS)) {
      const t = txt(f, k, 4000);
      if (t === d[1].map((x) => `${x[0]} : ${x[1]}`).join("\n")) continue;
      const L = lines(t).map((l) => { const i = l.indexOf(" : "); return (i > 0 ? [l.slice(0, i), l.slice(i + 3)] : [l, ""]) as [string, string]; });
      if (L.length) sos[k] = L;
    }
    o.sos = sos;
  }
  if (part === "mood") {
    const mood: NonNullable<TechOverrides["mood"]> = {};
    for (const [k, d] of Object.entries(MOOD_DEFAULTS)) {
      const t = txt(f, k, 4000);
      if (t === d.map((m) => [m[0], m[2], m[3], m[4]].join(" | ")).join("\n")) continue;
      const L = lines(t).map((l) => { const p = l.split("|").map((x) => x.trim()); return [p[0] || "Moment", p[1] ?? "", p[2] ?? "", p[3] ?? ""] as [string, string, string, string]; });
      if (L.length) mood[k] = L;
    }
    o.mood = mood;
  }
  await saveTechOverrides(o);
  revalidatePath("/materiel/technique");
}

export async function resetTechSettings(part: "src" | "sos" | "mood") {
  await requireStaff();
  const o = await getTechOverrides();
  delete o[part];
  await saveTechOverrides(o);
  revalidatePath("/materiel/technique");
}

/** Remplit les fiches sans rôle d'après leur nom (rôle, personnes, watts, lot). Ne touche pas aux fiches déjà renseignées. */
export async function autofillTech() {
  await requireStaff();
  const items = await db.equipment.findMany({ where: { active: true, techRole: null } });
  for (const e of items) {
    const g = toGear({ ...e, stock: e.quantity, free: e.quantity }), role = techRoleOf(g.role);
    if (!role) continue;
    await db.equipment.update({ where: { id: e.id }, data: { techRole: role, techCapacity: e.techCapacity ?? (g.cap || null), techWatts: e.techWatts ?? (["TOP", "SUB"].includes(role) ? null : Math.round(g.watts / (role === "FUM" ? 1 : MARGIN))), techUnits: e.techUnits ?? (g.unit > 1 ? g.unit : null) } });
  }
  revalidatePath("/materiel/technique");
}
