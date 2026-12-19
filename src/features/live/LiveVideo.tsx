/**
 * Live-room video surface — WEB (and the default/fallback resolution).
 *
 * Plays the Cloudflare Stream HLS (`.m3u8`) playback URL in a plain HTML5
 * `<video>`. Safari / iOS web can play HLS natively, but Chrome / Firefox
 * cannot — a bare `<video src="…m3u8">` just shows a black frame there. So when
 * the browser reports no native HLS support we lazy-load **hls.js** and attach
 * it to the same element (Media Source Extensions). The dynamic `import()`
 * keeps hls.js out of every non-HLS path, and the native (iOS/Android) build
 * never loads this file at all — it resolves `LiveVideo.native.tsx`, which uses
 * expo-video (HLS is native there).
 */
import { useEffect, useRef } from "react";

type Props = {
  url: string;
  muted?: boolean;
  contentFit?: "cover" | "contain";
  style?: object;
};

/** Treat the source as HLS when it points at an `.m3u8` manifest. */
const isHls = (u: string) => /\.m3u8(\?|#|$)/i.test(u);

export function LiveVideo({ url, muted = false, contentFit = "cover", style }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = muted;
    video.playsInline = true;
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");

    let hls: { destroy: () => void } | undefined;
    let cancelled = false;

    // Start playback; browsers block autoplay-with-sound without a user
    // gesture, so on rejection fall back to muted and retry — a muted live
    // video beats a black frame.
    const tryPlay = () => {
      const p = video.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          video.muted = true;
          video.play().catch(() => {});
        });
      }
    };

    const nativeHls = video.canPlayType("application/vnd.apple.mpegurl");

    if (isHls(url) && !nativeHls) {
      // Chrome / Firefox: no native HLS → attach hls.js (web bundle only).
      import("hls.js")
        .then(({ default: Hls }) => {
          if (cancelled) return;
          if (Hls.isSupported()) {
            const instance = new Hls({ enableWorker: true });
            instance.loadSource(url);
            instance.attachMedia(video);
            instance.on(Hls.Events.MANIFEST_PARSED, tryPlay);
            hls = instance;
          } else {
            // No MSE either (very old browser): best-effort native attempt.
            video.src = url;
            tryPlay();
          }
        })
        .catch(() => {
          if (cancelled) return;
          video.src = url;
          tryPlay();
        });
    } else {
      // Safari / iOS web (native HLS), or a plain MP4 fallback source.
      video.src = url;
      tryPlay();
    }

    return () => {
      cancelled = true;
      if (hls) {
        hls.destroy();
        hls = undefined;
      }
      // Detach the source so a re-mount / URL change starts clean.
      video.removeAttribute("src");
      try {
        video.load();
      } catch {
        /* ignore */
      }
    };
  }, [url, muted]);

  return (
    <div style={{ flex: 1, backgroundColor: "#000", overflow: "hidden", ...style }}>
      <video
        ref={videoRef}
        autoPlay
        muted={muted}
        playsInline
        style={{ width: "100%", height: "100%", objectFit: contentFit, display: "block" }}
      />
    </div>
  );
}
