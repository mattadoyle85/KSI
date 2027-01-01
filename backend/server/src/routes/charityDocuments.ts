// A charity's registration document: the applicant uploads it, only an admin can
// open it. The bytes come through this server rather than a signed upload URL so
// that their size and real type are checked before anything is stored.
import express, { Router, type NextFunction, type Request, type Response } from "express";
import { query, tx } from "../db.js";
import { requireAuth } from "../auth.js";
import { asyncHandler, HttpError } from "../http.js";
import {
  DOCUMENT_LINK_TTL_SEC,
  DOCUMENT_TYPES,
  MAX_DOCUMENT_BYTES,
  deletePrivateFile,
  privateStorageConfigured,
  saveCharityDocument,
  signedReadUrl,
  sniffDocumentType,
} from "../privateStorage.js";

export const charityDocumentsRouter = Router();

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

type Application = { id: string; document_key: string | null; status: string };

/** The signed-in user's own application for this charity, newest first. */
const OWN_APPLICATION = `
  select a.id, a.document_key, ch.status
    from charity_applications a join charities ch on ch.id = a.charity_id
   where a.charity_id = $1 and a.payload->>'submittedBy' = $2
   order by a.created_at desc
   limit 1`;

function assertOpen(app: Application | undefined): Application {
  // Same answer for "not yours" and "doesn't exist".
  if (!app) throw new HttpError(404, "application not found");
  // Once decided, what the reviewer looked at must not change.
  if (app.status !== "pending") throw new HttpError(409, "this application has already been reviewed");
  return app;
}

// GET /charities/apply/document-upload — lets the form offer a file picker only
// when there is somewhere private to put the file.
charityDocumentsRouter.get("/charities/apply/document-upload", (_req, res) => {
  res.json({ available: privateStorageConfigured(), maxBytes: MAX_DOCUMENT_BYTES, types: DOCUMENT_TYPES });
});

/** Reject before reading the body: wrong owner, already reviewed, no storage. */
const checkApplication = asyncHandler(async (req, _res, next) => {
  if (!privateStorageConfigured()) throw new HttpError(503, "document storage is not set up");
  if (!UUID.test(req.params.id!)) throw new HttpError(404, "application not found");
  const r = await query<Application>(OWN_APPLICATION, [req.params.id, req.user!.id]);
  assertOpen(r.rows[0]);
  next();
});

const readBody = express.raw({ type: () => true, limit: MAX_DOCUMENT_BYTES });
function readDocument(req: Request, res: Response, next: NextFunction) {
  readBody(req, res, (err?: unknown) => {
    const type = (err as { type?: string } | undefined)?.type;
    if (type === "entity.too.large") return next(new HttpError(413, "the file is larger than 5MB"));
    if (type === "request.aborted") return next(new HttpError(400, "the upload was interrupted"));
    next(err);
  });
}

// POST /charities/:id/document — the raw file as the request body.
charityDocumentsRouter.post(
  "/charities/:id/document",
  requireAuth,
  checkApplication,
  readDocument,
  asyncHandler(async (req, res) => {
    const charityId = req.params.id!;
    const bytes = req.body as unknown;
    if (!Buffer.isBuffer(bytes) || !bytes.length) throw new HttpError(400, "the file is empty");
    const type = sniffDocumentType(bytes);
    if (!type) throw new HttpError(415, "the file must be a PDF, JPG or PNG");

    const key = await saveCharityDocument(charityId, type, bytes);
    let replaced: string | null;
    try {
      replaced = await tx(async (c) => {
        // Re-read under a lock: it may have been reviewed during the upload.
        const r = await c.query<Application>(`${OWN_APPLICATION} for update`, [charityId, req.user!.id]);
        const app = assertOpen(r.rows[0]);
        await c.query(
          `update charity_applications
              set document_key = $2, payload = payload || '{"documentAttached": true}'::jsonb
            where id = $1`,
          [app.id, key]
        );
        return app.document_key;
      });
    } catch (e) {
      await deletePrivateFile(key);
      throw e;
    }
    if (replaced) await deletePrivateFile(replaced);
    res.status(201).json({ documentAttached: true });
  })
);

// GET /admin/organizations/:id/document — a link that works for a few minutes.
// Admins only: requireAdmin would also let moderators in.
charityDocumentsRouter.get(
  "/admin/organizations/:id/document",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.user!.role !== "admin") throw new HttpError(403, "admin access required");
    if (!UUID.test(req.params.id!)) throw new HttpError(404, "no document for this organization");
    const r = await query<{ document_key: string }>(
      `select document_key from charity_applications
        where charity_id = $1 and document_key is not null
        order by created_at desc limit 1`,
      [req.params.id]
    );
    if (!r.rowCount) throw new HttpError(404, "no document for this organization");
    const url = await signedReadUrl(r.rows[0]!.document_key);
    res.set("Cache-Control", "no-store");
    res.json({ url, expiresInSec: DOCUMENT_LINK_TTL_SEC });
  })
);
