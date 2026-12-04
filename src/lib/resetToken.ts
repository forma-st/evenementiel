import { createHash } from "crypto";

/** Empreinte du lien « mot de passe oublié » : seule elle est stockée, jamais le lien lui-même. */
export const hashResetToken = (t: string) => createHash("sha256").update(t).digest("hex");
