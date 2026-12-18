"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Action = { label: string; href: string };
type Turn = { role: "user" | "assistant"; text: string; steps?: string[]; actions?: Action[]; error?: string; usd?: number };

const KEY = "assistant-conversation";

const EXAMPLES = [
  "Qu'est-ce que j'ai à faire cette semaine ?",
  "Crée-moi un devis pour une soirée d'entreprise le 8 janvier 2027 pour Massoutre Locations",
  "Trouve des agences événementielles dans l'Essonne à démarcher",
  "Rappelle-moi de relancer les devis sans réponse vendredi",
];

/** Gras **…** et listes « - » : le reste est affiché tel quel. */
function Rich({ text }: { text: string }) {
  return (
    <div className="space-y-1.5">
      {text.split(/\n{2,}/).map((para, i) => (
        <p key={i} className="whitespace-pre-wrap">
          {para.split(/(\*\*[^*]+\*\*)/g).map((part, j) =>
            part.startsWith("**") && part.endsWith("**") ? <strong key={j}>{part.slice(2, -2)}</strong> : part,
          )}
        </p>
      ))}
    </div>
  );
}

/** Ce que le modèle relit au tour suivant : le texte, plus les fiches créées (avec leur lien, donc leur identifiant). */
const forModel = (t: Turn) =>
  t.role === "user" ? t.text : [t.text, t.actions?.length ? `[Fiches créées ou ouvertes : ${t.actions.map((a) => `${a.label} (${a.href})`).join(" ; ")}]` : ""].filter(Boolean).join("\n\n");

export function AssistantChat({ ready, firstName }: { ready: boolean; firstName: string }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(KEY);
      if (saved) setTurns(JSON.parse(saved));
    } catch {}
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(turns.slice(-30)));
    } catch {}
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns]);

  const patchLast = (f: (t: Turn) => Turn) => setTurns((all) => [...all.slice(0, -1), f(all[all.length - 1])]);

  async function send(text: string) {
    const msg = text.trim();
    if (!msg || busy) return;
    const next: Turn[] = [...turns, { role: "user", text: msg }];
    setTurns([...next, { role: "assistant", text: "", steps: [], actions: [] }]);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.filter((t) => !t.error || t.text).map((t) => ({ role: t.role, content: forModel(t) })) }),
      });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || "Le service ne répond pas.");
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const e = JSON.parse(line);
          if (e.type === "step") patchLast((t) => ({ ...t, steps: [...(t.steps ?? []), e.label] }));
          else if (e.type === "action") patchLast((t) => ({ ...t, actions: [...(t.actions ?? []).filter((a) => a.href !== e.action.href), e.action] }));
          else if (e.type === "text") patchLast((t) => ({ ...t, text: t.text ? `${t.text}\n\n${e.text}` : e.text }));
          else if (e.type === "error") patchLast((t) => ({ ...t, error: e.message }));
          else if (e.type === "cost") patchLast((t) => ({ ...t, usd: e.usd }));
        }
      }
    } catch (e) {
      patchLast((t) => ({ ...t, error: (e as Error).message }));
    } finally {
      setBusy(false);
      box.current?.focus();
    }
  }

  return (
    <div className="card flex min-h-[60vh] min-w-0 flex-col p-0">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--glass-edge)] px-5 py-3">
        <p className="text-sm text-slate-500">Prépare des brouillons et des tâches ; rien n'est envoyé à vos clients sans vous.</p>
        {turns.length > 0 && (
          <button type="button" className="btn-secondary shrink-0 text-xs" onClick={() => setTurns([])} disabled={busy}>
            Nouvelle conversation
          </button>
        )}
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5" aria-live="polite">
        {turns.length === 0 && (
          <div className="mx-auto max-w-xl py-6 text-center">
            <p className="text-lg font-semibold">Bonjour {firstName}, que puis-je faire pour vous ?</p>
            <p className="mt-1 text-sm text-slate-500">Écrivez comme vous parleriez à un assistant. Quelques exemples :</p>
            <div className="mt-5 grid gap-2 text-left sm:grid-cols-2">
              {EXAMPLES.map((x) => (
                <button key={x} type="button" disabled={!ready} onClick={() => send(x)} className="glass-chip rounded-xl px-3 py-2.5 text-sm transition hover:-translate-y-px disabled:opacity-50">
                  {x}
                </button>
              ))}
            </div>
          </div>
        )}

        {turns.map((t, i) =>
          t.role === "user" ? (
            <div key={i} className="flex justify-end">
              <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-brand-600 px-4 py-2.5 text-sm text-white shadow-sm">{t.text}</div>
            </div>
          ) : (
            <div key={i} className="flex gap-3">
              <span aria-hidden className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-link-600 text-sm text-white shadow">✦</span>
              <div className="min-w-0 max-w-[90%] space-y-2 text-sm">
                {!!t.steps?.length && (
                  <ul className="space-y-0.5 text-xs text-slate-500">
                    {t.steps.map((s, j) => (
                      <li key={j} className="flex items-center gap-1.5">
                        <span aria-hidden>{busy && i === turns.length - 1 && j === t.steps!.length - 1 && !t.text ? "◌" : "✓"}</span>
                        {s}
                      </li>
                    ))}
                  </ul>
                )}
                {busy && i === turns.length - 1 && !t.text && !t.steps?.length && <p className="text-slate-500">Je réfléchis…</p>}
                {t.text && <div className="glass-chip rounded-2xl rounded-tl-md px-4 py-3 leading-relaxed"><Rich text={t.text} /></div>}
                {!!t.actions?.length && (
                  <div className="flex flex-wrap gap-2">
                    {t.actions.map((a) => (
                      <Link key={a.href} href={a.href} className="btn-secondary text-xs">
                        {a.label} →
                      </Link>
                    ))}
                  </div>
                )}
                {t.usd != null && t.usd > 0 && <p className="text-[11px] text-slate-400">Coût estimé : {t.usd < 0.01 ? "< 0,01" : t.usd.toFixed(2).replace(".", ",")} $</p>}
                {t.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-red-700 dark:bg-red-950/40 dark:text-red-300">{t.error}</p>}
              </div>
            </div>
          ),
        )}
        <div ref={end} />
      </div>

      <form
        className="flex items-end gap-2 border-t border-[var(--glass-edge)] p-3"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <label htmlFor="assistant-input" className="sr-only">Votre demande</label>
        <textarea
          id="assistant-input"
          ref={box}
          rows={2}
          value={input}
          disabled={!ready}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send(input);
            }
          }}
          placeholder={ready ? "Ex. : crée un devis pour le mariage de Julie le 12 juin, 120 invités…" : "Assistant non activé"}
          className="input min-h-[2.75rem] flex-1 resize-none"
          maxLength={4000}
        />
        <button type="submit" className="btn-primary" disabled={!ready || busy || !input.trim()}>
          {busy ? "…" : "Envoyer"}
        </button>
      </form>
    </div>
  );
}
