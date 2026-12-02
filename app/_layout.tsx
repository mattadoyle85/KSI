import "../global.css";
import { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import * as SplashScreen from "expo-splash-screen";
import { useAppFonts } from "@/theme/fonts";
import { AuthProvider } from "@/lib/auth";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { loaded, error } = useAppFonts();

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <StatusBar style="auto" />
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="campaign/[id]" options={{ headerShown: true, title: "Campaign" }} />
            <Stack.Screen name="charity/[id]" options={{ headerShown: true, title: "Charity" }} />
            <Stack.Screen name="live/[id]" options={{ presentation: "fullScreenModal" }} />
            <Stack.Screen name="vod/[id]" options={{ headerShown: true, title: "Video" }} />
            <Stack.Screen name="p/[id]" options={{ headerShown: true, title: "Post" }} />
            <Stack.Screen name="u/[userId]" options={{ headerShown: true, title: "Profile" }} />
          </Stack>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
