/**
 * Full-screen media viewer — the counterpart to the comments composer that
 * minimises the media. Tapping the post's media (image or video, normal or mini
 * thumbnail) opens this dark full-screen overlay showing the image at
 * `contentFit="contain"` or the video playing with sound. A close (X) button
 * top-right — or a tap on the backdrop — returns to the comments view.
 *
 * Rendered in a RN Modal so it sits above everything and works on
 * react-native-web. Theme-agnostic: the backdrop is always black (media sits
 * best on black in both light and dark mode), with white chrome.
 */
import { View, Pressable, StyleSheet, Modal } from "react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { GlassOverlayButton } from "@/components/GlassOverlayButton";
import { VideoPlayer } from "@/components/VideoPlayer";
import type { FeedItem } from "./types";

export function FullScreenMedia({
  visible,
  onClose,
  item,
}: {
  visible: boolean;
  onClose: () => void;
  item: FeedItem | undefined;
}) {
  const insets = useSafeAreaInsets();
  if (!item) return null;

  const videoUrl = item.kind === "post" ? item.videoUrl : undefined;
  const poster = item.kind === "post" ? item.imageUrl ?? item.thumbnailUrl : item.kind === "live" ? item.thumbnailUrl : undefined;
  const image = item.kind === "post" ? item.imageUrl ?? item.images?.[0] : item.kind === "live" ? item.thumbnailUrl : undefined;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "#000" }}>
        {/* Tapping the backdrop (or the media) dismisses back to the comments. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close full-screen media">
          {videoUrl ? (
            <VideoPlayer url={videoUrl} poster={poster} muted={false} contentFit="contain" style={StyleSheet.absoluteFill} />
          ) : image ? (
            <Image source={{ uri: image }} style={StyleSheet.absoluteFill} contentFit="contain" />
          ) : null}
        </Pressable>

        <GlassOverlayButton
          onPress={onClose}
          accessibilityLabel="Close"
          style={{ position: "absolute", top: insets.top + 10, right: 14 }}
        >
          <AppIcon name="close" size={24} color="#fff" />
        </GlassOverlayButton>
      </View>
    </Modal>
  );
}
