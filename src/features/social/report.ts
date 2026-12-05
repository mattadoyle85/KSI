/**
 * Report content for moderation. POST /reports with the target type + id.
 */
import { Alert } from "react-native";
import { api } from "@/lib/api";
import { env } from "@/lib/env";

export type ReportTarget = "post" | "clip" | "comment" | "user" | "campaign";

export async function reportContent(targetType: ReportTarget, targetId: string, reason?: string) {
  if (env.hasBackend) {
    await api.post("/reports", { targetType, targetId, reason });
  }
}

/** Confirm + submit a report, with a toast-style alert either way. */
export function confirmReport(targetType: ReportTarget, targetId: string, label = "this") {
  Alert.alert(`Report ${label}?`, "Our team reviews every report to keep KSI safe.", [
    { text: "Cancel", style: "cancel" },
    {
      text: "Report",
      style: "destructive",
      onPress: async () => {
        try {
          await reportContent(targetType, targetId);
          Alert.alert("Thanks for letting us know", "We'll review this shortly.");
        } catch {
          Alert.alert("Couldn't send report", "Please try again.");
        }
      },
    },
  ]);
}
