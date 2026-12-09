"use client";
import { useEffect, useState } from "react";

const PAGE = 12;
const thumb = (url: string) => (url.startsWith("/") ? `/_next/image?url=${encodeURIComponent(url)}&w=640&q=75` : url);

type Item = { url: string; cat: string; caption?: string };

/** Galerie par catégorie, avec agrandissement plein écran (flèches et Échap au clavier). */
export function Gallery({ items, cats }: { items: Item[]; cats: [string, string][] }) {
  const used = cats.filter(([k]) => items.some((i) => i.cat === k));
  const [cat, setCat] = useState(used[0]?.[0] ?? "");
  const [open, setOpen] = useState<number | null>(null);
  const [shown, setShown] = useState(PAGE);
  const list = items.filter((i) => i.cat === cat);
  useEffect(() => {
    if (open == null) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(null); if (e.key === "ArrowRight") setOpen((o) => (o! + 1) % list.length); if (e.key === "ArrowLeft") setOpen((o) => (o! - 1 + list.length) % list.length); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [open, list.length]);
  return (
    <div>
      <div role="tablist" aria-label="Catégories" className="vt-tabs">
        {used.map(([k, l]) => <button key={k} role="tab" aria-selected={cat === k} onClick={() => { setCat(k); setShown(PAGE); }} className="vt-tab">{l}</button>)}
      </div>
      <div className="vt-masonry">
        {list.slice(0, shown).map((it, i) => (
          <button key={it.url} onClick={() => setOpen(i)} className="vt-shot" aria-label={`Agrandir${it.caption ? ` : ${it.caption}` : ""}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={thumb(it.url)} alt={it.caption || ""} loading="lazy" decoding="async" />
          </button>
        ))}
      </div>
      {list.length > shown && (
        <div className="vt-more"><button onClick={() => setShown((n) => n + PAGE * 2)} className="vt-ghost" style={{ background: "transparent", cursor: "pointer" }}>Voir plus de photos ({list.length - shown})</button></div>
      )}
      {open != null && list[open] && (
        <div role="dialog" aria-modal="true" aria-label="Photo agrandie" className="vt-lightbox" onClick={() => setOpen(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={list[open].url} alt={list[open].caption || ""} onClick={(e) => e.stopPropagation()} />
          <button className="vt-lb-btn left" aria-label="Photo précédente" onClick={(e) => { e.stopPropagation(); setOpen((open - 1 + list.length) % list.length); }}>‹</button>
          <button className="vt-lb-btn right" aria-label="Photo suivante" onClick={(e) => { e.stopPropagation(); setOpen((open + 1) % list.length); }}>›</button>
          <button className="vt-lb-close" aria-label="Fermer" onClick={() => setOpen(null)}>✕</button>
        </div>
      )}
    </div>
  );
}
