/**
 * Live-room video surface — NATIVE (iOS / Android).
 *
 * expo-video plays Cloudflare Stream HLS natively on-device, so the native
 * build just reuses the shared VideoPlayer. hls.js (web-only) is never imported
 * here — Metro resolves this `.native.tsx` variant for iOS/Android and the
 * sibling `LiveVideo.tsx` for web.
 */
import { VideoPlayer } from "@/components/VideoPlayer";

type Props = {
  url: string;
  muted?: boolean;
  contentFit?: "cover" | "contain";
  style?: object;
};

export function LiveVideo({ url, muted = false, contentFit = "cover", style }: Props) {
  return <VideoPlayer url={url} muted={muted} contentFit={contentFit} style={style} />;
}
