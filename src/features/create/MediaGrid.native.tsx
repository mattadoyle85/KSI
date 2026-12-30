/**
 * In-app media grid (native) — the Instagram "pick from your library" grid.
 * Reads the device photo library with expo-media-library and shows a 4-column
 * thumbnail grid; the first cell is a camera tile. Tapping a thumbnail selects
 * it (numbered badges when `multiple`, a single highlight otherwise) and emits
 * the chosen assets as `PickedMedia` via `onChange`.
 *
 * Photo-library uris are `ph://` (iOS) / `content://` (Android). iOS `ph://`
 * uris do NOT render in <Image>, so each thumbnail resolves a displayable file
 * uri via `getAssetInfoAsync().localUri` (cached per asset); the same resolve
 * runs on selection so the upload path (fetch → blob) works.
 *
 * Web has its own one-tap fallback in MediaGrid.web.tsx (browsers can't
 * enumerate the library).
 */
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Image } from "expo-image";
import * as MediaLibrary from "expo-media-library/legacy";
import * as ImagePicker from "expo-image-picker";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import type { PickedMedia } from "./upload";

const COLS = 4;
const GAP = 2;

export type MediaGridKind = "images" | "videos" | "all";

type Props = {
  kind?: MediaGridKind;
  multiple?: boolean;
  /** Ignored on native (the grid owns its selection); used by the web fallback. */
  selected?: PickedMedia[];
  onChange: (next: PickedMedia[]) => void;
};

function mediaTypesFor(kind: MediaGridKind): MediaLibrary.MediaTypeValue[] {
  if (kind === "images") return [MediaLibrary.MediaType.photo];
  if (kind === "videos") return [MediaLibrary.MediaType.video];
  return [MediaLibrary.MediaType.photo, MediaLibrary.MediaType.video];
}

async function assetToPicked(asset: MediaLibrary.Asset): Promise<PickedMedia> {
  let uri = asset.uri;
  try {
    const info = await MediaLibrary.getAssetInfoAsync(asset);
    if (info.localUri) uri = info.localUri;
  } catch {
    // fall back to the library uri
  }
  return {
    uri,
    type: asset.mediaType === MediaLibrary.MediaType.video ? "video" : "image",
    width: asset.width || undefined,
    height: asset.height || undefined,
    durationMs: asset.duration ? Math.round(asset.duration * 1000) : undefined,
  };
}

/**
 * iOS `ph://` uris don't render in <Image>, so resolve each thumbnail to a
 * displayable file uri (`localUri`) and cache it per asset id so re-renders and
 * FlatList recycling don't re-resolve. Android uris (`content://`/`file://`)
 * render directly, so we only resolve `ph://`.
 */
const thumbUriCache = new Map<string, string>();

