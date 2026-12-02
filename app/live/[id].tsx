import { useLocalSearchParams } from "expo-router";
import { Placeholder } from "@/components/Placeholder";

export default function LiveStream() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Placeholder
      title="Live stream"
      subtitle={`Stream ${id} — video player, STOMP chat, viewer count, donations.`}
    />
  );
}
