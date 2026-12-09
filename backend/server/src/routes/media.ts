// Media uploads. The client asks for a signed URL, PUTs the file straight to
// Firebase Storage, then finalizes. We only ever record the object key — the
// bytes and CDN delivery are the bucket's job, so there is no media storage for
// us to build or host.
import { Router } from "express";
import { query } from "../db.js";
import { requireAuth } from "../auth.js";
import { asyncHandler, HttpError } from "../http.js";
import {
  IMAGE_CONTENT_TYPES,
  VIDEO_CONTENT_TYPES,
  newStorageKey,
  signedUploadUrl,
  mediaUrl,
} from "../storage.js";

export const mediaRouter = Router();

function intOrNull(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? Math.trunc(v) : null;
}

// POST /media/upload-url — reserve a media row (status 'uploading') and return a
// short-lived signed URL the client PUTs the file to. Body: { contentType,
// width?, height?, durationMs? }.
mediaRouter.post(
  "/media/upload-url",
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const contentType = String(body.contentType ?? "");
    const isImage = IMAGE_CONTENT_TYPES.has(contentType);
    const isVideo = VIDEO_CONTENT_TYPES.has(contentType);
    if (!isImage && !isVideo) throw new HttpError(400, "unsupported or missing contentType");

    const type = isImage ? "image" : "video";
    const key = newStorageKey(req.user!.id, contentType);
    const uploadUrl = await signedUploadUrl(key, contentType);

    const r = await query(
      `insert into media (owner_id, type, storage_key, width, height, duration_ms, status)
         values ($1, $2, $3, $4, $5, $6, 'uploading')
       returning id`,
      [req.user!.id, type, key, intOrNull(body.width), intOrNull(body.height), intOrNull(body.durationMs)]
    );

    res.json({
      mediaId: r.rows[0].id as string,
      type,
      storageKey: key,
      uploadUrl,
      method: "PUT",
      headers: { "Content-Type": contentType },
      url: mediaUrl(key),
      expiresInSec: 900,
    });
  })
);

// POST /media/:id/finalize — mark the media ready once the client's PUT
// succeeds; optionally backfill dimensions discovered on-device.
mediaRouter.post(
  "/media/:id/finalize",
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const r = await query(
      `update media
          set status = 'ready',
              width = coalesce($3, width),
              height = coalesce($4, height),
              duration_ms = coalesce($5, duration_ms)
        where id = $1 and owner_id = $2
      returning id, type, storage_key, width, height, duration_ms, status, created_at`,
      [req.params.id, req.user!.id, intOrNull(body.width), intOrNull(body.height), intOrNull(body.durationMs)]
    );
    if (!r.rowCount) throw new HttpError(404, "media not found");
    const m = r.rows[0];
    res.json({ ...m, url: mediaUrl(m.storage_key) });
  })
);

// GET /media/:id — resolve a media record to a servable CDN URL.
mediaRouter.get(
  "/media/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const r = await query(
      `select id, type, storage_key, width, height, duration_ms, status, created_at
         from media where id = $1`,
      [req.params.id]
    );
    if (!r.rowCount) throw new HttpError(404, "media not found");
    const m = r.rows[0];
    res.json({ ...m, url: mediaUrl(m.storage_key) });
  })
);
