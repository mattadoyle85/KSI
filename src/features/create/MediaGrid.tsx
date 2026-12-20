/**
 * Media picker — default/web implementation (this file is also what TypeScript
 * resolves for `./MediaGrid`; MediaGrid.native.tsx overrides it on device).
 *
 * Browsers can't enumerate the photo library, so there's no live gallery grid
 * on web. This degrades gracefully into an Instagram "Add to story"-style
 * chooser: a "Recents" header, a Camera tile and a Library tile (a camera /
 * file picker opened via expo-image-picker), plus a grid of what you've chosen
 * so far — never a black empty state. Same props as the native grid so the
 * create screens don't branch on platform.
 */
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Image } from "expo-image";
import { AppIcon } from "@/components/AppIcon";
import type { IconName } from "@/components/icons";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { WebCamera } from "@/components/WebCamera";
import { pickImages, pickMedia, pickMediaMulti, pickFromCamera, type PickedMedia } from "./upload";

export type MediaGridKind = "images" | "videos" | "all";

type Props = {
  kind?: MediaGridKind;
  multiple?: boolean;
  selected?: PickedMedia[];
  onChange: (next: PickedMedia[]) => void;
};

/** A square chooser tile (camera / library). */
function ActionTile({
  icon,
  label,
  sub,
  onPress,
}: {
  icon: IconName;
  label: string;
  sub?: string;
  onPress: () => void;
}) {
  const tc = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{
        width: "31.5%",
        aspectRatio: 1,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingHorizontal: 6,
        borderWidth: 1,
        borderColor: tc.foreground + "1f",
        backgroundColor: tc.foreground + "0a",
      }}
    >
      <View style={{ width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: colors.brand.bright + "22" }}>
        <AppIcon name={icon} size={22} color={colors.brand.bright} />
      </View>
      <Text style={{ color: tc.foreground, fontWeight: "700", fontSize: 13 }}>{label}</Text>
      {sub ? <Text style={{ color: tc.muted, fontSize: 10, textAlign: "center" }}>{sub}</Text> : null}
    </Pressable>
  );
}

export function MediaGrid({ kind = "images", multiple, selected = [], onChange }: Props) {
  const tc = useThemeColors();
  const wantsVideo = kind === "videos";
  const [camOpen, setCamOpen] = useState(false);

  const add = (items: PickedMedia[]) => {
    if (!items.length) return;
    // A post is either a single video OR a photo carousel. A chosen video always
    // collapses the selection to just that video; single-select / video-only
    // grids likewise keep one item.
    const video = items.find((m) => m.type === "video");
    if (!multiple || wantsVideo || video) {
      onChange([video ?? items[0]]);
      return;
    }
    // Photos: if the current selection is a video, start a fresh carousel.
    const base = selected.some((m) => m.type === "video") ? [] : selected;
    const seen = new Set(base.map((m) => m.uri));
    const photos = items.filter((m) => m.type !== "video");
    const merged = [...base, ...photos.filter((m) => !seen.has(m.uri))].slice(0, 10);
    onChange(merged);
  };

  const chooseFromLibrary = async () => {
    try {
      if (wantsVideo) {
        const v = await pickMedia("videos");
        if (v) add([v]);
        return;
      }
      if (multiple) {
        // "all" offers photos + a video in one picker; "images" is photos-only.
        add(await (kind === "all" ? pickMediaMulti("all", 10) : pickImages(10)));
        return;
      }
      const m = await pickMedia(kind === "all" ? "all" : "images");
      if (m) add([m]);
    } catch {
      // picker dismissed / unavailable — leave the current selection as-is
    }
  };

  // Camera roll / capture fallback (used for video, and when the live camera
  // isn't available): expo-image-picker opens an <input capture> on web.
  const pickCameraViaPicker = async () => {
    try {
      const m = await pickFromCamera(wantsVideo ? "videos" : "images");
      if (m) add([m]);
    } catch {
      // camera unavailable / denied — ignore
    }
  };

  // Photos use a live getUserMedia camera; video capture goes through the picker.
  const openCamera = () => {
    if (wantsVideo) {
      void pickCameraViaPicker();
      return;
    }
    setCamOpen(true);
  };

  const remove = (uri: string) => onChange(selected.filter((m) => m.uri !== uri));

  return (
    <>
    <ScrollView contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 28 }}>
      <Text style={{ color: tc.muted, fontWeight: "700", fontSize: 13, paddingTop: 10, paddingBottom: 10 }}>
        Recents
      </Text>

      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 }}>
        <ActionTile
          icon="camera"
          label="Camera"
          sub={wantsVideo ? "Record" : "Take photo"}
          onPress={openCamera}
        />
        <ActionTile
          icon={wantsVideo ? "clips" : "image"}
          label="Library"
          sub={wantsVideo ? "Pick a video" : kind === "all" ? "Photos or video" : multiple ? "Pick photos" : "Pick a photo"}
          onPress={chooseFromLibrary}
        />

        {selected.map((m, i) => (
          <View
            key={`${m.uri}:${i}`}
            style={{ width: "31.5%", aspectRatio: 1, borderRadius: 14, overflow: "hidden", backgroundColor: tc.foreground + "12" }}
          >
            {m.type === "video" ? (
              <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
                <AppIcon name="clips" size={24} color={tc.muted} filled />
              </View>
            ) : (
              <Image source={{ uri: m.uri }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
            )}
            {multiple && !wantsVideo && m.type !== "video" ? (
              <View style={{ position: "absolute", top: 5, left: 5, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: colors.brand.bright, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ color: colors.brand.deep, fontSize: 11, fontWeight: "800" }}>{i + 1}</Text>
              </View>
            ) : null}
            <Pressable
              onPress={() => remove(m.uri)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Remove"
              style={{ position: "absolute", top: 5, right: 5, width: 22, height: 22, borderRadius: 11, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center" }}
            >
              <AppIcon name="close" size={13} color="#fff" />
            </Pressable>
          </View>
        ))}
      </View>

      <Text style={{ color: tc.muted, fontSize: 11, textAlign: "center", paddingTop: 18, lineHeight: 16 }}>
        On the web we can't browse your gallery — choose from your library or
        camera above.
      </Text>
    </ScrollView>
    <WebCamera
      visible={camOpen}
      onClose={() => setCamOpen(false)}
      onCapture={(m) => add([m])}
      onFallback={pickCameraViaPicker}
    />
    </>
  );
}
