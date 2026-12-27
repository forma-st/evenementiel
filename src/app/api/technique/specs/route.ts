import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { currentUser } from "@/lib/auth";
import { rateLimit } from "@/lib/security";
import { lookupSpecs } from "@/lib/specLookup";

export const maxDuration = 120;

/** Specs proposées pour un matériel d'après son nom (POST { name, brand }). */
export async function POST(req: Request) {
  const u = await currentUser();
  if (!u || u.role === "CLIENT") return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  let b: { name?: unknown; brand?: unknown };
  try { b = await req.json(); } catch { return NextResponse.json({ error: "Requête invalide." }, { status: 400 }); }
  const name = String(b.name ?? "").trim().slice(0, 160), brand = String(b.brand ?? "").trim().slice(0, 80) || null;
  if (name.length < 2) return NextResponse.json({ error: "Nom du matériel manquant." }, { status: 400 });
  const lim = await rateLimit(`specs:${u.id}`, 40, 60 * 60e3);
  if (!lim.ok) return NextResponse.json({ error: "Trop de recherches pour l'instant, réessayez dans une heure." }, { status: 429 });
  try {
    return NextResponse.json(await lookupSpecs(name, brand));
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return NextResponse.json({ error: "Service de recherche saturé, réessayez dans une minute." }, { status: 503 });
    if (e instanceof Anthropic.AuthenticationError) return NextResponse.json({ error: "Clé ANTHROPIC_API_KEY refusée : vérifiez-la dans Vercel." }, { status: 503 });
    if (e instanceof Anthropic.APIError) { console.error("specs", e.status, e.message); return NextResponse.json({ error: "La recherche n'a pas abouti, réessayez." }, { status: 502 }); }
    return NextResponse.json({ error: e instanceof Error ? e.message : "Recherche impossible." }, { status: 500 });
  }
}
