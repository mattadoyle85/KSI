// Cloudflare Stream webhook. Fires when a video (including a live broadcast's
// automatic recording) is ready to stream. Mounted with a RAW body parser so the
// signature can be verified byte-for-byte before the JSON is parsed.
import type { Request, Response } from "express";
import { query } from "../db.js";
import { verifyWebhookSignature } from "../lib/cloudflareStream.js";

type StreamWebhook = {
  uid?: string; // the (recording) video uid
  readyToStream?: boolean;
  liveInput?: string; // live-input uid that produced this recording, when present
  meta?: Record<string, unknown>;
};

export async function cloudflareStreamWebhookHandler(req: Request, res: Response): Promise<void> {
  const raw = req.body as Buffer; // express.raw → Buffer
  if (!verifyWebhookSignature(req.header("Webhook-Signature"), raw)) {
    res.status(401).json({ error: "invalid signature" });
    return;
  }

  let event: StreamWebhook;
  try {
    event = JSON.parse(raw.toString("utf8")) as StreamWebhook;
  } catch {
    res.status(400).json({ error: "invalid json" });
    return;
  }

  // When a live broadcast's recording is ready, attach it to the originating
  // stream as its VOD. We act only when the recording can be correlated to a
  // known live input, and we NEVER change a stream's live/ended status here —
  // the host's POST /streams/:id/end owns that — so a misread field can't
  // corrupt stream state. (The exact correlation field should be confirmed
  // against a real Cloudflare webhook during the live test.)
  const liveInputUid =
    event.liveInput ?? (typeof event.meta?.liveInput === "string" ? (event.meta.liveInput as string) : undefined);

  if (event.readyToStream && event.uid && liveInputUid) {
    await query(`update streams set recording_uid = $1 where provider = 'cloudflare' and provider_uid = $2`, [
      event.uid,
      liveInputUid,
    ]).catch((e) => console.error("[cf-webhook] failed to attach recording:", e));
  }

  res.json({ received: true });
}
