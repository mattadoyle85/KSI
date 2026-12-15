/**
 * Camera → Cloudflare Stream live input, over WHIP (WebRTC-HTTP Ingestion).
 *
 * Flow:
 *   1. getUserMedia → local camera + mic MediaStream
 *   2. RTCPeerConnection, add the tracks
 *   3. createOffer → setLocalDescription, wait for ICE gathering
 *   4. POST the offer SDP to the WHIP endpoint (ingest.whipUrl), Content-Type
 *      application/sdp → Cloudflare returns the answer SDP (+ a Location header
 *      for the session resource)
 *   5. setRemoteDescription(answer) → media flows
 * Teardown DELETEs the session resource (best-effort) and closes everything.
 *
 * NOTE: untested end-to-end — needs a physical device + Cloudflare keys. Written
 * against react-native-webrtc's typed API; verify behaviour on-device (ICE/TURN
 * on cellular, reconnection, backgrounding) during the live test.
 */
import {
  mediaDevices,
  MediaStream,
  RTCPeerConnection,
  RTCSessionDescription,
} from "react-native-webrtc";
import type { StreamIngest, BroadcastHandle } from "./broadcast";

export const canBroadcast = true;

// Cloudflare's STUN; publishing to their SFU may also need TURN on strict
// networks — add TURN creds here if the live test shows ICE failing on cellular.
const ICE_SERVERS = [{ urls: "stun:stun.cloudflare.com:3478" }];

/** Resolve a (possibly relative) WHIP Location header against the publish URL. */
function resolveResource(location: string | null, base: string): string | null {
  if (!location) return null;
  try {
    return new URL(location, base).toString();
  } catch {
    return null;
  }
}

/** Wait until ICE candidates are gathered (non-trickle WHIP), or time out. */
function waitForIceGathering(pc: RTCPeerConnection, timeoutMs: number): Promise<void> {
  return new Promise((resolve) => {
    if (pc.iceGatheringState === "complete") return resolve();
    const started = Date.now();
    const timer = setInterval(() => {
      if (pc.iceGatheringState === "complete" || Date.now() - started > timeoutMs) {
        clearInterval(timer);
        resolve();
      }
    }, 100);
  });
}

export async function startBroadcast(ingest: StreamIngest): Promise<BroadcastHandle | null> {
  if (!ingest.whipUrl) return null;

  const stream: MediaStream = await mediaDevices.getUserMedia({
    audio: true,
    video: { facingMode: "user" },
  });

  const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  for (const track of stream.getTracks()) pc.addTrack(track, stream);

  // Teardown is defined up front so any failure below can release the camera.
  let resourceUrl: string | null = null;
  let stopped = false;
  const stop = async () => {
    if (stopped) return;
    stopped = true;
    for (const track of stream.getTracks()) track.stop();
    pc.close();
    if (resourceUrl) {
      await fetch(resourceUrl, { method: "DELETE" }).catch(() => {});
    }
  };

  try {
    const offer = await pc.createOffer({});
    await pc.setLocalDescription(offer);
    await waitForIceGathering(pc, 2000);

    const res = await fetch(ingest.whipUrl, {
      method: "POST",
      headers: { "Content-Type": "application/sdp" },
      body: pc.localDescription?.sdp ?? offer.sdp,
    });
    if (!res.ok) {
      await stop();
      return null;
    }

    const answerSdp = await res.text();
    await pc.setRemoteDescription(new RTCSessionDescription({ type: "answer", sdp: answerSdp }));
    resourceUrl = resolveResource(res.headers.get("Location"), ingest.whipUrl);

    return { previewUrl: stream.toURL(), stop };
  } catch {
    await stop();
    return null;
  }
}
