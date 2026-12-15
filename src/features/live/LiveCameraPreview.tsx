/**
 * Live camera preview — web/default implementation (TypeScript resolves this
 * file; LiveCameraPreview.native.tsx overrides it on device).
 *
 * On web the native WHIP publisher (#86) is unavailable, so the Live screen
 * would otherwise show only the static placeholder. This grabs the camera with
 * getUserMedia and renders it into a <video> element so "go live" opens the
 * camera immediately in the browser, Instagram-style. Audio is left off — this
 * is a silent preview, not the broadcast. On native this file isn't bundled
 * (the .native stub renders null; the real camera comes from BroadcastPreview).
 */
import { createElement, useEffect, useRef } from "react";

export type LiveCameraPreviewProps = {
  /** Only hold the camera while the setup screen is up. */
  active?: boolean;
};

export function LiveCameraPreview({ active = true }: LiveCameraPreviewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    let cancelled = false;
    const md = typeof navigator !== "undefined" ? navigator.mediaDevices : undefined;
    if (!active || !md?.getUserMedia) return;

    md.getUserMedia({ video: { facingMode: "user" }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch(() => {
        // Permission denied / no camera — the brand-deep placeholder stays.
      });

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [active]);

  const setRef = (el: HTMLVideoElement | null) => {
    videoRef.current = el;
    if (el && streamRef.current) el.srcObject = streamRef.current;
  };

  return createElement("video", {
    ref: setRef,
    autoPlay: true,
    muted: true,
    playsInline: true,
    // Mirror the front camera so it reads like a selfie preview.
    style: { width: "100%", height: "100%", objectFit: "cover", backgroundColor: "#000", transform: "scaleX(-1)" },
  });
}
