"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { addPhotos } from "./actions";

/** Ajout de photos : réduites dans le navigateur (1 600 px, JPEG) avant l'envoi, pour aller vite même depuis un téléphone. */
export function PhotoUpload({ cats, kind }: { cats: [string, string][]; kind: string }) {
  const [cat, setCat] = useState(cats[0]?.[0] ?? "famille");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const shrink = (file: File) => new Promise<File>((ok, ko) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob((b) => (b ? ok(new File([b], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" })) : ko(new Error("conversion"))), "image/jpeg", 0.82);
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => ko(new Error("Image illisible"));
    img.src = URL.createObjectURL(file);
  });
  const send = async () => {
    const files = Array.from(input.current?.files ?? []);
    if (!files.length) return;
    setBusy(true); setMsg("Préparation des photos…");
    try {
      const f = new FormData();
      for (const file of files.slice(0, 20)) f.append("photos", await shrink(file));
      const r = await addPhotos(kind, cat, f);
      setMsg(r?.ok ?? r?.error ?? "");
      if (input.current) input.current.value = "";
      router.refresh();
    } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  };
  return (
    <div className="flex flex-wrap items-end gap-2 rounded-xl bg-slate-50 p-3">
      <label><span className="label">Catégorie</span><select value={cat} onChange={(e) => setCat(e.target.value)} className="input">{cats.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      <label className="min-w-0 flex-1"><span className="label">Photos (jusqu&apos;à 20)</span><input ref={input} type="file" accept="image/*" multiple className="input" /></label>
      <button type="button" onClick={send} disabled={busy} className="btn-primary">{busy ? "Envoi…" : "Ajouter à la galerie"}</button>
      {msg && <p className="w-full text-sm text-slate-600" role="status">{msg}</p>}
    </div>
  );
}