function Thumb({ asset, placeholder }: { asset: MediaLibrary.Asset; placeholder: string }) {
  const needsResolve = typeof asset.uri === "string" && asset.uri.startsWith("ph://");
  const [uri, setUri] = useState<string | undefined>(
    needsResolve ? thumbUriCache.get(asset.id) : asset.uri,
  );
  useEffect(() => {
    if (!needsResolve || uri) return;
    let active = true;
    (async () => {
      try {
        const info = await MediaLibrary.getAssetInfoAsync(asset);
        const resolved = info.localUri ?? asset.uri;
        if (resolved) thumbUriCache.set(asset.id, resolved);
        if (active && resolved) setUri(resolved);
      } catch {
        if (active) setUri(asset.uri);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asset.id]);
  return (
    <Image
      source={uri ? { uri } : undefined}
      style={{ width: "100%", height: "100%", backgroundColor: placeholder }}
      contentFit="cover"
      transition={120}
    />
  );
}

const CAMERA_ITEM = { __camera: true } as const;
type GridItem = typeof CAMERA_ITEM | MediaLibrary.Asset;
const isCamera = (i: GridItem): i is typeof CAMERA_ITEM => (i as any).__camera === true;

export function MediaGrid({ kind = "images", multiple, onChange }: Props) {
  const tc = useThemeColors();
  const { width } = useWindowDimensions();
  const cell = Math.floor((width - GAP * (COLS - 1)) / COLS);

  const [perm, requestPerm] = MediaLibrary.usePermissions();
  const [assets, setAssets] = useState<MediaLibrary.Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [picked, setPicked] = useState<Record<string, PickedMedia>>({});
  const [order, setOrder] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!perm) return;
      if (!perm.granted) {
        if (perm.canAskAgain) {
          const r = await requestPerm();
          if (!r.granted) {
            if (active) setLoading(false);
            return;
          }
        } else {
          if (active) setLoading(false);
          return;
        }
      }
      try {
        const res = await MediaLibrary.getAssetsAsync({
          first: 90,
          mediaType: mediaTypesFor(kind),
          sortBy: [[MediaLibrary.SortBy.creationTime, false]],
        });
        if (active) setAssets(res.assets);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perm?.granted, perm?.canAskAgain, kind]);

  const emit = (nextOrder: string[], nextPicked: Record<string, PickedMedia>) =>
    onChange(nextOrder.map((id) => nextPicked[id]).filter(Boolean) as PickedMedia[]);

  const toggle = useCallback(
    async (asset: MediaLibrary.Asset) => {
      const id = asset.id;
      if (order.includes(id)) {
        const nextOrder = order.filter((x) => x !== id);
        setOrder(nextOrder);
        emit(nextOrder, picked);
        return;
      }
      const media = picked[id] ?? (await assetToPicked(asset));
      const nextPicked = { ...picked, [id]: media };
      const nextOrder = multiple ? [...order, id] : [id];
      setPicked(nextPicked);
      setOrder(nextOrder);
      emit(nextOrder, nextPicked);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [order, picked, multiple],
  );

  const openCamera = async () => {
    try {
      // The camera needs its OWN permission (separate from photo-library read).
      // launchCameraAsync does not request it for us and rejects when it's
      // missing, so ask first and make a denial visible instead of silent.
      const camPerm = await ImagePicker.requestCameraPermissionsAsync();
      if (!camPerm.granted) {
        Alert.alert(
          "Camera access needed",
          camPerm.canAskAgain
            ? "Allow camera access to take a photo or video."
            : "Camera access is off. Turn it on in Settings > Kingdom Seed to take a photo or video.",
        );
        return;
      }
      const res = await ImagePicker.launchCameraAsync({
        mediaTypes: kind === "videos" ? ["videos"] : ["images"],
        quality: 1,
      });
      if (res.canceled || !res.assets?.length) return;
      const a = res.assets[0];
      const media: PickedMedia = {
        uri: a.uri,
        type: a.type === "video" ? "video" : "image",
        mimeType: a.mimeType,
        width: a.width || undefined,
        height: a.height || undefined,
        durationMs: a.duration ?? undefined,
      };
      const id = `cam:${a.uri}`;
      const nextPicked = { ...picked, [id]: media };
      const nextOrder = multiple ? [...order, id] : [id];
      setPicked(nextPicked);
      setOrder(nextOrder);
      emit(nextOrder, nextPicked);
    } catch (e) {
      // Surface the failure instead of swallowing it, so a broken capture is
      // visible rather than looking like a dead button.
      Alert.alert(
        "Couldn't open the camera",
        e instanceof Error && e.message ? e.message : "Please try again.",
      );
    }
  };

  if (!loading && perm && !perm.granted) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 28 }}>
        <AppIcon name="image" size={40} color={tc.muted} />
        <Text style={{ color: tc.foreground, fontWeight: "700", fontSize: 16 }}>Photo access needed</Text>
        <Text style={{ color: tc.muted, textAlign: "center", lineHeight: 20 }}>
          Allow access to your photos to pick from your library here.
        </Text>
        <Pressable
          onPress={() => requestPerm()}
          style={{ backgroundColor: colors.brand.bright, borderRadius: 999, paddingHorizontal: 20, paddingVertical: 10 }}
        >
          <Text style={{ color: colors.brand.deep, fontWeight: "800" }}>Allow access</Text>
        </Pressable>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={colors.brand.bright} />
      </View>
    );
  }

  const data: GridItem[] = [CAMERA_ITEM, ...assets];

  return (
    <FlatList
      data={data}
      keyExtractor={(item) => (isCamera(item) ? "camera" : item.id)}
      numColumns={COLS}
      initialNumToRender={24}
      contentContainerStyle={{ paddingBottom: 96 }}
      ListHeaderComponent={
        <Text style={{ color: tc.muted, fontWeight: "700", fontSize: 13, paddingHorizontal: 4, paddingTop: 8, paddingBottom: 8 }}>
          Recents
        </Text>
      }
      columnWrapperStyle={{ gap: GAP, marginBottom: GAP }}
      renderItem={({ item }) => {
        if (isCamera(item)) {
          return (
            <Pressable
              onPress={openCamera}
              style={{ width: cell, height: cell, alignItems: "center", justifyContent: "center", backgroundColor: tc.foreground + "12" }}
            >
              <AppIcon name="camera" size={26} color={tc.foreground} />
              <Text style={{ color: tc.muted, fontSize: 11, marginTop: 4 }}>Camera</Text>
            </Pressable>
          );
        }
        const idx = order.indexOf(item.id);
        const on = idx >= 0;
        const isVid = item.mediaType === MediaLibrary.MediaType.video;
        return (
          <Pressable onPress={() => toggle(item)} style={{ width: cell, height: cell }}>
            <Thumb asset={item} placeholder={tc.foreground + "12"} />
            {on ? <View style={{ position: "absolute", inset: 0, borderWidth: 3, borderColor: colors.brand.bright }} /> : null}
            {isVid ? (
              <View style={{ position: "absolute", bottom: 4, left: 4, flexDirection: "row", alignItems: "center", gap: 3 }}>
                <AppIcon name="clips" size={12} color="#fff" filled />
              </View>
            ) : null}
            <View
              style={{
                position: "absolute",
                top: 5,
                right: 5,
                width: 22,
                height: 22,
                borderRadius: 11,
                borderWidth: 1.5,
                borderColor: "#fff",
                backgroundColor: on ? colors.brand.bright : "rgba(0,0,0,0.25)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {on ? (
                multiple ? (
                  <Text style={{ color: colors.brand.deep, fontSize: 12, fontWeight: "800" }}>{idx + 1}</Text>
                ) : (
                  <AppIcon name="check" size={13} color={colors.brand.deep} />
                )
              ) : null}
            </View>
          </Pressable>
        );
      }}
    />
  );
}
