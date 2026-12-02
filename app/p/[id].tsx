import { useLocalSearchParams } from "expo-router";
import { Placeholder } from "@/components/Placeholder";

export default function Post() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Placeholder
      title="Post"
      subtitle={`Post ${id} — media, prayers, comments, reactions.`}
    />
  );
}
