import Link from "next/link";
import { db } from "@/lib/db";
import { Logo } from "@/components/Logo";
import { hashResetToken } from "@/lib/resetToken";
import { ResetForm } from "./ResetForm";

export const metadata = { title: "Nouveau mot de passe", robots: { index: false } };

export default async function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ok = await db.user.findFirst({ where: { resetTokenHash: hashResetToken(token.slice(0, 100)), resetExpires: { gt: new Date() }, active: true }, select: { id: true } });
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="card w-full max-w-sm space-y-4 p-6">
        <div><Logo className="mb-3 h-11" /><h1 className="text-lg font-semibold">Nouveau mot de passe</h1></div>
        {ok ? <ResetForm token={token} /> : (
          <div className="space-y-3 text-sm">
            <p role="alert" className="rounded-lg bg-amber-50 p-3 text-amber-900">Ce lien n&apos;est plus valable : il a déjà servi ou a dépassé 1 heure.</p>
            <Link href="/mot-de-passe-oublie" className="btn-primary w-full">Demander un nouveau lien</Link>
          </div>
        )}
      </div>
    </div>
  );
}
