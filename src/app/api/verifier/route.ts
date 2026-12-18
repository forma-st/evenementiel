import { db } from "@/lib/db";
import { rateLimit, requestInfo } from "@/lib/security";

/** Vérification publique d'un document signé à partir de son empreinte SHA-256 (le fichier ne quitte pas le navigateur). */
export async function POST(req: Request) {
  const { ip } = await requestInfo();
  const lim = await rateLimit(`verify:${ip}`, 30, 60 * 60e3);
  if (!lim.ok) return Response.json({ error: "Trop de vérifications, réessayez plus tard." }, { status: 429 });
  const { hash } = (await req.json().catch(() => ({}))) as { hash?: string };
  if (!hash || !/^[a-f0-9]{64}$/.test(hash)) return Response.json({ error: "Empreinte invalide." }, { status: 400 });
  const signed = await db.signatureRequest.findFirst({
    where: { signedHash: hash, status: "SIGNE" },
    select: { id: true, title: true, completedAt: true, signers: { select: { name: true, signedAt: true, otpVerifiedAt: true } } },
  });
  if (signed)
    return Response.json({
      result: "SIGNE", ref: signed.id, title: signed.title, completedAt: signed.completedAt,
      signers: signed.signers.map((s) => ({ name: s.name, signedAt: s.signedAt, verified: !!s.otpVerifiedAt })),
    });
  const original = await db.signatureRequest.findFirst({ where: { originalHash: hash }, select: { title: true, status: true } });
  if (original) return Response.json({ result: "ORIGINAL", title: original.title, status: original.status });
  return Response.json({ result: "INCONNU" });
}
