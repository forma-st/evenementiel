import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { assertDossierVisible } from "@/lib/permissions";
import { rateLimit } from "@/lib/security";
import { assistantReady } from "@/lib/assistant/agent";
import { analyseVenue } from "@/lib/stage/analyse";
import { loadStage } from "@/lib/stage/load";

export const maxDuration = 300;

/** Analyse IA de la visite : propose régie, enceintes et projecteurs. Ne modifie pas le plan. */
export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await currentUser();
  if (!u || u.role === "CLIENT") return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const { id } = await params;
  const d = await db.dossier.findUnique({ where: { id }, select: { id: true, eventType: true, guests: true, eventStart: true, eventEnd: true } });
  if (!d) return NextResponse.json({ error: "Prestation introuvable" }, { status: 404 });
  await assertDossierVisible(u, id);
  if (!assistantReady()) return NextResponse.json({ error: "L'analyse n'est pas activée : ajoutez la clé ANTHROPIC_API_KEY dans les variables d'environnement." }, { status: 503 });
  const rl = await rateLimit(`installation:${u.id}`, 15, 60 * 60 * 1000);
  if (!rl.ok) return NextResponse.json({ error: `Limite atteinte (15 analyses par heure). Réessayez dans ${rl.retryAfter} min.` }, { status: 429 });
  const s = await loadStage(d);
  if (!s.photos.length && !Object.values(s.visit).some(Boolean)) return NextResponse.json({ error: "Ajoutez au moins une photo ou une information sur le lieu." }, { status: 400 });
  try {
    const a = await analyseVenue(s, u.name);
    await db.stagePlan.upsert({ where: { dossierId: id }, update: { analysis: JSON.stringify(a) }, create: { dossierId: id, analysis: JSON.stringify(a) } });
    return NextResponse.json(a);
  } catch (e) {
    console.error("analyse installation", e);
    const m = e instanceof Anthropic.AuthenticationError ? "Clé d'API Anthropic refusée : vérifiez ANTHROPIC_API_KEY." : e instanceof Anthropic.RateLimitError ? "Le service IA est saturé, réessayez dans une minute." : e instanceof Anthropic.APIError ? "Le service IA n'a pas répondu. Réessayez." : e instanceof Error && e.message.startsWith("IA:") ? e.message.slice(3).trim() : "L'analyse n'a pas abouti. Réessayez.";
    return NextResponse.json({ error: m }, { status: 502 });
  }
}
