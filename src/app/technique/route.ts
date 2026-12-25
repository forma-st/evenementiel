import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { getTechOverrides, htmlResponse, sonoHtml, techParc } from "@/lib/sono";

/** Assistant technique sans prestation (outils, préparation libre) : enregistré sur l'appareil. */
export async function GET() {
  const u = await currentUser();
  if (!u) redirect("/login");
  if (u.role === "CLIENT") redirect("/portail");
  return htmlResponse(sonoHtml({ dossier: null, backUrl: "/materiel", parc: await techParc(), over: await getTechOverrides(), state: null, savedAt: null }));
}
