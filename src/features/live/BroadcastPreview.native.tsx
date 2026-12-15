/**
 * Local camera preview for the broadcaster — native (iOS/Android). Renders the
 * local WebRTC stream full-bleed and mirrored (so the host sees themselves as in
 * a mirror). Nothing to show until a broadcast has started and produced a URL.
 */
import { RTCView } from "react-native-webrtc";

export function BroadcastPreview({ url }: { url: string | null }) {
  if (!url) return null;
  return <RTCView streamURL={url} objectFit="cover" mirror zOrder={0} style={{ flex: 1 }} />;
}
