import { useLocalSearchParams } from "expo-router";
import { Placeholder } from "@/components/Placeholder";

export default function Vod() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Placeholder
      title="Video"
      subtitle={`Recorded stream / video ${id} — expo-video player.`}
    />
  );
}
