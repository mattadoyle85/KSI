/**
 * Media picker — the create flow's "pick from your library" affordance, shared
 * by every platform.
 *
 * NATIVE-FIRST: rather than render a bespoke in-app thumbnail grid (which had to
 * read the whole library with expo-media-library and mis-rendered videos on
 * Android), this opens the phone's OWN gallery picker and camera through
 * expo-image-picker — the native system UI people already know. The same code
 * path runs on web (react-native-web maps the picker to a file input / the live
 * getUserMedia camera), so the create screens never branch on platform.
 *
 * It shows a Camera tile and a Library tile plus a grid of what's been chosen so
 * far (numbered badges for a photo carousel, a remove button on each). Props are
 * unchanged from the old grid so `post.tsx` / `clip.tsx` are untouched.
 */
import { useState } from "react";
import { Alert, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { AppIcon } from "@/components/AppIcon";
import { GlassOverlayButton } from "@/components/GlassOverlayButton";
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

const isNative = Platform.OS !== "web";

/**
 * Ask for photo-library access before opening the native picker, surfacing a
 * denial instead of letting the picker fail silently. Returns false only on a
 * hard, non-recoverable denial; on web (and wherever the OS picker needs no
 * grant) it resolves true.
 */
async function ensureLibraryAccess(): Promise<boolean> {
  if (!isNative) return true;
  try {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted && !perm.canAskAgain) {
      Alert.alert(
        "Photo access is off",
        "Turn on photo access in Settings > Kingdom Seed to pick from your library.",
      );
      return false;
    }
  } catch {
    // If the permission check itself throws, still let the picker try — the
    // system picker often works without an explicit grant.
  }
  return true;
}

/** Ask for camera access before launching the native camera. */
async function ensureCameraAccess(): Promise<boolean> {
  try {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        "Camera access needed",
        perm.canAskAgain
          ? "Allow camera access to take a photo or video."
          : "Camera access is off. Turn it on in Settings > Kingdom Seed to use the camera.",
      );
      return false;
    }
  } catch {
    return false;
  }
  return true;
}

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
      if (!(await ensureLibraryAccess())) return;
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

  // Native camera (expo-image-picker's launchCameraAsync) / web file-capture
  // fallback. Used for video, and on native for photos too.
  const pickCameraViaPicker = async () => {
    try {
      if (isNative && !(await ensureCameraAccess())) return;
      const m = await pickFromCamera(wantsVideo ? "videos" : "images");
      if (m) add([m]);
    } catch {
      // camera unavailable / denied — ignore
    }
  };

  // Photos on web use a live getUserMedia camera; video and all native capture
  // go straight through expo-image-picker's native camera.
  const openCamera = () => {
    if (isNative || wantsVideo) {
      void pickCameraViaPicker();
      return;
    }
    setCamOpen(true);
  };

  const remove = (uri: string) => onChange(selected.filter((m) => m.uri !== uri));

  const libSub = wantsVideo
    ? "Pick a video"
    : kind === "all"
      ? "Photos or video"
      : multiple
        ? "Pick photos"
        : "Pick a photo";

  return (
    <>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 28 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10, paddingTop: 12 }}>
          <ActionTile
            icon="camera"
            label="Camera"
            sub={wantsVideo ? "Record" : "Take photo"}
            onPress={openCamera}
          />
          <ActionTile
            icon={wantsVideo ? "clips" : "image"}
            label="Library"
            sub={libSub}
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
              <GlassOverlayButton
                onPress={() => remove(m.uri)}
                hitSlop={8}
                size={22}
                accessibilityLabel="Remove"
                style={{ position: "absolute", top: 5, right: 5 }}
              >
                <AppIcon name="close" size={13} color="#fff" />
              </GlassOverlayButton>
            </View>
          ))}
        </View>

        <Text style={{ color: tc.muted, fontSize: 11, textAlign: "center", paddingTop: 18, lineHeight: 16 }}>
          {wantsVideo
            ? "Pick a video from your library, or record a new one with the camera."
            : "Pick from your library, or take a new one with the camera."}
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
