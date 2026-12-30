import { Tabs } from "expo-router";
import { View, useWindowDimensions } from "react-native";
import { AppIcon } from "@/components/AppIcon";
import { ResponsiveTabBar, RAIL_BREAKPOINT, RAIL_WIDTH } from "@/components/ResponsiveTabBar";
import { UploadIndicator } from "@/features/create/UploadIndicator";
import { SaveToast } from "@/features/collections/SaveToastOverlay";

/**
 * Navigation shell: a floating frosted-glass pill on phones, and a vertical left
 * rail on wide web (Instagram-style). The bar itself is ResponsiveTabBar; here we
 * mount it and pad the scene left by the rail width on wide screens.
 */
export default function TabsLayout() {
  const { width } = useWindowDimensions();
  // Pad the scene by the rail whenever the rail nav is showing (foldable band
  // and up), so it matches ResponsiveTabBar.
  const wide = width >= RAIL_BREAKPOINT;
  return (
    <View style={{ flex: 1 }}>
    <Tabs
      tabBar={(props) => <ResponsiveTabBar {...(props as any)} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { paddingLeft: wide ? RAIL_WIDTH : 0 },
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
      {/* Background-upload pill — overlays every tab after you hit Share. */}
      <UploadIndicator />
      {/* One-tap-save toast ("Saved · Add to collection"). */}
      <SaveToast />
    </View>
  );
}
