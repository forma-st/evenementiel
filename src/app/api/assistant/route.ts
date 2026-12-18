import Anthropic from "@anthropic-ai/sdk";
import { currentUser } from "@/lib/auth";
import { rateLimit } from "@/lib/security";
import { contextFor } from "@/lib/assistant/tools";
import { type AgentEvent, type ChatTurn, assistantReady, runAgent } from "@/lib/assistant/agent";

export const maxDuration = 300;

/** Assistant IA : renvoie au fil de l'eau une ligne JSON par événement (étape, raccourci, texte). */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user || user.role === "CLIENT") return Response.json({ error: "Non autorisé" }, { status: 401 });
  if (!assistantReady()) return Response.json({ error: "L'assistant n'est pas encore activé : ajoutez la clé ANTHROPIC_API_KEY dans les variables d'environnement." }, { status: 503 });
  const rl = await rateLimit(`assistant:${user.id}`, 60, 60 * 60 * 1000);
  if (!rl.ok) return Response.json({ error: `Limite atteinte (60 demandes par heure). Réessayez dans ${rl.retryAfter} min.` }, { status: 429 });

  let history: ChatTurn[];
  try {
    const body = (await req.json()) as { messages?: ChatTurn[] };
    history = Array.isArray(body.messages) ? body.messages : [];
  } catch {
    return Response.json({ error: "Requête invalide" }, { status: 400 });
  }

  const ctx = await contextFor(user);
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const emit = (e: AgentEvent) => controller.enqueue(enc.encode(JSON.stringify(e) + "\n"));
      try {
        await runAgent(ctx, history, emit);
      } catch (e) {
        console.error("assistant", e);
        emit({ type: "error", message: errorMessage(e) });
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}

function errorMessage(e: unknown) {
  if (e instanceof Anthropic.AuthenticationError) return "Clé d'API Anthropic refusée : vérifiez ANTHROPIC_API_KEY.";
  if (e instanceof Anthropic.RateLimitError) return "Le service IA est saturé pour le moment, réessayez dans une minute.";
  if (e instanceof Anthropic.APIConnectionError) return "Impossible de joindre le service IA. Réessayez.";
  if (e instanceof Anthropic.APIError) return `Erreur du service IA (${e.status ?? "?"}). Réessayez.`;
  return "Une erreur est survenue. Réessayez.";
}
