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
// Permanent app identity — confirm before the first store build (changing it
// after submission means a new app). Overridable via env.
const BUNDLE_ID =
  process.env.EXPO_PUBLIC_BUNDLE_ID ?? "org.kingdomseedinternational.app";
const DEEP_LINK_HOST =
  process.env.EXPO_PUBLIC_DEEP_LINK_HOST ?? "app.kingdomseedinternational.org";
// Firebase native config files (download from the Firebase console). Builds
// work without them, but Firebase auth/push only function once they're set.
const GOOGLE_SERVICES_IOS = process.env.GOOGLE_SERVICES_PLIST || undefined;
const GOOGLE_SERVICES_ANDROID = process.env.GOOGLE_SERVICES_JSON || undefined;
// -----------------------------------------------------------------------------

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: APP_NAME,
  slug: APP_SLUG,
  version: "2.0.0",
  scheme: APP_SCHEME,
  // "default" = no global lock; iOS phone vs large-window orientations are set in ios.infoPlist below.
  orientation: "default",
  userInterfaceStyle: "dark",
  icon: "./assets/icon.png",
  runtimeVersion: { policy: "appVersion" },
  // EAS Update endpoint (added by `eas update:configure`; dynamic config can't
  // be written automatically). Ties over-the-air updates to the EAS project.
  updates: { url: "https://u.expo.dev/4be81a7f-1594-4443-b26d-3438f305358b" },
  platforms: ["ios", "android"],

  // Splash is configured via the expo-splash-screen plugin below (the top-level
  // `splash` key was removed from ExpoConfig in SDK 57).

  ios: {
    bundleIdentifier: BUNDLE_ID,
    // Declare large-screen support so iOS runs the app natively at the full
    // window size instead of the letterboxed iPhone "compatibility mode" on
    // iPad and the unfolded iPhone Duo (foldable). Combined with
    // requireFullScreen:false this makes the app resizable to fill the real
    // window. Phones stay portrait (see infoPlist below); the UI is
    // responsive via useWindowDimensions, so the extra width is used, not scaled.
    supportsTablet: true,
    // UIRequiresFullScreen=false: opt in to being resizable (Split View / Slide
    // Over), which is what lets the window fill the unfolded screen rather than
    // snapping to a fixed phone-sized canvas. This is Expo's default, set here
    // explicitly to document the intent.
    requireFullScreen: false,
    usesAppleSignIn: true,
    associatedDomains: [`applinks:${DEEP_LINK_HOST}`],
    infoPlist: {
      // Phones stay portrait; large windows (iPad / unfolded foldable) may
      // rotate. A top-level `orientation: "portrait"` would pin
      // both idioms to portrait, which keeps iOS from using the full window.
      UISupportedInterfaceOrientations: ["UIInterfaceOrientationPortrait"],
      "UISupportedInterfaceOrientations~ipad": [
        "UIInterfaceOrientationPortrait",
        "UIInterfaceOrientationPortraitUpsideDown",
        "UIInterfaceOrientationLandscapeLeft",
        "UIInterfaceOrientationLandscapeRight",
      ],
      ITSAppUsesNonExemptEncryption: false,
      NSCameraUsageDescription:
        "This app uses the camera for stories, posts and going live.",
      NSMicrophoneUsageDescription:
        "This app uses the microphone for videos, stories and live streams.",
      NSPhotoLibraryUsageDescription:
        "This app shows your photos and videos so you can choose what to post.",
    },
    googleServicesFile: GOOGLE_SERVICES_IOS,
  },

  android: {
    package: BUNDLE_ID,
    adaptiveIcon: {
      foregroundImage: "./assets/icon-foreground.png",
      backgroundImage: "./assets/icon-background.png",
    },
    blockedPermissions: ["android.permission.SYSTEM_ALERT_WINDOW"],
    permissions: [
      "android.permission.CAMERA",
      "android.permission.RECORD_AUDIO",
      "android.permission.READ_MEDIA_IMAGES",
      "android.permission.READ_MEDIA_VIDEO",
      "android.permission.READ_MEDIA_VISUAL_USER_SELECTED",
    ],
    googleServicesFile: GOOGLE_SERVICES_ANDROID,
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
      "@config-plugins/react-native-webrtc",
      {
        cameraPermission: "KSI uses your camera so you can broadcast live.",
        microphonePermission: "KSI uses your microphone so you can broadcast live.",
      },
    ],
    [
      "expo-splash-screen",
      {
        backgroundColor: "#FAF5F2",
        image: "./assets/splash-icon.png",
        imageWidth: 120,
        dark: { backgroundColor: "#0A0A0B", image: "./assets/splash-icon.png" },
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
      "expo-media-library",
      {
        photosPermission:
          "This app shows your photos and videos so you can choose what to post.",
        savePhotosPermission:
          "This app saves photos and videos you create to your library.",
        isAccessMediaLocationEnabled: false,
      },
    ],
    [
      "expo-notifications",
      { color: "#EC4A23", defaultChannel: "default", icon: "./assets/notification-icon.png" },
    ],
    ["@stripe/stripe-react-native", { enableGooglePay: true }],
    // Adopt the iOS UIScene life cycle (required by iOS 26/27, harmless earlier).
    "./plugins/withIosSceneLifecycle",
  ],

  web: { bundler: "metro", output: "single", favicon: "./assets/icon-ks.png" },

  // baseUrl lets the static web build live under a subpath (e.g. GitHub Pages
  // project site at /KSI). Set EXPO_PUBLIC_BASE_URL when exporting for Pages.
  experiments: { typedRoutes: true, baseUrl: process.env.EXPO_PUBLIC_BASE_URL || undefined },

  extra: {
    router: {},
    // EAS project link (from `eas init`). Not a secret — it ties native
    // builds to the Expo project. Overridable via EAS_PROJECT_ID.
    eas: { projectId: process.env.EAS_PROJECT_ID ?? "4be81a7f-1594-4443-b26d-3438f305358b" },
  },
});
