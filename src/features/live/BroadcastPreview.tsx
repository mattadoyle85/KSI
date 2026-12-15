/**
 * Local camera preview for the broadcaster — default (web) stub. Web can't
 * render a WebRTC stream here, so this is a no-op overlay; the go-live screen's
 * own placeholder shows through. The native variant renders an RTCView.
 */
export function BroadcastPreview(_: { url: string | null }) {
  return null;
}
