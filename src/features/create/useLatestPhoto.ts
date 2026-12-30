/**
 * The most-recent gallery PHOTO, resolved to a displayable file:// uri — used to
 * seed the create composer's preview Instagram-style, so the composer opens
 * showing your latest photo instead of an empty "add a photo" box.
 *
 * It is preview-only: the uri it returns is NOT fed into the upload pipeline
 * (that path still goes through expo-image-picker, which handles HEIC transcoding,
 * iCloud fetch and mime types that a raw MediaLibrary asset does not). Tapping the
 * preview opens the native picker instead.
 *
 * Fails soft on every axis: web, denied/undetermined permission, an empty
 * library, iCloud-only assets, or any thrown error all leave it null, and the
 * caller falls back to its placeholder.
 */
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import * as MediaLibrary from "expo-media-library";

export function useLatestPhoto(enabled: boolean): string | null {
  const [uri, setUri] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || Platform.OS === "web") return;
    let cancelled = false;

    (async () => {
      try {
        // Reuse the Photos grant the picker also uses; ask once if undetermined
        // (the system shows a single Photos prompt, as Instagram does on open).
        let perm = await MediaLibrary.getPermissionsAsync();
        if (!perm.granted && perm.canAskAgain) perm = await MediaLibrary.requestPermissionsAsync();
        if (!perm.granted || cancelled) return;

        const page = await MediaLibrary.getAssetsAsync({
          first: 1,
          mediaType: ["photo"],
          sortBy: [["creationTime", false]], // most-recent first
        });
        const asset = page.assets[0];
        if (!asset || cancelled) return;

        // Resolve to a local file:// uri expo-image can render on both platforms
        // (asset.uri is ph://… on iOS and content://… on Android, which the
        // image component can't always display).
        const info = await MediaLibrary.getAssetInfoAsync(asset);
        const resolved = info.localUri ?? asset.uri;
        if (!cancelled) setUri(resolved);
      } catch {
        // leave null — the caller shows its placeholder
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return uri;
}
