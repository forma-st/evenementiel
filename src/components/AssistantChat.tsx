"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Action = { label: string; href: string };
type Att = { name: string; type: string; size: number; data?: string }; // data absent après rechargement (non gardé dans le navigateur)
type Turn = { role: "user" | "assistant"; text: string; files?: Att[]; steps?: string[]; actions?: Action[]; error?: string; usd?: number };

const ACCEPT = "application/pdf,image/jpeg,image/png,image/webp,image/gif,text/plain,text/csv,.csv,.txt";
const MAX_TOTAL = 3 * 1024 * 1024; // ≈ limite d'envoi du serveur
const DEFAULT_ASK = "Intègre ce document dans le CRM : client, prestation et devis.";
const kb = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} Ko` : `${(n / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`);
const b64 = (buf: ArrayBuffer) => { let s = ""; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000)); return btoa(s); };

/** Lit un fichier ; les photos sont réduites (2000 px, JPEG) pour rester sous la limite d'envoi. */
async function readFile(f: File): Promise<Att> {
  // Windows annonce souvent un CSV comme « application/vnd.ms-excel »
  const type = /\.csv$/i.test(f.name) ? "text/csv" : /\.txt$/i.test(f.name) ? "text/plain" : f.type;
  if (type.startsWith("image/") && type !== "image/gif" && f.size > 600 * 1024) {
    const img = await createImageBitmap(f);
    const k = Math.min(1, 2000 / Math.max(img.width, img.height));
    const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), "image/jpeg", 0.85));
    return { name: f.name, type: "image/jpeg", size: blob.size, data: b64(await blob.arrayBuffer()) };
  }
  return { name: f.name, type, size: f.size, data: b64(await f.arrayBuffer()) };
}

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
  const [files, setFiles] = useState<Att[]>([]);
  const [fileErr, setFileErr] = useState("");
  const [drag, setDrag] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  async function addFiles(list: FileList | File[]) {
    setFileErr("");
    const next = [...files];
    for (const f of Array.from(list)) {
      if (/\.(docx?|xlsx?|odt|ods|pages|numbers)$/i.test(f.name)) { setFileErr(`${f.name} : enregistrez-le d'abord en PDF (Fichier › Exporter en PDF).`); continue; }
      if (!ACCEPT.split(",").some((t) => t === f.type || (t.startsWith(".") && f.name.toLowerCase().endsWith(t)))) { setFileErr(`${f.name} : format non pris en charge (PDF, photo, texte ou CSV).`); continue; }
      try {
        const a = await readFile(f);
        if (next.reduce((s, x) => s + x.size, 0) + a.size > MAX_TOTAL) { setFileErr(`${f.name} : trop lourd (${kb(a.size)}), 3 Mo au total maximum.`); continue; }
        next.push(a);
      } catch { setFileErr(`${f.name} : lecture impossible.`); }
    }
    setFiles(next.slice(0, 5));
  }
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
      // les fichiers ne sont pas gardés dans le navigateur : seul leur nom reste affiché
      sessionStorage.setItem(KEY, JSON.stringify(turns.slice(-30).map((t) => (t.files ? { ...t, files: t.files.map(({ data: _d, ...f }) => f) } : t))));
    } catch {}
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns]);

  const patchLast = (f: (t: Turn) => Turn) => setTurns((all) => [...all.slice(0, -1), f(all[all.length - 1])]);

  async function send(text: string) {
    const msg = text.trim() || (files.length ? DEFAULT_ASK : "");
    if (!msg || busy) return;
    const next: Turn[] = [...turns, { role: "user", text: msg, ...(files.length ? { files } : {}) }];
    setFiles([]); setFileErr("");
    setTurns([...next, { role: "assistant", text: "", steps: [], actions: [] }]);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.filter((t) => !t.error || t.text).map((t) => ({ role: t.role, content: forModel(t), ...(t.files?.some((f) => f.data) ? { files: t.files.filter((f) => f.data).map((f) => ({ name: f.name, type: f.type, data: f.data })) } : {}) })) }),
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
              <div className="max-w-[85%] rounded-2xl rounded-br-md bg-brand-600 px-4 py-2.5 text-sm text-white shadow-sm">
                {!!t.files?.length && <ul className="mb-1.5 space-y-0.5 text-xs text-white/85">{t.files.map((f, j) => <li key={j}>📎 {f.name} <span className="text-white/60">({kb(f.size)}{f.data ? "" : ", plus disponible : joignez-le à nouveau si besoin"})</span></li>)}</ul>}
                <p className="whitespace-pre-wrap">{t.text}</p>
              </div>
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
        className={`border-t border-[var(--glass-edge)] p-3 ${drag ? "bg-brand-50/70 ring-2 ring-inset ring-brand-300" : ""}`}
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        onDragOver={(e) => { if (ready && e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDrag(true); } }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); if (ready && e.dataTransfer.files.length) addFiles(e.dataTransfer.files); }}
      >
        {(files.length > 0 || fileErr) && (
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {files.map((f, i) => (
              <span key={i} className="glass-chip inline-flex max-w-full items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs">
                📎 <span className="truncate">{f.name}</span> <span className="text-slate-400">{kb(f.size)}</span>
                <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label={`Retirer ${f.name}`} className="ml-0.5 rounded px-1 text-slate-400 hover:text-rose-600">✕</button>
              </span>
            ))}
            {fileErr && <span role="alert" className="text-xs text-rose-600">{fileErr}</span>}
          </div>
        )}
        <div className="flex items-end gap-2">
        <input ref={picker} type="file" accept={ACCEPT} multiple hidden onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }} />
        <button type="button" onClick={() => picker.current?.click()} disabled={!ready || busy} title="Joindre un fichier (PDF, photo, texte) : devis, demande de client, bon de commande…" aria-label="Joindre un fichier" className="btn-secondary px-3 text-base">📎</button>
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
          onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); addFiles(e.clipboardData.files); } }}
          placeholder={ready ? (files.length ? `Laissez vide pour : « ${DEFAULT_ASK} »` : "Ex. : crée un devis pour le mariage de Julie le 12 juin, 120 invités… (📎 ou glissez un PDF)") : "Assistant non activé"}
          className="input min-h-[2.75rem] flex-1 resize-none"
          maxLength={4000}
        />
        <button type="submit" className="btn-primary" disabled={!ready || busy || (!input.trim() && !files.length)}>
          {busy ? "…" : "Envoyer"}
        </button>
        </div>
      </form>
    </div>
  );
}
