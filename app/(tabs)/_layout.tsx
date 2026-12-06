import { Tabs } from "expo-router";
import { View, StyleSheet } from "react-native";
import { BlurView } from "expo-blur";
import { useColorScheme } from "nativewind";
import { AppIcon } from "@/components/AppIcon";
import { useThemeColors } from "@/theme/useTheme";

/**
 * Bottom navigation: Home · Search · Create(+) · Clips · Profile. A frosted-glass
 * (blurred, translucent) bar that content scrolls under, with a neutral active
 * tint (the theme foreground, not a brand color) — Instagram-style.
 */
export default function TabsLayout() {
  const tc = useThemeColors();
  const { colorScheme } = useColorScheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: tc.foreground,
        tabBarInactiveTintColor: tc.muted,
        tabBarStyle: {
          position: "absolute",
          backgroundColor: "transparent",
          borderTopColor: tc.border,
          borderTopWidth: StyleSheet.hairlineWidth,
          elevation: 0,
          height: 92,
          paddingTop: 12,
        },
        tabBarBackground: () => (
          <BlurView
            tint={colorScheme === "dark" ? "dark" : "light"}
            intensity={40}
            style={[StyleSheet.absoluteFill, { backgroundColor: tc.background + "99" }]}
          />
        ),
        tabBarLabelStyle: { fontFamily: "Figtree_500Medium", fontSize: 11, marginTop: 8 },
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
