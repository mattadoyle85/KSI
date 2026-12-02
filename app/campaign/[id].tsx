import { useLocalSearchParams } from "expo-router";
import { Placeholder } from "@/components/Placeholder";

export default function Campaign() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Placeholder
      title="Campaign"
      subtitle={`Fundraising campaign ${id} — progress, donate, updates.`}
    />
  );
}
