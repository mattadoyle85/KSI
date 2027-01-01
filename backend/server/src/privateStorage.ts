// Private file storage, kept in a bucket of its own.
//
// storage.ts serves everything in the media bucket through public URLs, so that
// bucket has to be opened to anonymous readers. Firebase Storage rules don't
// apply to those URLs, and a bucket-wide grant to `allUsers` would cover any
// "private/" folder too. Files that must stay private therefore never go there.
//
// Fails closed: with no private bucket configured, or if it is the media bucket,
// nothing is stored and callers get a 503.
import { getStorage } from "firebase-admin/storage";
import { randomUUID } from "node:crypto";
import "./firebase.js"; // side-effect: initialise the Admin app
import { env } from "./env.js";
import { HttpError } from "./http.js";

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
export const DOCUMENT_LINK_TTL_SEC = 5 * 60;

export type DocumentType = "application/pdf" | "image/jpeg" | "image/png";

const EXT: Record<DocumentType, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
};
export const DOCUMENT_TYPES = Object.keys(EXT) as DocumentType[];

/** What the bytes are, whatever the client called them; null if not accepted. */
export function sniffDocumentType(b: Buffer): DocumentType | null {
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  // PDF readers accept a little junk before the header, and some scanners add it.
  if (b.subarray(0, 1024).includes("%PDF-")) return "application/pdf";
  return null;
}

export function privateStorageConfigured(): boolean {
  return !!env.privateStorageBucket && env.privateStorageBucket !== env.storageBucket;
}

function privateBucket() {
  if (!privateStorageConfigured()) throw new HttpError(503, "document storage is not set up");
  return getStorage().bucket(env.privateStorageBucket);
}

/** Store a charity's registration document; returns its object key. */
export async function saveCharityDocument(charityId: string, type: DocumentType, bytes: Buffer): Promise<string> {
  const key = `charity-documents/${charityId}/${randomUUID()}.${EXT[type]}`;
  await privateBucket().file(key).save(bytes, {
    resumable: false,
    contentType: type,
    metadata: { cacheControl: "private, no-store" },
  });
  return key;
}

/** Best effort: a leftover private file is untidy, not a reason to fail. */
export async function deletePrivateFile(key: string): Promise<void> {
  try {
    await privateBucket().file(key).delete({ ignoreNotFound: true });
  } catch (e) {
    console.error("[private-storage] could not delete", key, e);
  }
}

/** A link that opens the file for a few minutes, then stops working. */
export async function signedReadUrl(key: string): Promise<string> {
  const [url] = await privateBucket().file(key).getSignedUrl({
    version: "v4",
    action: "read",
    expires: Date.now() + DOCUMENT_LINK_TTL_SEC * 1000,
  });
  return url;
}
