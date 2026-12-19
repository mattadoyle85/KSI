/**
 * The app's version/build string, read from the Expo config (app.config.ts →
 * `version`, currently "2.0.0"). Shown in Settings and the About footer.
 */
import Constants from "expo-constants";

export const appVersion: string = Constants.expoConfig?.version ?? "2.0.0";
