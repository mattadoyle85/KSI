/**
 * Camera → live-input publishing (the broadcaster side of live video).
 *
 * This is the ONE piece that needs a native module and a real device: pushing
 * the phone camera to Cloudflare's ingest endpoint requires WHIP (WebRTC) via
 * `react-native-webrtc`, or an RTMP publisher. That module isn't in the app yet,
 * so this is a typed no-op that honestly reports it can't broadcast — go-live
 * creates the stream and room (chat + giving work), but no video is pushed.
 *
 * TODO(live-video): add react-native-webrtc, implement startBroadcast() to POST
 * an SDP offer to `ingest.whipUrl` (WHIP), and flip `canBroadcast` to true. When
 * that lands this file can split into broadcast.native.ts so web stays clean.
 */
export type StreamIngest = {
  whipUrl: string;
  rtmpsUrl: string;
  rtmpsKey: string;
};

/** Whether this build can actually publish the camera. */
export const canBroadcast = false;

/** Start pushing the camera to the ingest endpoint. Returns false until the
 *  native publisher is implemented. */
export async function startBroadcast(_ingest: StreamIngest): Promise<boolean> {
  return false;
}
