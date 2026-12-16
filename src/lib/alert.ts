/**
 * Alert that also works in a browser. React Native's own Alert does nothing on
 * the web, so a "Block?" or "Report?" confirmation there never appeared and the
 * action never ran. Same call signature as Alert.alert.
 */
import { Alert as NativeAlert, Platform, type AlertButton } from "react-native";

function webAlert(title: string, message?: string, buttons: AlertButton[] = []) {
  const text = message ? `${title}\n\n${message}` : title;
  const action = buttons.find((b) => b.style !== "cancel");
  if (buttons.length < 2) {
    window.alert(text);
    action?.onPress?.();
  } else if (window.confirm(text)) {
    action?.onPress?.();
  } else {
    buttons.find((b) => b.style === "cancel")?.onPress?.();
  }
}

export const Alert: { alert: (title: string, message?: string, buttons?: AlertButton[]) => void } =
  Platform.OS === "web" ? { alert: webAlert } : NativeAlert;
