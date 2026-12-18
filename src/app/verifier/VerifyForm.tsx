"use client";
import { useState } from "react";

type Res =
  | { result: "SIGNE"; ref: string; title: string; completedAt: string; signers: { name: string; signedAt: string; verified: boolean }[] }
  | { result: "ORIGINAL"; title: string; status: string }
  | { result: "INCONNU" }
  | { error: string };

const fmt = (d: string) => new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Paris" }).format(new Date(d));

export function VerifyForm() {
  const [res, setRes] = useState<Res | null>(null);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState("");

  async function check(f: File | undefined) {
    if (!f) return;
    setBusy(true); setRes(null); setFile(f.name);
    try {
      const digest = await crypto.subtle.digest("SHA-256", await f.arrayBuffer());
      const hash = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
      const r = await fetch("/api/verifier", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hash }) });
      setRes(await r.json());
    } catch {
      setRes({ error: "Le fichier n'a pas pu être lu." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-5 space-y-4">
      <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 p-8 text-center text-sm hover:border-brand-500"
        onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); check(e.dataTransfer.files[0]); }}>
        <span className="text-2xl" aria-hidden>📄</span>
        <span className="mt-2 font-medium">{busy ? "Vérification…" : file || "Choisir ou glisser le PDF signé"}</span>
        <input type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(e) => check(e.target.files?.[0])} />
      </label>
      {res && "error" in res && <p role="alert" className="text-sm text-red-600">{res.error}</p>}
      {res && "result" in res && res.result === "SIGNE" && (
        <div role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          <p className="font-semibold">✓ Document authentique et intact</p>
          <p className="mt-1">« {res.title} », signé le {fmt(res.completedAt)} (réf. {res.ref}).</p>
          <ul className="mt-2 list-disc pl-5">
            {res.signers.map((s, i) => <li key={i}>{s.name} — {fmt(s.signedAt)}{s.verified ? ", identité vérifiée par code e-mail" : ""}</li>)}
          </ul>
        </div>
      )}
      {res && "result" in res && res.result === "ORIGINAL" && (
        <div role="status" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          Ce fichier est la version <b>avant signature</b> de « {res.title} ». Utilisez l&apos;exemplaire signé (avec la page « Dossier de preuve »).
        </div>
      )}
      {res && "result" in res && res.result === "INCONNU" && (
        <div role="status" className="rounded-xl bg-red-50 p-4 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200">
          <p className="font-semibold">✕ Document non reconnu</p>
          <p className="mt-1">Ce fichier ne correspond à aucun document signé chez nous : il a pu être modifié, ré-enregistré ou imprimé en PDF. Demandez l&apos;exemplaire d&apos;origine.</p>
        </div>
      )}
    </div>
  );
}
