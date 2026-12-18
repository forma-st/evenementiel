"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Affiche son contenu directement dans <body> : les fenêtres et barres « position: fixed »
 * restent calées sur l'écran même dans un encart en verre (le flou d'arrière-plan
 * ferait sinon de l'encart leur repère).
 */
export function Portal({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready ? createPortal(children, document.body) : null;
}
