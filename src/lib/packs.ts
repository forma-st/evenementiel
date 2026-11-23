/** Formule du catalogue adaptée au type d'événement et au nombre d'invités (d'après le libellé : « jusqu'à 50 », « 50 à 100 », « plus de 200 »). */
const PREFIX: Record<string, string[]> = { MARIAGE: ["mariage"], ENTREPRISE: ["soirée d'entreprise", "soiree d'entreprise"], ANNIVERSAIRE: ["anniversaire"], SOIREE: ["anniversaire", "soirée privée"], GALA: ["soirée d'entreprise"] };

export function range(label: string): [number, number] | null {
  const l = label.toLowerCase();
  let m = l.match(/jusqu'à\s*(\d+)/); if (m) return [0, Number(m[1])];
  m = l.match(/(\d+)\s*à\s*(\d+)/); if (m) return [Number(m[1]), Number(m[2])];
  m = l.match(/plus de\s*(\d+)/); if (m) return [Number(m[1]) + 1, Infinity];
  return null;
}

export function pickPack<T extends { label: string; category: string }>(packs: T[], eventType: string, guests: number): T | null {
  const pre = PREFIX[eventType];
  if (!pre) return null;
  const list = packs.filter((p) => p.category === "PACK" && pre.some((x) => p.label.toLowerCase().startsWith(x)));
  if (!list.length) return null;
  if (!guests) return list.find((p) => !range(p.label)) ?? null;
  return list.find((p) => { const r = range(p.label); return r && guests >= r[0] && guests <= r[1]; }) ?? null;
}
