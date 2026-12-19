/**
 * Cross-platform alert. react-native-web's `Alert.alert` is a no-op (it renders
 * nothing), so any popup shown with it is invisible on the web build. This routes
 * web to the DOM dialog and native to the real `Alert`, so user-facing messages
 * actually appear everywhere.
 *
 * For form validation / submit errors prefer inline message text (see the auth
 * screens); use this for one-off informational popups.
 */
import { Alert, Platform } from "react-native";

export function notify(title: string, message?: string): void {
  if (Platform.OS === "web") {
    const text = message ? `${title}\n\n${message}` : title;
    if (typeof window !== "undefined" && typeof window.alert === "function") {
      window.alert(text);
    }
    return;
  }
  Alert.alert(title, message);
}
