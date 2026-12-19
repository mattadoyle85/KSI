import { useLocalSearchParams } from "expo-router";
import { CommentsExperience } from "@/features/feed/CommentsExperience";

/**
 * Full-screen post + comments view. The media starts full-screen and shrinks to
 * a top thumbnail as you drag up to open the comments (see CommentsExperience).
 */
export default function Comments() {
  const { post } = useLocalSearchParams<{ post: string }>();
  return <CommentsExperience postId={post ?? ""} />;
}
