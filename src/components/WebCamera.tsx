/**
 * Live web camera capture (getUserMedia) — default/native stub.
 *
 * This file is what TypeScript and native builds resolve; the real
 * implementation lives in WebCamera.web.tsx and only loads on web. On native
 * the camera is handled by expo-image-picker (upload.ts → pickFromCamera), so
 * this renders nothing.
 */
import type { PickedMedia } from "@/features/create/upload";

export type WebCameraProps = {
  visible: boolean;
  onClose: () => void;
  onCapture: (media: PickedMedia) => void;
  /** Called when the live camera isn't available, to fall back to a file/camera picker. */
  onFallback?: () => void;
};

export function WebCamera(_props: WebCameraProps): React.ReactElement | null {
  return null;
}
