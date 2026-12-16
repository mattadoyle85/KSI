// Adopt the iOS UIScene life cycle.
//
// iOS 26/27 asserts at launch — "_UIApplicationEvaluateRuntimeIssueForNoScene-
// LifecycleAdoption", EXC_BREAKPOINT/SIGTRAP — unless the app adopts the scene-
// based life cycle. Expo SDK 57 ships `EXExpoAppSceneDelegate` (a
// UIWindowSceneDelegate) for exactly this, but the prebuild template doesn't
// wire it up. This plugin does:
//   1. Declares a UIApplicationSceneManifest pointing at EXExpoAppSceneDelegate.
//   2. Makes AppDelegate conform to ExpoReactNativeFactoryProvider and stops it
//      creating the window / starting React Native itself — under the scene life
//      cycle the scene delegate owns window creation and the RN start.
//
// Works on every scene-capable iOS (13+), so it is correct for current devices
// as well as the iOS 26/27 simulators; it is not iOS-27-only behaviour.
const { withAppDelegate, withInfoPlist } = require("@expo/config-plugins");

const SCENE_MANIFEST = {
  UIApplicationSupportsMultipleScenes: false,
  UISceneConfigurations: {
    UIWindowSceneSessionRoleApplication: [
      {
        UISceneConfigurationName: "Default Configuration",
        UISceneDelegateClassName: "EXExpoAppSceneDelegate",
      },
    ],
  },
};

function withSceneInfoPlist(config) {
  return withInfoPlist(config, (cfg) => {
    cfg.modResults.UIApplicationSceneManifest = SCENE_MANIFEST;
    return cfg;
  });
}

function withSceneAppDelegate(config) {
  return withAppDelegate(config, (cfg) => {
    let contents = cfg.modResults.contents;

    // 1. Conform to ExpoReactNativeFactoryProvider (idempotent).
    if (!contents.includes("ExpoReactNativeFactoryProvider")) {
      const conformed = contents.replace(
        /class AppDelegate:\s*ExpoAppDelegate\b/,
        "class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider"
      );
      if (conformed === contents) {
        throw new Error(
          "[withIosSceneLifecycle] Could not find `class AppDelegate: ExpoAppDelegate` to add " +
            "ExpoReactNativeFactoryProvider conformance. The AppDelegate template may have changed."
        );
      }
      contents = conformed;
    }

    // 2. Remove the window creation + startReactNative block from
    //    didFinishLaunchingWithOptions; the scene delegate now does this.
    const stripped = contents.replace(
      /\n[ \t]*#if os\(iOS\) \|\| os\(tvOS\)[\s\S]*?factory\.startReactNative\([\s\S]*?launchOptions: launchOptions\)\s*\n[ \t]*#endif\n/,
      "\n"
    );
    if (stripped === contents) {
      throw new Error(
        "[withIosSceneLifecycle] Could not find the AppDelegate window/startReactNative block to " +
          "remove. The AppDelegate template may have changed."
      );
    }
    cfg.modResults.contents = stripped;

    return cfg;
  });
}

module.exports = function withIosSceneLifecycle(config) {
  config = withSceneInfoPlist(config);
  config = withSceneAppDelegate(config);
  return config;
};
