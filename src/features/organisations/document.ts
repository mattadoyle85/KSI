/**
 * The registration document on the "apply to raise funds" form: choosing it,
 * checking it, and sending it to `POST /charities/:id/document`. It is private:
 * never send it through features/create/upload.ts, whose files are public.
 */
import * as DocumentPicker from "expo-document-picker";
import { api, ApiError, endpoints } from "@/lib/api";
import { refreshToken } from "./application";

const MAX_BYTES = 5 * 1024 * 1024;
const TYPE_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
};
const TYPES = [...new Set(Object.values(TYPE_BY_EXT))];

const TOO_LARGE = "That file is larger than 5MB. Choose a smaller one.";
const WRONG_TYPE = "That file isn't a PDF, JPG or PNG. Choose another one.";
const EMPTY = "That file is empty. Choose another one.";

export type PickedDocument = { name: string; type: string; body: Blob };
export type PickResult = { document: PickedDocument } | { error: string } | null;

/** Opens the file chooser. Null when the person backs out without choosing. */
export async function pickDocument(): Promise<PickResult> {
  try {
    const res = await DocumentPicker.getDocumentAsync({ type: TYPES, multiple: false, copyToCacheDirectory: true });
    const asset = res.canceled ? null : res.assets[0];
    if (!asset) return null;

    // The chooser's filter is only a hint (a browser lets people switch it off),
    // and some Android apps report no type, so fall back to the file's name.
    const ext = asset.name.split(".").pop()?.toLowerCase() ?? "";
    const type = asset.mimeType && TYPES.includes(asset.mimeType) ? asset.mimeType : TYPE_BY_EXT[ext];
    if (!type) return { error: WRONG_TYPE };
    // Checked before reading, so a huge file is never loaded into memory.
    if (asset.size !== undefined && asset.size > MAX_BYTES) return { error: TOO_LARGE };

    const body: Blob = asset.file ?? (await (await fetch(asset.uri)).blob());
    if (body.size > MAX_BYTES) return { error: TOO_LARGE };
    if (!body.size) return { error: EMPTY };
    return { document: { name: asset.name, type, body } };
  } catch {
    return { error: "We couldn't read that file. Try again, or choose another one." };
  }
}

/** False when the server has nowhere private to keep a document. */
export async function canUploadDocument(): Promise<boolean> {
  try {
    return (await api.get<{ available?: boolean }>(endpoints.charities.documentUpload))?.available === true;
  } catch (e) {
    // A server without this route can't take one. If it just couldn't be
    // reached, offer the picker: the upload reports its own failure.
    return !(e instanceof ApiError);
  }
}

/** Resolves only once the server has stored the file with the application. */
export async function uploadDocument(charityId: string, doc: PickedDocument): Promise<void> {
  await refreshToken();
  const res = await api.upload<{ documentAttached?: boolean }>(endpoints.charities.document(charityId), doc.body, doc.type);
  if (res?.documentAttached !== true) throw new Error("the server did not confirm the document");
}

export function describeUploadError(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 413) return TOO_LARGE;
    if (e.status === 415) return WRONG_TYPE;
    if (e.status === 400) return "The file didn't arrive whole. Please try again.";
    if (e.status === 401) return "Your sign-in has expired, so the document couldn't be sent.";
    if (e.status === 409) return "This application has already been reviewed, so its document can't be changed.";
    if (e.status === 503) return "Documents can't be uploaded at the moment.";
    return "Something went wrong on our side. Please try again in a few minutes.";
  }
  return "We couldn't confirm that it arrived. Check your connection and try again.";
}
