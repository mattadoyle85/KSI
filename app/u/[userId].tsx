import { useLocalSearchParams } from "expo-router";
import { Placeholder } from "@/components/Placeholder";

export default function UserProfile() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  return (
    <Placeholder
      title="User"
      subtitle={`Public profile ${userId} — posts, follow, media.`}
    />
  );
}
