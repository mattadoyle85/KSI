/**
 * Feed-card share control. Native-first: tapping it opens the OS share sheet
 * (`Share.share`) directly — one tap, and nothing is drawn inside the card, so
 * there is no fan of targets or "Copied" pill to overlap the other actions or
 * get clipped by the media's overflow.
 *
 * On web (no reliable OS share sheet) it opens the app's existing ShareSheet,
 * whose "Copied" confirmation lives inside the sheet (a Modal) so it is always
 * visible rather than clipped.
 *
 * This replaces the shared ShareButton on the feed card, whose arc of share
 * targets + "Copied" toast sprang UP over the media / action bar — clipped by
 * the media block's overflow:hidden and overlapping the neighbouring buttons
 * (the send icon / envelope / floating orange check the CEO flagged).
 */
import { useState } from "react";
import { Platform, Pressable, Share, Text, View } from "react-native";
import { AppIcon } from "@/components/AppIcon";
import { ShareSheet } from "@/components/ShareSheet";
import { useThemeColors } from "@/theme/useTheme";

export function FeedShareButton({
  link,
  title,
  onShared,
  size = 24,
  color,
  label = false,
}: {
  /** The URL to share. Build it with Linking.createURL so it resolves on web and native. */
  link: string;
  /** Optional subject / message title. */
  title?: string;
  /** Fires once a share settles (e.g. to bump a share count). */
  onShared?: () => void;
  size?: number;
  /** Override the icon colour (e.g. white over video). Defaults to the theme foreground. */
  color?: string;
  /** Show a "Share" caption under the icon (rail / over-video style). */
  label?: boolean;
}) {
  const tc = useThemeColors();
  const [sheetOpen, setSheetOpen] = useState(false);
  const tint = color ?? tc.foreground;

  const onPress = async () => {
    if (Platform.OS === "web") {
      setSheetOpen(true);
      return;
    }
    try {
      await Share.share(title ? { message: `${title}\n${link}` } : { message: link });
    } catch {
      return; // cancelled / dismissed
    }
    onShared?.();
  };

  return (
    <View style={{ alignItems: "center", gap: label ? 4 : 0 }}>
      <Pressable
        hitSlop={8}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="Share"
        style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}
      >
        <AppIcon name="share" size={size} color={tint} />
      </Pressable>
      {label ? <Text style={{ color: tint, fontSize: 11, fontWeight: "500" }}>Share</Text> : null}
      {Platform.OS === "web" ? (
        <ShareSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} link={link} title={title} />
      ) : null}
    </View>
  );
}
