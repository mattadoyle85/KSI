import { Tabs } from "expo-router";
import { View } from "react-native";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";

/**
 * Bottom navigation matching the real app: Home · Search · Create(+) · Clips ·
 * Profile. Apple (SF Symbol) icons, vivid-mint active tint.
 */
export default function TabsLayout() {
  const tc = useThemeColors();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brand.bright,
        tabBarInactiveTintColor: tc.muted,
        tabBarStyle: {
          backgroundColor: tc.background,
          borderTopColor: tc.border,
          borderTopWidth: 1,
          height: 88,
          paddingTop: 8,
        },
        tabBarLabelStyle: { fontFamily: "Figtree_500Medium", fontSize: 11 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, focused }) => (
            <AppIcon name="home" color={color} filled={focused} size={26} />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: "Search",
          tabBarIcon: ({ color }) => <AppIcon name="search" color={color} size={26} />,
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: "Create",
          tabBarIcon: ({ color }) => (
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 9,
                borderWidth: 2,
                borderColor: color,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <AppIcon name="create" color={color} size={20} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="clips"
        options={{
          title: "Clips",
          tabBarIcon: ({ color, focused }) => (
            <AppIcon name="clips" color={color} filled={focused} size={26} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, focused }) => (
            <AppIcon name="profile" color={color} filled={focused} size={26} />
          ),
        }}
      />
    </Tabs>
  );
}
