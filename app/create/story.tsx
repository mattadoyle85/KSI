/**
 * Story creation — a full-screen composer, Instagram-style. Start from a photo
 * or video from your library, or a text story on an on-brand gradient. Add a
 * line of text, then share it to "Your story" (a send pill at the bottom). The
 * story is saved to the in-memory store so it's viewable from the rail straight
 * away; a real backend upload can slot in where noted.
 */
import { useRef, useState } from "react";
import { View, Text, Pressable, TextInput, Alert, Keyboard, KeyboardAvoidingView, Platform, StyleSheet, type PointerEvent as RNPointerEvent } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { FadeIn, useSharedValue, useAnimatedStyle } from "react-native-reanimated";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { GlassOverlayButton } from "@/components/GlassOverlayButton";
import { VideoPlayer } from "@/components/VideoPlayer";
import { colors } from "@/theme/colors";
import { useAuth } from "@/lib/auth";
import { env } from "@/lib/env";
import { pickMedia, pickFromCamera, type PickedMedia } from "@/features/create/upload";
import { WebCamera } from "@/components/WebCamera";
import { StoryBg } from "@/features/stories/StoryBg";
import { addMyStory, STORY_GRADIENTS, STORY_TEXT_COLORS } from "@/features/stories/draft";
import { publishStory } from "@/features/stories/publishStory";
import { CreateModeSwitcher } from "@/features/create/CreateModeSwitcher";

