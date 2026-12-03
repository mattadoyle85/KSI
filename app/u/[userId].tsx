import { useLocalSearchParams } from "expo-router";
import { ProfileView } from "@/components/ProfileView";

export default function UserProfile() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  return <ProfileView profileId={userId ?? "user"} isOwn={false} />;
}
