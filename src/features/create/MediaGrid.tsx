/**
 * Media picker — default/web implementation (this file is also what TypeScript
 * resolves for `./MediaGrid`; MediaGrid.native.tsx overrides it on device).
 *
 * Browsers can't enumerate the photo library, so there's no in-app grid on web
 * — a single tap opens the OS file picker (expo-image-picker), and we show a
 * strip of what's been chosen. Same props as the native grid so the create
 * screens don't branch on platform.
 */
import { Pressable, ScrollView, Text, View } from "react-native";
import { Image } from "expo-image";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { pickImages, pickMedia, type PickedMedia } from "./upload";

export type MediaGridKind = "images" | "videos" | "all";

type Props = {
  kind?: MediaGridKind;
  multiple?: boolean;
  selected?: PickedMedia[];
  onChange: (next: PickedMedia[]) => void;
};

export function MediaGrid({ kind = "images", multiple, selected = [], onChange }: Props) {
  const tc = useThemeColors();

  const choose = async () => {
    try {
      if (kind === "videos") {
        const v = await pickMedia("videos");
        if (v) onChange([v]);
        return;
      }
      if (multiple && kind !== "all") {
        const imgs = await pickImages(10);
        if (imgs.length) onChange(imgs);
        return;
      }
      const m = await pickMedia(kind === "all" ? "all" : "images");
      if (m) onChange([m]);
    } catch {
      // picker dismissed / unavailable — leave the current selection as-is
    }
  };

  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 18, padding: 28 }}>
      <Pressable
        onPress={choose}
        style={{
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
          paddingHorizontal: 28,
          paddingVertical: 22,
          borderRadius: 20,
          borderWidth: 1,
          borderColor: tc.foreground + "22",
          backgroundColor: tc.foreground + "08",
        }}
      >
        <AppIcon name="image" size={34} color={colors.brand.bright} />
        <Text style={{ color: tc.foreground, fontWeight: "700", fontSize: 16 }}>Choose from library</Text>
        <Text style={{ color: tc.muted, fontSize: 13 }}>
          {kind === "videos" ? "Pick a video from your device" : "Pick photos from your device"}
        </Text>
      </Pressable>

      {selected.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {selected.map((m, i) => (
            <View key={`${m.uri}:${i}`} style={{ width: 64, height: 80, borderRadius: 10, overflow: "hidden", backgroundColor: tc.foreground + "12" }}>
              <Image source={{ uri: m.uri }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
            </View>
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}
