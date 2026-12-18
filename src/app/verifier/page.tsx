import { Logo } from "@/components/Logo";
import { getCompany } from "@/lib/company";
import { VerifyForm } from "./VerifyForm";

export const metadata = { title: "Vérifier un document signé" };

export default async function VerifyPage() {
  const c = await getCompany();
  return (
    <div className="min-h-screen px-4 py-10">
      <div className="mx-auto max-w-xl">
        <Logo className="h-11" />
        <div className="card mt-6 p-6">
          <h1 className="text-xl font-semibold">Vérifier un document signé</h1>
          <p className="mt-1 text-sm text-slate-600">
            Déposez le PDF signé reçu de {c.name}. Son empreinte est calculée sur votre appareil : le fichier n&apos;est pas envoyé.
            Vous saurez s&apos;il s&apos;agit bien de l&apos;exemplaire d&apos;origine, sans aucune modification.
          </p>
          <VerifyForm />
        </div>
      </div>
    </div>
  );
}
