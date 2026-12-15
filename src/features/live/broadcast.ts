/**
 * Camera → live-input publishing (the broadcaster side of live video).
 *
 * This default module is the web / non-native stub: web can't publish the phone
 * camera, so it reports `canBroadcast = false` and does nothing. The real
 * implementation is `broadcast.native.ts` (WHIP over `react-native-webrtc`),
 * which Metro resolves on iOS/Android so the native module never enters the web
 * bundle.
 */
export type StreamIngest = {
  whipUrl: string;
  rtmpsUrl: string;
  rtmpsKey: string;
};

/** A running broadcast. `previewUrl` feeds an RTCView (native only). */
export type BroadcastHandle = {
  /** `MediaStream.toURL()` for the local camera preview; null when unavailable. */
  previewUrl: string | null;
  /** Stop publishing: stop tracks, close the peer connection, release the input. */
  stop: () => Promise<void>;
};

/** Whether this build can actually publish the camera. */
export const canBroadcast = false;

/** Start pushing the camera to the ingest endpoint. Returns null on web. */
export async function startBroadcast(_ingest: StreamIngest): Promise<BroadcastHandle | null> {
  return null;
}
