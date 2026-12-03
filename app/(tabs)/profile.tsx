import { ProfileView } from "@/components/ProfileView";
import { useAuth } from "@/lib/auth";

export default function Profile() {
  const { user } = useAuth();
  return <ProfileView profileId={user?.id ?? "demo"} isOwn />;
}
