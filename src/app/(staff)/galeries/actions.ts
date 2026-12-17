"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { accessCode, galleryToken } from "@/lib/galleries";
import { deleteStored } from "@/lib/storage";
import { runTrigger } from "@/lib/automations";
import { fromParis } from "@/lib/format";
import { assertClientVisible, assertDossierVisible, assertGalleryVisible } from "@/lib/permissions";

const s = (f: FormData, k: string) => {
  const v = f.get(k);
  return v == null || String(v).trim() === "" ? null : String(v).trim();
};

function data(f: FormData) {
  const exp = s(f, "expiresAt");
  return {
    title: s(f, "title") || "Galerie",
    message: s(f, "message"),
    kind: s(f, "kind") === "TRANSFERT" ? "TRANSFERT" : "GALERIE",
    password: f.get("usePassword") === "on" ? s(f, "password") || accessCode() : null,
    allowDownload: f.get("allowDownload") === "on",
    allowFavorites: f.get("allowFavorites") === "on",
    externalUrl: /^https:\/\//i.test(s(f, "externalUrl") ?? "") ? s(f, "externalUrl") : null,
    externalCode: s(f, "externalCode"),
    expiresAt: exp ? fromParis(exp, "23:59") : null,
    clientId: s(f, "clientId"),
    dossierId: s(f, "dossierId"),
  };
}

/** Vérifie que le client / la prestation choisis sont visibles et cohérents. */
async function checkLinks(user: Awaited<ReturnType<typeof requireStaff>>, d: ReturnType<typeof data>) {
  if (d.dossierId) {
    await assertDossierVisible(user, d.dossierId);
    const cid = (await db.dossier.findUnique({ where: { id: d.dossierId }, select: { clientId: true } }))?.clientId ?? null;
    if (d.clientId && d.clientId !== cid) throw new Error("La prestation n'appartient pas à ce client.");
    d.clientId = cid;
  }
  if (d.clientId) await assertClientVisible(user, d.clientId);
}

export async function createGallery(f: FormData) {
  const user = await requireStaff();
  const d = data(f);
  await checkLinks(user, d);
  if (d.dossierId && !d.clientId) d.clientId = (await db.dossier.findUnique({ where: { id: d.dossierId }, select: { clientId: true } }))?.clientId ?? null;
  const g = await db.gallery.create({ data: { ...d, token: galleryToken() } });
  redirect(`/galeries/${g.id}`);
}

export async function updateGallery(id: string, f: FormData) {
  const user = await requireStaff();
  await assertGalleryVisible(user, id);
  const d = data(f);
  await checkLinks(user, d);
  await db.gallery.update({ where: { id }, data: d });
  revalidatePath(`/galeries/${id}`);
}

/** Publication : la galerie devient accessible et l'automatisation « Galerie publiée » se déclenche (e-mail au client). */
export async function publishGallery(id: string, publish: boolean) {
  const user = await requireStaff();
  await assertGalleryVisible(user, id);
  const g = await db.gallery.update({ where: { id }, data: publish ? { status: "PUBLIEE", publishedAt: new Date() } : { status: "BROUILLON" } });
  if (publish && g.dossierId) {
    await db.activity.create({ data: { dossierId: g.dossierId, userId: user.id, kind: "GALLERY", body: `📷 ${g.kind === "TRANSFERT" ? "Transfert" : "Galerie"} « ${g.title} » publié(e)` } });
    await runTrigger("GALLERY_PUBLISHED", g.dossierId, g.id, user);
  }
  revalidatePath(`/galeries/${id}`);
}

export async function archiveGallery(id: string) {
  await assertGalleryVisible(await requireStaff(), id);
  await db.gallery.update({ where: { id }, data: { status: "ARCHIVEE" } });
  revalidatePath(`/galeries/${id}`);
}

export async function deleteGallery(id: string) {
  await assertGalleryVisible(await requireStaff(), id);
  const files = await db.galleryFile.findMany({ where: { galleryId: id }, select: { url: true, thumbUrl: true } });
  await deleteStored(files.flatMap((f) => [f.url, f.thumbUrl]));
  await db.gallery.delete({ where: { id } });
  redirect("/galeries");
}

export async function deleteFiles(galleryId: string, ids: string[]) {
  await assertGalleryVisible(await requireStaff(), galleryId);
  const files = await db.galleryFile.findMany({ where: { galleryId, id: { in: ids } }, select: { url: true, thumbUrl: true } });
  await deleteStored(files.flatMap((f) => [f.url, f.thumbUrl]));
  await db.galleryFile.deleteMany({ where: { galleryId, id: { in: ids } } });
  revalidatePath(`/galeries/${galleryId}`);
}

export async function setCover(galleryId: string, fileId: string) {
  await assertGalleryVisible(await requireStaff(), galleryId);
  if (!(await db.galleryFile.count({ where: { id: fileId, galleryId } }))) return;
  await db.gallery.update({ where: { id: galleryId }, data: { coverId: fileId } });
  revalidatePath(`/galeries/${galleryId}`);
}

export async function sortFilesByName(galleryId: string) {
  await assertGalleryVisible(await requireStaff(), galleryId);
  const files = await db.galleryFile.findMany({ where: { galleryId }, select: { id: true, name: true } });
  files.sort((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true }));
  await db.$transaction(files.map((f, i) => db.galleryFile.update({ where: { id: f.id }, data: { position: i } })));
  revalidatePath(`/galeries/${galleryId}`);
}

export async function resetFavorites(galleryId: string) {
  await assertGalleryVisible(await requireStaff(), galleryId);
  await db.galleryFile.updateMany({ where: { galleryId }, data: { favorite: false } });
  revalidatePath(`/galeries/${galleryId}`);
}
