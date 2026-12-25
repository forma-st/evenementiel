import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { techAccess } from "@/lib/sonoAccess";
import { getTechOverrides, htmlResponse, parseTechState, sonoHtml, techParc, techPrefill, whenLabel } from "@/lib/sono";

/** Assistant technique d'une prestation : état partagé par toute l'équipe. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await currentUser())) redirect("/login");
  const a = await techAccess(id);
  if (!a) return new Response("Prestation introuvable", { status: 404 });
  const { d } = a;
  const pf = techPrefill(d);
  return htmlResponse(sonoHtml({
    dossier: { id: d.id, title: d.title, reference: d.reference, when: whenLabel(d.eventStart) },
    backUrl: `/prestations/${d.id}`,
    parc: await techParc(),
    over: await getTechOverrides(),
    state: parseTechState(d.techState),
    savedAt: d.techSavedAt?.getTime() ?? null,
    prefill: pf.pre,
    prefillNote: d.techState ? undefined : pf.note,
    saveUrl: `/api/technique/${d.id}`,
    reserveUrl: `/api/technique/${d.id}?reserver=1`,
    prepUrl: `/preparer/${d.id}`,
  }));
}
