/**
 * Destructive / data account actions (Settings → Privacy).
 *
 * - exportMyData: fetch a JSON copy of the user's data (GET /users/me/export)
 *   and hand it to the user — a file download on web, the share sheet on native.
 * - deleteMyAccount: permanently delete the account (DELETE /users/me). The
 *   caller confirms first and signs out afterwards.
 */
import { Platform, Share } from "react-native";
import { api } from "@/lib/api";

/** Download / share a JSON export of the signed-in user's data. */
export async function exportMyData(): Promise<void> {
  const data = await api.get<unknown>("/users/me/export");
  const json = JSON.stringify(data, null, 2);

  if (Platform.OS === "web") {
    if (typeof document === "undefined") return;
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ksi-data-export.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  await Share.share({ message: json, title: "KSI data export" });
}

/** Permanently delete the signed-in user's account. Irreversible. */
export async function deleteMyAccount(): Promise<void> {
  await api.del("/users/me");
}