export default function CreateStory() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const me = { id: user?.id ?? "demo", name: user?.name ?? "You", handle: "you" };
  const [media, setMedia] = useState<PickedMedia | null>(null);
  const [bg, setBg] = useState(0);
  const [color, setColor] = useState(0);
  const [text, setText] = useState("");
  const [editing, setEditing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [camOpen, setCamOpen] = useState(false);
  const inputRef = useRef<TextInput>(null);

  // Draggable text overlay (Instagram-style): the committed text is a free-
  // floating block you drag to reposition within the canvas. Translation is
  // clamped to roughly the canvas bounds (via the onLayout-measured maxima).
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const maxX = useSharedValue(0);
  const maxY = useSharedValue(0);
  // Tagged 'worklet' so the native Pan.onUpdate worklet can call these directly
  // (they also run fine from the web pointer handlers on the JS thread).
  const clampX = (v: number) => { "worklet"; return Math.min(maxX.value, Math.max(-maxX.value, v)); };
  const clampY = (v: number) => { "worklet"; return Math.min(maxY.value, Math.max(-maxY.value, v)); };
  const pan = Gesture.Pan()
    .onStart(() => {
      startX.value = tx.value;
      startY.value = ty.value;
    })
    .onUpdate((e) => {
      tx.value = clampX(startX.value + e.translationX);
      ty.value = clampY(startY.value + e.translationY);
    });
  const dragStyle = useAnimatedStyle(() => ({ transform: [{ translateX: tx.value }, { translateY: ty.value }] }));
  const onCanvasLayout = (e: { nativeEvent: { layout: { width: number; height: number } } }) => {
    const { width, height } = e.nativeEvent.layout;
    maxX.value = Math.max(0, width / 2 - 32);
    maxY.value = Math.max(0, height / 2 - 48);
  };

  // DESKTOP-WEB FIX (same pattern as the comments sheet). RNGH's web Pan is
  // pointer-based but, wrapping a focusable/selectable <textarea>, the browser's
  // own mouse defaults (caret placement + text selection) pre-empt the pointer
  // stream, so a mouse drag selects the text instead of moving the block. On web
  // we drive the SAME tx/ty shared values from DOM pointer events (which RNW
  // maps from real PointerEvents that fire for mouse AND touch), and set
  // userSelect:none on the block so dragging never highlights the text. We only
  // treat it as a drag once the pointer moves past a small threshold, so a plain
  // click still falls through to focus the input for typing. Native keeps the
  // Gesture.Pan path above.
  const isWeb = Platform.OS === "web";
  const webDrag = useRef({ active: false, moved: false, sx: 0, sy: 0, baseX: 0, baseY: 0 });
  const onTextPointerDown = (e: RNPointerEvent) => {
    webDrag.current = { active: true, moved: false, sx: e.nativeEvent.clientX, sy: e.nativeEvent.clientY, baseX: tx.value, baseY: ty.value };
  };
  const onTextPointerMove = (e: RNPointerEvent) => {
    const d = webDrag.current;
    if (!d.active) return;
    const dx = e.nativeEvent.clientX - d.sx;
    const dy = e.nativeEvent.clientY - d.sy;
    if (!d.moved && Math.hypot(dx, dy) < 4) return; // let a plain click focus the input
    if (!d.moved) {
      d.moved = true;
      try {
        (e.currentTarget as unknown as Element).setPointerCapture?.(e.nativeEvent.pointerId);
      } catch {
        // setPointerCapture can fail silently — drag still tracks over the view.
      }
    }
    tx.value = clampX(d.baseX + dx);
    ty.value = clampY(d.baseY + dy);
  };
  const onTextPointerUp = () => {
    webDrag.current.active = false;
  };

  const textColor = STORY_TEXT_COLORS[color];
  const canShare = (!!media || text.trim().length > 0) && !sharing;

  const addMedia = async () => {
    try {
      const picked = await pickMedia("all");
      if (picked) {
        setMedia(picked);
        setEditing(false);
      }
    } catch {
      Alert.alert("Couldn't open your library", "Please allow photo access and try again.");
    }
  };

  // Camera: a live getUserMedia camera on web; expo-image-picker's camera on native.
  const captureFromCameraNative = async () => {
    try {
      // Request camera access first — without this the native camera silently
      // fails to open (it looked like "no camera access").
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          "Camera access needed",
          perm.canAskAgain
            ? "Allow camera access to take a photo for your story."
            : "Camera access is off. Turn it on in Settings > Kingdom Seed to use the camera.",
        );
        return;
      }
      const picked = await pickFromCamera("images");
      if (picked) {
        setMedia(picked);
        setEditing(false);
      }
    } catch {
      // camera unavailable / denied — ignore
    }
  };

  const openCamera = () => {
    if (Platform.OS === "web") setCamOpen(true);
    else void captureFromCameraNative();
  };

  const share = async () => {
    if (!canShare) return;
    setSharing(true);
    const caption = text.trim() || undefined;
    // Save locally first so "Your story" is viewable instantly (the viewer reads
    // your own story from the in-memory store, not the network).
    if (media) {
      addMyStory({ kind: media.type, uri: media.uri, text: caption, textColor });
    } else {
      addMyStory({ kind: "text", bg: STORY_GRADIENTS[bg], text: text.trim(), textColor });
    }
    // With a real backend, also upload + persist it so others can see it.
    if (env.apiConfigured) {
      try {
        await publishStory({ media, text: caption, bg: STORY_GRADIENTS[bg], textColor });
      } catch {
        Alert.alert("Couldn't publish your story", "It's saved on this device; please try again later.");
      }
    }
    // Back to the feed — the new "Your story" ring is the confirmation.
    router.replace("/(tabs)");
  };

  const focusText = () => {
    setEditing(true);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  return (
    <View className="flex-1 bg-black">
      {/* Backdrop: media, or a gradient for text stories */}
      {media ? (
        media.type === "video" ? (
          <VideoPlayer url={media.uri} muted={false} style={StyleSheet.absoluteFill} />
        ) : (
          <Image source={{ uri: media.uri }} style={StyleSheet.absoluteFill} contentFit="contain" />
        )
      ) : (
        <StoryBg colors={STORY_GRADIENTS[bg]} />
      )}

      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
        {/* Top bar */}
        <View className="flex-row items-center justify-between px-3" style={{ paddingTop: insets.top + 6 }}>
          <GlassOverlayButton hitSlop={10} onPress={() => router.back()} accessibilityLabel="Close">
            <AppIcon name="close" size={24} color="#fff" />
          </GlassOverlayButton>
          {editing ? (
            // While typing, swap the tool icons for a Done button that closes the
            // keyboard (there was previously no way to dismiss it).
            <Pressable
              hitSlop={10}
              onPress={() => { Keyboard.dismiss(); setEditing(false); }}
              accessibilityRole="button"
              accessibilityLabel="Done"
              className="rounded-full px-4 py-1.5"
              style={{ backgroundColor: "rgba(255,255,255,0.18)" }}
            >
              <Text style={{ color: "#fff", fontSize: 15, fontWeight: "800" }}>Done</Text>
            </Pressable>
          ) : (
            <View className="flex-row gap-2">
              <GlassOverlayButton hitSlop={10} onPress={focusText} accessibilityLabel="Text">
                <Text style={{ color: "#fff", fontSize: 18, fontWeight: "800" }}>Aa</Text>
              </GlassOverlayButton>
              <GlassOverlayButton hitSlop={10} onPress={openCamera} accessibilityLabel="Open camera">
                <AppIcon name="camera" size={22} color="#fff" />
              </GlassOverlayButton>
              <GlassOverlayButton hitSlop={10} onPress={addMedia} accessibilityLabel="Add media">
                <AppIcon name="image" size={22} color="#fff" />
              </GlassOverlayButton>
            </View>
          )}
        </View>

        {/* Centre: the editable story text. A full-area Pressable behind lets you
            tap anywhere to start typing; the text itself sits in a horizontally
            centred layer that can be dragged around the canvas once you've typed. */}
        <View className="flex-1" onLayout={onCanvasLayout}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={editing ? () => { Keyboard.dismiss(); setEditing(false); } : focusText}
            accessibilityRole="button"
            accessibilityLabel={editing ? "Done editing" : "Add text"}
          />

          <View pointerEvents="box-none" className="flex-1 items-center justify-center px-8">
            {editing || text.length > 0 ? (
              (() => {
                const textInput = (
                  <TextInput
                    ref={inputRef}
                    value={text}
                    onChangeText={setText}
                    onBlur={() => setEditing(false)}
                    placeholder={media ? "Add a caption…" : "Type something…"}
                    placeholderTextColor={media ? "rgba(255,255,255,0.7)" : textColor + "99"}
                    keyboardAppearance="dark"
                    multiline
                    style={{
                      color: textColor,
                      fontSize: 30,
                      lineHeight: 38,
                      fontWeight: "800",
                      textAlign: "center",
                      textShadowColor: "rgba(0,0,0,0.35)",
                      textShadowRadius: 10,
                      minWidth: 160,
                    }}
                  />
                );
                // The draggable block wraps the text (alignSelf:center + maxWidth,
                // no width:100%) so it reads as a free-floating movable object
                // rather than a full-width centred bar.
                return isWeb ? (
                  <Animated.View
                    onPointerDown={onTextPointerDown}
                    onPointerMove={onTextPointerMove}
                    onPointerUp={onTextPointerUp}
                    onPointerCancel={onTextPointerUp}
                    style={[dragStyle, { alignSelf: "center", maxWidth: "100%" }, { userSelect: "none", cursor: "grab" } as object]}
                  >
                    {textInput}
                  </Animated.View>
                ) : (
                  <GestureDetector gesture={pan}>
                    <Animated.View style={[dragStyle, { alignSelf: "center", maxWidth: "100%" }]}>{textInput}</Animated.View>
                  </GestureDetector>
                );
              })()
            ) : (
              <Animated.View entering={FadeIn} pointerEvents="none" className="items-center gap-2">
                <AppIcon name={media ? "smile" : "create"} size={30} color="rgba(255,255,255,0.85)" />
                <Text style={{ color: "rgba(255,255,255,0.85)", fontSize: 16 }}>{media ? "Tap to add text" : "Tap to type, or add a photo"}</Text>
              </Animated.View>
            )}
          </View>
        </View>

        {/* Tool rows */}
        <View style={{ paddingBottom: insets.bottom + 10, gap: 14 }}>
          {!editing && text.length === 0 ? (
            <View style={{ alignItems: "center" }}>
              <CreateModeSwitcher active="story" onDark />
            </View>
          ) : null}
          {/* Text colours (shown while typing) */}
          {editing || text.length > 0 ? (
            <View className="flex-row flex-wrap justify-center gap-3 px-6">
              {STORY_TEXT_COLORS.map((c, idx) => (
                <Pressable key={c} onPress={() => setColor(idx)} style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: c, borderWidth: idx === color ? 3 : 2, borderColor: idx === color ? colors.brand.bright : "rgba(255,255,255,0.6)" }} />
              ))}
            </View>
          ) : null}

          {/* Background swatches (text stories only) */}
          {!media ? (
            <View className="flex-row flex-wrap justify-center gap-3 px-6">
              {STORY_GRADIENTS.map((g, idx) => (
                <Pressable key={g.join()} onPress={() => setBg(idx)} style={{ width: 34, height: 34, borderRadius: 17, overflow: "hidden", borderWidth: idx === bg ? 3 : 0, borderColor: "#fff" }}>
                  <StoryBg colors={g} />
                </Pressable>
              ))}
            </View>
          ) : null}

          {/* Share to Your story */}
          <View className="flex-row items-center justify-end px-4 pt-1">
            <Pressable
              onPress={share}
              disabled={!canShare}
              className="flex-row items-center gap-2.5 rounded-full pl-1.5 pr-4 py-1.5"
              style={{ backgroundColor: canShare ? "#fff" : "rgba(255,255,255,0.4)" }}
            >
              <Avatar author={me} size={34} ring="none" />
              <Text style={{ color: colors.brand.deep, fontWeight: "800", fontSize: 15 }}>Your story</Text>
              <AppIcon name="send" size={18} color={colors.brand.deep} filled />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>

      <WebCamera
        visible={camOpen}
        onClose={() => setCamOpen(false)}
        onCapture={(m) => {
          setMedia(m);
          setEditing(false);
        }}
        onFallback={captureFromCameraNative}
      />
    </View>
  );
}
