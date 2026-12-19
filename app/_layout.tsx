import "../global.css";
import { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View, ActivityIndicator } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import * as SplashScreen from "expo-splash-screen";
import { useAppFonts } from "@/theme/fonts";
import { AuthProvider, useAuth } from "@/lib/auth";
import { ThemeProvider, useThemeColors } from "@/theme/useTheme";
import { GiveTransitionProvider } from "@/features/give/GiveTransition";
import { PaymentsProvider } from "@/features/give/PaymentsProvider";
import { colors } from "@/theme/colors";

SplashScreen.preventAutoHideAsync();

/** Auth-gated navigator. Signed-in users get the app; others get the auth flow. */
function RootNavigator() {
  const { user, loading } = useAuth();
  const tc = useThemeColors();

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color={colors.brand.DEFAULT} />
      </View>
    );
  }

  const signedIn = !!user;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        headerStyle: { backgroundColor: tc.background },
        headerTintColor: tc.foreground,
        contentStyle: { backgroundColor: tc.background },
      }}
    >
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="activity" />
        <Stack.Screen name="campaign/[id]" />
        <Stack.Screen name="give/[campaign]" options={{ presentation: "modal" }} />
        <Stack.Screen name="comments/[post]" options={{ presentation: "transparentModal", animation: "slide_from_bottom" }} />
        <Stack.Screen name="messages/index" />
        <Stack.Screen name="messages/[id]" />
        <Stack.Screen name="messages/new" options={{ presentation: "modal" }} />
        <Stack.Screen name="create/post" options={{ presentation: "modal" }} />
        <Stack.Screen name="create/story" options={{ presentation: "fullScreenModal" }} />
        <Stack.Screen name="create/clip" options={{ presentation: "fullScreenModal" }} />
        <Stack.Screen name="create/live" options={{ presentation: "fullScreenModal" }} />
        <Stack.Screen name="charity/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="live/[id]" options={{ presentation: "fullScreenModal" }} />
        <Stack.Screen name="vod/[id]" options={{ headerShown: true, title: "Video" }} />
        <Stack.Screen name="p/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="u/[userId]" options={{ headerShown: false }} />
        <Stack.Screen name="about/index" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="trust/index" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="settings/topics" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="settings/blocked" options={{ animation: "slide_from_right" }} />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      {/* Reachable whether signed in or not (e.g. "Representing a charity?") */}
      <Stack.Screen name="organisations/index" />
      <Stack.Screen name="organisations/apply" />
      {/* Stripe returns here, often in a browser that isn't signed in */}
      <Stack.Screen name="connect/return" />
      <Stack.Screen name="connect/refresh" />
    </Stack>
  );
}

export default function RootLayout() {
  const { loaded, error } = useAppFonts();

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AuthProvider>
            <StatusBar style="auto" />
            <PaymentsProvider>
              <GiveTransitionProvider>
                <RootNavigator />
              </GiveTransitionProvider>
            </PaymentsProvider>
          </AuthProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
