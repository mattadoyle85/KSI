import { useLocalSearchParams } from "expo-router";
import { Placeholder } from "@/components/Placeholder";

export default function Charity() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Placeholder
      title="Charity"
      subtitle={`Charity ${id} — about, campaigns, donate.`}
    />
  );
}
