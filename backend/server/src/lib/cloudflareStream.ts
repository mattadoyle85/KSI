// Cloudflare Stream — live-input management for KSI live rooms.
//
// Flow: go-live creates a *live input* (an ingest endpoint the broadcaster pushes
// to) and we hand viewers the HLS manifest for it. When the broadcast ends the
// input is deleted. Cloudflare records automatically, so a VOD becomes available
// afterwards (see the webhook handler).
//
// Docs: https://developers.cloudflare.com/stream/stream-live/
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "../env.js";

const API = "https://api.cloudflare.com/client/v4";

/** Live video is only wired up when the account + token + subdomain are set. */
export const cloudflareStreamConfigured = Boolean(
  env.cloudflare.accountId && env.cloudflare.streamApiToken && env.cloudflare.streamCustomerSubdomain
);

export type LiveInput = {
  uid: string;
  /** WebRTC (WHIP) publish endpoint — preferred for a phone broadcaster. */
  whipUrl: string;
  /** RTMPS fallback. */
  rtmpsUrl: string;
  rtmpsKey: string;
  /** Viewer HLS manifest. */
  playbackUrl: string;
};

/** HLS manifest for a live input (or a recording) uid. */
export function playbackUrlFor(uid: string): string {
  return `https://${env.cloudflare.streamCustomerSubdomain}.cloudflarestream.com/${uid}/manifest/video.m3u8`;
}

type CfEnvelope = {
  success?: boolean;
  errors?: { message?: string }[];
  // Cloudflare's result shape varies by endpoint; we read a few known fields.
  result?: {
    uid?: string;
    rtmps?: { url?: string; streamKey?: string };
    webRTC?: { url?: string };
  };
};

async function cf(path: string, method: string, body?: unknown): Promise<NonNullable<CfEnvelope["result"]>> {
  const res = await fetch(`${API}/accounts/${env.cloudflare.accountId}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${env.cloudflare.streamApiToken}`,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as CfEnvelope;
  if (!res.ok || json.success === false) {
    throw new Error(`Cloudflare Stream ${method} ${path} failed: ${json.errors?.[0]?.message ?? res.statusText}`);
  }
  return json.result ?? {};
}

/** Create a live input the broadcaster can push to; auto-records to VOD. */
export async function createLiveInput(name: string): Promise<LiveInput> {
  const result = await cf("/stream/live_inputs", "POST", {
    meta: { name },
    recording: { mode: "automatic" },
  });
  const uid = result.uid ?? "";
  return {
    uid,
    whipUrl: result.webRTC?.url ?? "",
    rtmpsUrl: result.rtmps?.url ?? "",
    rtmpsKey: result.rtmps?.streamKey ?? "",
    playbackUrl: playbackUrlFor(uid),
  };
}

/** Delete a live input (best-effort cleanup when a broadcast ends). */
export async function deleteLiveInput(uid: string): Promise<void> {
  await cf(`/stream/live_inputs/${uid}`, "DELETE");
}

/**
 * Verify a Stream webhook. The `Webhook-Signature` header is `time=..,sig1=..`;
 * sig1 is a hex HMAC-SHA256 over `${time}.${rawBody}` with the webhook secret.
 * Verify against the RAW (unparsed) body, in constant time.
 */
export function verifyWebhookSignature(header: string | undefined, rawBody: Buffer): boolean {
  const secret = env.cloudflare.streamWebhookSecret;
  if (!secret || !header) return false;
  const parts: Record<string, string> = {};
  for (const kv of header.split(",")) {
    const i = kv.indexOf("=");
    if (i > 0) parts[kv.slice(0, i).trim()] = kv.slice(i + 1).trim();
  }
  const time = parts.time;
  const sig = parts.sig1;
  if (!time || !sig) return false;
  const expected = createHmac("sha256", secret).update(`${time}.${rawBody.toString("utf8")}`).digest("hex");
  let a: Buffer;
  let b: Buffer;
  try {
    a = Buffer.from(sig, "hex");
    b = Buffer.from(expected, "hex");
  } catch {
    return false;
  }
  return a.length === b.length && timingSafeEqual(a, b);
}
