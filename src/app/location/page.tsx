import { Logo } from "@/components/Logo";
import { getCompany } from "@/lib/company";
import { RentalWizard } from "./RentalWizard";

export const metadata = { title: "Location de matériel" };
export const dynamic = "force-dynamic";

/** Questionnaire public de location (lien ou iframe sur votre site : /location). */
export default async function RentalPage() {
  const c = await getCompany();
  return (
    <div className="min-h-screen px-4 py-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex justify-center"><Logo className="h-12" /></div>
        <div className="card p-5 sm:p-8">
          <h1 className="text-2xl font-semibold">Louer du matériel son et lumière</h1>
          <p className="mt-1 mb-6 text-sm text-slate-500">Répondez à quelques questions : nous vous proposons le matériel adapté avec une estimation, puis un devis précis.</p>
          <RentalWizard vatExempt={c.vatExempt} />
        </div>
        <p className="mt-4 text-center text-xs text-slate-400">{[c.name, c.phone, c.email].filter(Boolean).join(" · ")}</p>
      </div>
    </div>
  );
}
