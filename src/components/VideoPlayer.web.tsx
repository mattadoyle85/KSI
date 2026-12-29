/**
 * VideoPlayer — WEB (Metro resolves this over VideoPlayer.tsx on web).
 *
 * Plays feed / clips / post video on the web. Cloudflare Stream hands us HLS
 * (`.m3u8`) playback URLs, and Chrome / Firefox can't play those in a plain
 * HTML5 `<video>` — a bare `<video src="…m3u8">` just shows a black frame. So
 * (exactly as the full-screen live room does, see LiveVideo.tsx) when the
 * browser reports no native HLS support we lazy-load **hls.js** and attach it
 * via Media Source Extensions. Safari / iOS web play HLS natively and skip
 * hls.js; plain MP4 sources skip it too.
 *
 * The poster image stays on top until the first frame actually plays, so a
 * loading, paused or off-screen player is never a bare black rectangle.
 *
 * The native build resolves the sibling VideoPlayer.tsx (expo-video), which
 * plays HLS natively — hls.js is never imported there.
 */
import { useEffect, useRef, useState } from "react";

type Props = {
  url: string;
  poster?: string;
  muted?: boolean;
  /** when false, the player pauses (e.g. the clip is scrolled off-screen) */
  active?: boolean;
  contentFit?: "cover" | "contain";
  style?: object;
  /**
   * Opt-in: tapping the video toggles play/pause and flashes a centre
   * play/pause indicator. Defaults to false so existing usages (e.g. the
   * comments screen) are unaffected.
   */
  tapTogglesPlayback?: boolean;
  /**
   * Parity with the native player's prop. On web the tap is a DOM click that
   * bubbles to any parent handler (e.g. PostCard's double-tap-to-like) on its
   * own, so this build does not need to call it — it's accepted only so callers
   * can pass the same props to both platforms.
   */
  onTap?: () => void;
};

/** Treat the source as HLS when it points at an `.m3u8` manifest. */
const isHls = (u: string) => /\.m3u8(\?|#|$)/i.test(u);

export function VideoPlayer({ url, poster, muted = true, active = true, contentFit = "cover", style, tapTogglesPlayback = false }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [showPoster, setShowPoster] = useState(true);
  // Brief centre glyph shown after a manual play/pause tap (opt-in only).
  const [tapGlyph, setTapGlyph] = useState<"play" | "pause" | null>(null);
  const glyphTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flashGlyph = (g: "play" | "pause") => {
    setTapGlyph(g);
    if (glyphTimer.current) clearTimeout(glyphTimer.current);
    glyphTimer.current = setTimeout(() => setTapGlyph(null), 650);
  };

  const onTapToggle = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      const p = video.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
      flashGlyph("play");
    } else {
      video.pause();
      flashGlyph("pause");
    }
  };

  // Clear any pending glyph timer on unmount.
  useEffect(() => () => { if (glyphTimer.current) clearTimeout(glyphTimer.current); }, []);

  // Attach the source. HLS gets an hls.js fallback on Chrome / Firefox; every
  // other case uses the element's own `src`. Re-runs only when the URL changes.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    setShowPoster(true);

    video.muted = muted;
    video.playsInline = true;
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");

    let hls: { destroy: () => void } | undefined;
    let cancelled = false;

    // Autoplay-with-sound is blocked without a user gesture; on rejection fall
    // back to muted so a frame shows rather than a black rectangle.
    const tryPlay = () => {
      if (!active) return;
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
      // Safari / iOS web (native HLS), or a plain MP4 source.
      video.src = url;
      tryPlay();
    }

    return () => {
      cancelled = true;
      if (hls) {
        hls.destroy();
        hls = undefined;
      }
      video.removeAttribute("src");
      try {
        video.load();
      } catch {
        /* ignore */
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  // Mute toggle without re-attaching the source.
  useEffect(() => {
    const video = videoRef.current;
    if (video) video.muted = muted;
  }, [muted]);

  // Pause / resume as the clip scrolls in and out of view.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (active) {
      const p = video.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          video.muted = true;
          video.play().catch(() => {});
        });
      }
    } else {
      video.pause();
    }
  }, [active]);

  return (
    <div
      style={{ position: "relative", backgroundColor: "#000", overflow: "hidden", ...(tapTogglesPlayback ? { cursor: "pointer" } : null), ...style }}
      onClick={tapTogglesPlayback ? onTapToggle : undefined}
    >
      <video
        ref={videoRef}
        autoPlay={active}
        muted={muted}
        loop
        playsInline
        onPlaying={() => setShowPoster(false)}
        style={{ width: "100%", height: "100%", objectFit: contentFit, display: "block" }}
      />
      {poster && showPoster ? (
        <img
          src={poster}
          alt=""
          style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", objectFit: contentFit, pointerEvents: "none" }}
        />
      ) : null}
      {tapTogglesPlayback && tapGlyph ? (
        <div
          aria-hidden
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              // Frosted glass to match the over-media controls (GlassOverlayFill):
              // a dark tint for white-icon legibility over a real backdrop blur.
              backgroundColor: "rgba(6,8,12,0.34)",
              backdropFilter: "blur(16px) saturate(140%)",
              WebkitBackdropFilter: "blur(16px) saturate(140%)",
              border: "1px solid rgba(255,255,255,0.3)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width={28} height={28} viewBox="0 0 24 24" fill="#fff" aria-hidden>
              {tapGlyph === "play" ? (
                <path d="M8 5v14l11-7z" />
              ) : (
                <path d="M6 5h4v14H6zM14 5h4v14h-4z" />
              )}
            </svg>
          </div>
        </div>
      ) : null}
    </div>
  );
}
