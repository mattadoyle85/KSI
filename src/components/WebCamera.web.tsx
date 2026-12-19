/**
 * Live web camera capture (getUserMedia). Opens a full-screen sheet with a live
 * preview and a shutter; captures a still frame to a JPEG data URL and hands it
 * back as a PickedMedia. If the browser has no camera or permission is denied
 * (common on desktop), it offers the file/camera picker fallback instead — so
 * "open the camera" does something useful on every web surface.
 */
import { useEffect, useRef, useState } from "react";
import { Modal, Pressable, Text, View, ActivityIndicator } from "react-native";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import type { PickedMedia } from "@/features/create/upload";
import type { WebCameraProps } from "@/components/WebCamera";

export function WebCamera({ visible, onClose, onCapture, onFallback }: WebCameraProps): React.ReactElement | null {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState(false);
  const [ready, setReady] = useState(false);
  const [facing, setFacing] = useState<"user" | "environment">("environment");

  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    setError(false);
    setReady(false);
    const md = typeof navigator !== "undefined" ? navigator.mediaDevices : undefined;
    if (!md?.getUserMedia) {
      setError(true);
      return;
    }
    md.getUserMedia({ video: { facingMode: facing }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
        setReady(true);
      })
      .catch(() => setError(true));
    return () => {
      cancelled = true;
      stop();
    };
  }, [visible, facing]);

  const capture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const w = video.videoWidth;
    const h = video.videoHeight;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, w, h);
    const uri = canvas.toDataURL("image/jpeg", 0.92);
    stop();
    onCapture({ uri, type: "image", mimeType: "image/jpeg", width: w, height: h });
    onClose();
  };

  const fallback = () => {
    stop();
    onClose();
    onFallback?.();
  };

  if (!visible) return null;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: "#000" }}>
        {!error ? (
          // Raw DOM <video> (react-native-web has no video primitive). tsconfig
          // includes the DOM lib, so this element typechecks on web.
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : null}

        {!ready && !error ? (
          <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}>
            <ActivityIndicator color="#fff" />
          </View>
        ) : null}

        {error ? (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 14 }}>
            <AppIcon name="camera" size={40} color="rgba(255,255,255,0.7)" />
            <Text style={{ color: "#fff", fontSize: 16, fontWeight: "700", textAlign: "center" }}>Camera unavailable</Text>
            <Text style={{ color: "rgba(255,255,255,0.7)", fontSize: 13, textAlign: "center", lineHeight: 19 }}>
              We couldn't open a live camera in this browser. You can take or choose a photo with your device picker instead.
            </Text>
            <Pressable onPress={fallback} style={{ marginTop: 6, backgroundColor: colors.brand.bright, borderRadius: 999, paddingHorizontal: 22, paddingVertical: 12 }} accessibilityRole="button" accessibilityLabel="Use the device picker">
              <Text style={{ color: colors.brand.deep, fontWeight: "800" }}>Use device picker</Text>
            </Pressable>
          </View>
        ) : null}

        {/* Top bar */}
        <View style={{ position: "absolute", top: 12, left: 12, right: 12, flexDirection: "row", justifyContent: "space-between" }}>
          <Pressable onPress={() => { stop(); onClose(); }} hitSlop={10} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(0,0,0,0.45)", alignItems: "center", justifyContent: "center" }} accessibilityRole="button" accessibilityLabel="Close camera">
            <AppIcon name="close" size={22} color="#fff" />
          </Pressable>
          {!error ? (
            <Pressable onPress={() => setFacing((f) => (f === "user" ? "environment" : "user"))} hitSlop={10} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(0,0,0,0.45)", alignItems: "center", justifyContent: "center" }} accessibilityRole="button" accessibilityLabel="Switch camera">
              <AppIcon name="camera" size={20} color="#fff" />
            </Pressable>
          ) : null}
        </View>

        {/* Shutter */}
        {!error && ready ? (
          <View style={{ position: "absolute", left: 0, right: 0, bottom: 40, alignItems: "center" }}>
            <Pressable onPress={capture} accessibilityRole="button" accessibilityLabel="Take photo" style={{ width: 74, height: 74, borderRadius: 37, borderWidth: 5, borderColor: "rgba(255,255,255,0.9)", alignItems: "center", justifyContent: "center" }}>
              <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: "#fff" }} />
            </Pressable>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}
