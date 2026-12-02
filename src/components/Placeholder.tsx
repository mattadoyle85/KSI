/**
 * Reusable stub screen. Each route in this scaffold renders one of these so the
 * app boots and navigates end-to-end; replace the bodies with the real UI as
 * you rebuild each screen against the running original app + your backend.
 */
import { View, Text, ScrollView } from "react-native";

export function Placeholder({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
}) {
  return (
    <ScrollView
      className="flex-1 bg-canvas-light dark:bg-canvas-dark"
      contentContainerClassName="p-6 gap-3"
    >
      <Text className="font-display text-3xl text-brand dark:text-gold-light">
        {title}
      </Text>
      {subtitle ? (
        <Text className="font-sans text-base text-text-muted">{subtitle}</Text>
      ) : null}
      <View className="h-px bg-brand-100 my-2" />
      {children ?? (
        <Text className="font-sans text-text-muted">
          Rebuild this screen here.
        </Text>
      )}
    </ScrollView>
  );
}
