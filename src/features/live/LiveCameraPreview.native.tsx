/**
 * Live camera preview (native stub). On device the camera comes from the WHIP
 * publisher's local stream via BroadcastPreview (see broadcast.native.ts / #86),
 * so there's nothing to render here — the web getUserMedia path in
 * LiveCameraPreview.tsx does not apply.
 */
export type LiveCameraPreviewProps = { active?: boolean };

export function LiveCameraPreview(_props: LiveCameraPreviewProps) {
  return null;
}
