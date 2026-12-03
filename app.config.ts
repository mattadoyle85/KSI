import { ExpoConfig, ConfigContext } from "expo/config";

/**
 * App configuration.
 *
 * This is rebuilt from the KSI 2.0.0 blueprint (see BLUEPRINT.md) as a fresh,
 * owned project. Rebrand by editing the values here + src/theme/colors.ts.
 *
 * Secrets / per-environment values come from environment variables (.env),
 * NOT hardcoded — so pointing at a new backend or Firebase project is a
 * config change, not a code change.
 */

// ---- Rebrand these ----------------------------------------------------------
const APP_NAME = process.env.EXPO_PUBLIC_APP_NAME ?? "KSI";
const APP_SLUG = "ksi";
const APP_SCHEME = "ksi";
const BUNDLE_ID = process.env.EXPO_PUBLIC_BUNDLE_ID ?? "org.example.app";
const DEEP_LINK_HOST =
  process.env.EXPO_PUBLIC_DEEP_LINK_HOST ?? "app.example.org";
// -----------------------------------------------------------------------------

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: APP_NAME,
  slug: APP_SLUG,
  version: "2.0.0",
  scheme: APP_SCHEME,
  orientation: "portrait",
  userInterfaceStyle: "dark",
  icon: "./assets/icon.png",
  runtimeVersion: { policy: "appVersion" },
  platforms: ["ios", "android"],

  // Splash is configured via the expo-splash-screen plugin below (the top-level
  // `splash` key was removed from ExpoConfig in SDK 57).

  ios: {
    bundleIdentifier: BUNDLE_ID,
    supportsTablet: false,
    usesAppleSignIn: true,
    associatedDomains: [`applinks:${DEEP_LINK_HOST}`],
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      NSCameraUsageDescription:
        "This app uses the camera for stories, posts and going live.",
      NSMicrophoneUsageDescription:
        "This app uses the microphone for videos, stories and live streams.",
      NSPhotoLibraryUsageDescription:
        "This app shows your photos and videos so you can choose what to post.",
    },
    // googleServicesFile: "./GoogleService-Info.plist", // add your own
  },

  android: {
    package: BUNDLE_ID,
    adaptiveIcon: {
      foregroundImage: "./assets/icon-foreground.png",
      backgroundImage: "./assets/icon-background.png",
    },
    blockedPermissions: ["android.permission.SYSTEM_ALERT_WINDOW"],
    permissions: [
      "android.permission.RECORD_AUDIO",
      "android.permission.READ_MEDIA_IMAGES",
      "android.permission.READ_MEDIA_VIDEO",
      "android.permission.READ_MEDIA_VISUAL_USER_SELECTED",
    ],
    // googleServicesFile: "./google-services.json", // add your own
    intentFilters: [
      {
        action: "VIEW",
        autoVerify: true,
        category: ["BROWSABLE", "DEFAULT"],
        data: ["/p/", "/campaign/", "/charity/", "/u/", "/live/", "/vod/"].map(
          (pathPrefix) => ({ scheme: "https", host: DEEP_LINK_HOST, pathPrefix })
        ),
      },
    ],
  },

  plugins: [
    "expo-router",
    "expo-secure-store",
    "expo-web-browser",
    "expo-font",
    "expo-video",
    "expo-apple-authentication",
    [
      "expo-splash-screen",
      {
        backgroundColor: "#fafbf7",
        image: "./assets/splash-icon.png",
        imageWidth: 120,
        dark: { backgroundColor: "#0f1a14", image: "./assets/splash-icon.png" },
      },
    ],
    [
      "expo-image-picker",
      {
        photosPermission:
          "This app shows your photos and videos so you can choose what to post.",
        cameraPermission:
          "This app uses the camera for stories, posts and going live.",
      },
    ],
    [
      "expo-notifications",
      { color: "#1f7a4d", defaultChannel: "default", icon: "./assets/notification-icon.png" },
    ],
    ["@stripe/stripe-react-native", { enableGooglePay: true }],
  ],

  web: { bundler: "metro", output: "single", favicon: "./assets/icon.png" },

  // baseUrl lets the static web build live under a subpath (e.g. GitHub Pages
  // project site at /KSI). Set EXPO_PUBLIC_BASE_URL when exporting for Pages.
  experiments: { typedRoutes: true, baseUrl: process.env.EXPO_PUBLIC_BASE_URL || undefined },

  extra: {
    router: {},
    // eas: { projectId: "<your-own-eas-project-id>" },
  },
});
