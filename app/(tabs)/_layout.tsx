import { Tabs } from "expo-router";
import { Text, type ColorValue } from "react-native";
import { colors } from "@/theme/colors";

/**
 * Tab bar reconstructed from the app's feature set: Home feed, Discover
 * (campaigns/charities), Live, Wallet (donations/payouts), Profile.
 * Icons use the Material Symbols font that the original app bundled — swap for
 * your preferred icon set.
 */
function Icon({ name, color }: { name: string; color: ColorValue }) {
  return (
    <Text style={{ fontFamily: "MaterialSymbols_400Regular", fontSize: 24, color }}>
      {name}
    </Text>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brand.DEFAULT,
        tabBarInactiveTintColor: colors.text.muted,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Home", tabBarIcon: ({ color }) => <Icon name="home" color={color} /> }}
      />
      <Tabs.Screen
        name="discover"
        options={{ title: "Discover", tabBarIcon: ({ color }) => <Icon name="explore" color={color} /> }}
      />
      <Tabs.Screen
        name="live"
        options={{ title: "Live", tabBarIcon: ({ color }) => <Icon name="sensors" color={color} /> }}
      />
      <Tabs.Screen
        name="wallet"
        options={{ title: "Wallet", tabBarIcon: ({ color }) => <Icon name="account_balance_wallet" color={color} /> }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: "Profile", tabBarIcon: ({ color }) => <Icon name="person" color={color} /> }}
      />
    </Tabs>
  );
}
