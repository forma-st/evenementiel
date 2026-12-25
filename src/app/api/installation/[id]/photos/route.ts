import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { assertDossierVisible } from "@/lib/permissions";
import { NO_BLOB_MESSAGE, blobToken, deleteStored, isBlobConfigured, onVercelWithoutBlob, saveLocal } from "@/lib/storage";
import { parsePhotos, type Photo } from "@/lib/stage/types";

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
const MAX = 12;

async function guard(id: string) {
  const u = await currentUser();
  if (!u || u.role === "CLIENT") return bad("Non autorisé", 401);
  if (!(await db.dossier.count({ where: { id } }))) return bad("Prestation introuvable", 404);
  await assertDossierVisible(u, id);
  return null;
}

/** Photo de visite, déjà réduite par le navigateur (JPEG, 1 600 px au plus). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const no = await guard(id);
  if (no) return no;
  if (onVercelWithoutBlob()) return bad(NO_BLOB_MESSAGE, 503);
  const file = (await req.formData()).get("file");
  if (!(file instanceof File) || !file.size) return bad("Photo manquante");
  if (file.size > 4 * 1024 ** 2) return bad("Photo trop lourde (4 Mo au plus).", 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return bad("Format non reconnu : envoyez une photo JPEG.");
  const plan = await db.stagePlan.upsert({ where: { dossierId: id }, update: {}, create: { dossierId: id } });
  if (parsePhotos(plan.photos).length >= MAX) return bad(`${MAX} photos au plus : retirez-en une.`);
  let url: string;
  if (isBlobConfigured()) {
    const { put } = await import("@vercel/blob");
    url = (await put(`installation/${id}/visite.jpg`, Buffer.from(bytes), { access: "public", addRandomSuffix: true, contentType: "image/jpeg", token: blobToken() })).url;
  } else url = await saveLocal("installation", "visite.jpg", bytes);
  const photo: Photo = { id: randomUUID(), url, caption: "" };
  await db.$transaction(async (tx) => {
    const p = await tx.stagePlan.findUniqueOrThrow({ where: { dossierId: id }, select: { photos: true } });
    await tx.stagePlan.update({ where: { dossierId: id }, data: { photos: JSON.stringify([...parsePhotos(p.photos), photo]) } });
  }, { isolationLevel: "Serializable" });
  return NextResponse.json(photo);
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const no = await guard(id);
  if (no) return no;
  const pid = new URL(req.url).searchParams.get("photo");
  const p = await db.stagePlan.findUnique({ where: { dossierId: id }, select: { photos: true } });
  const list = parsePhotos(p?.photos), hit = list.find((x) => x.id === pid);
  if (!hit) return bad("Photo introuvable", 404);
  await db.stagePlan.update({ where: { dossierId: id }, data: { photos: JSON.stringify(list.filter((x) => x.id !== pid)) } });
  await deleteStored([hit.url]);
  return NextResponse.json({ ok: true });
}
