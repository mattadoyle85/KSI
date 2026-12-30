import { useEffect, useRef, useState } from "react";
import { View, Text, TextInput, Pressable, FlatList } from "react-native";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { useThemeMode } from "@/theme/useTheme";
import { money } from "@/lib/format";
import { EmojiPicker } from "@/features/emoji/EmojiPicker";
import type { ChatMessage } from "./types";

function Row({ m }: { m: ChatMessage }) {
  if (m.kind === "donation") {
    return (
      <View className="self-start flex-row items-center gap-1.5 bg-gold/90 rounded-full px-3 py-1 my-0.5">
        <AppIcon name="give" size={14} color="#0a1410" filled />
        <Text className="text-brand-deep text-[13px] font-semibold">
          {m.author.name} gave {m.amount ? money(m.amount, m.currency) : ""}
        </Text>
      </View>
    );
  }
  return (
    <View className="flex-row my-1 pr-10">
      <Text className="text-white text-[13px]">
        <Text className="font-semibold text-white/80">{m.author.name} </Text>
        {m.text}
      </Text>
    </View>
  );
}

export function LiveChat({
  messages,
  onSend,
}: {
  messages: ChatMessage[];
  onSend: (text: string) => void;
}) {
  const { scheme } = useThemeMode();
  const [text, setText] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const listRef = useRef<FlatList<ChatMessage>>(null);

  useEffect(() => {
    const t = setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(t);
  }, [messages.length]);

  const submit = () => {
    onSend(text);
    setText("");
  };

  return (
    <View>
      {/* Messages overlay (last few, fading up into the video) */}
      <FlatList
        ref={listRef}
        data={messages.slice(-30)}
        keyExtractor={(m) => m.id}
        renderItem={({ item }) => <Row m={item} />}
        showsVerticalScrollIndicator={false}
        style={{ maxHeight: 220 }}
        contentContainerStyle={{ justifyContent: "flex-end", flexGrow: 1, paddingHorizontal: 12 }}
      />

      {showEmoji ? (
        <View className="mx-3 mb-2 rounded-2xl overflow-hidden">
          <EmojiPicker height={260} onSelect={(e) => setText((t) => t + e)} />
        </View>
      ) : null}

      {/* Input bar */}
      <View className="flex-row items-center gap-2 px-3 pt-2">
        <View className="flex-1 flex-row items-center gap-2 bg-foreground/10 border border-white/15 rounded-full px-4 h-11">
          <Pressable hitSlop={6} onPress={() => setShowEmoji((v) => !v)} accessibilityRole="button" accessibilityLabel="Emoji">
            <AppIcon name="smile" size={22} color={showEmoji ? colors.brand.bright : "rgba(255,255,255,0.6)"} />
          </Pressable>
          <TextInput
            className="flex-1 text-white"
            placeholder="Say something nice…"
            placeholderTextColor="rgba(255,255,255,0.5)"
            value={text}
            onChangeText={setText}
            onSubmitEditing={submit}
            returnKeyType="send"
            keyboardAppearance={scheme}
          />
          <Pressable hitSlop={6} onPress={submit} disabled={!text.trim()} accessibilityRole="button" accessibilityLabel="Send">
            <AppIcon
              name="send"
              size={26}
              color={text.trim() ? colors.brand.bright : "rgba(255,255,255,0.4)"}
              filled
            />
          </Pressable>
        </View>
        <Pressable className="w-11 h-11 rounded-full items-center justify-center bg-gold" accessibilityRole="button" accessibilityLabel="Give">
          <AppIcon name="give" size={22} color="#0a1410" filled />
        </Pressable>
      </View>
    </View>
  );
}
