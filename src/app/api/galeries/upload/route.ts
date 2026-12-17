import { NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { NO_BLOB_MESSAGE, blobToken } from "@/lib/storage";
import { assertGalleryVisible } from "@/lib/permissions";

/** Jeton d'envoi direct navigateur -> Vercel Blob (réservé à l'équipe). */
export async function POST(req: Request) {
  const body = (await req.json()) as HandleUploadBody;
  const token = blobToken();
  if (!token) return NextResponse.json({ error: NO_BLOB_MESSAGE }, { status: 400 });
  try {
    const res = await handleUpload({
      body,
      token,
      request: req,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const user = await currentUser();
        if (!user || user.role === "CLIENT") throw new Error("Non autorisé");
        const galleryId = String(clientPayload ?? "");
        if (!galleryId || !(await db.gallery.count({ where: { id: galleryId } })) || !pathname.startsWith(`galeries/${galleryId}/`)) throw new Error("Galerie inconnue");
        await assertGalleryVisible(user, galleryId);
        // photos, vidéos et archives seulement (pas de HTML/SVG servi depuis le stockage public)
        return {
          addRandomSuffix: true,
          maximumSizeInBytes: 5 * 1024 ** 3,
          allowedContentTypes: ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "image/avif", "image/gif", "image/tiff", "video/*", "application/zip", "application/x-zip-compressed", "application/pdf"],
          tokenPayload: galleryId,
        };
      },
    });
    return NextResponse.json(res);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
