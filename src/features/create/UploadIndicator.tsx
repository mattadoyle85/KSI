/**
 * Background-upload pill — the small "Posting…" indicator that appears over the
 * feed after you hit Share, Instagram-style. Driven by the module-level upload
 * queue (useUploadJobs), so it keeps running and updating as you move between
 * tabs. Shows a thumbnail, a progress bar while bytes upload, a "Posted"
 * confirmation on success, and a retry on failure.
 *
 * Mounted once in the tabs layout as an absolute overlay; renders nothing when
 * the queue is empty.
 */
import { View, Text, Pressable, ActivityIndicator } from "react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { useUploadJobs, retryUpload, dismissUpload, type UploadJob } from "./uploadQueue";

function Thumb({ job }: { job: UploadJob }) {
  const tc = useThemeColors();
  return (
    <View style={{ width: 38, height: 38, borderRadius: 8, overflow: "hidden", backgroundColor: tc.foreground + "14", alignItems: "center", justifyContent: "center" }}>
      {job.previewUri && !job.isVideo ? (
        <Image source={{ uri: job.previewUri }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
      ) : (
        <AppIcon name={job.isVideo ? "clips" : "image"} size={18} color={tc.muted} />
      )}
    </View>
  );
}

function JobPill({ job }: { job: UploadJob }) {
  const tc = useThemeColors();
  const uploading = job.status === "uploading" || job.status === "posting";
  const pct = Math.max(0.04, Math.min(1, job.progress));

  const label =
    job.status === "done"
      ? job.kind === "reel"
        ? "Reel posted"
        : "Posted"
      : job.status === "error"
        ? job.error ?? "Couldn't post"
        : job.status === "posting"
          ? "Finishing up…"
          : job.kind === "reel"
            ? "Posting reel…"
            : "Posting…";

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        backgroundColor: tc.card,
        borderWidth: 1,
        borderColor: tc.foreground + "1f",
        borderRadius: 14,
        paddingHorizontal: 10,
        paddingVertical: 8,
        shadowColor: "#000",
        shadowOpacity: 0.18,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
        elevation: 6,
      }}
    >
      <Thumb job={job} />

      <View style={{ flex: 1, gap: 5 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          {job.status === "done" ? (
            <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: colors.brand.bright, alignItems: "center", justifyContent: "center" }}>
              <AppIcon name="check" size={11} color={colors.brand.deep} />
            </View>
          ) : job.status === "error" ? (
            <AppIcon name="close" size={14} color={tc.danger} />
          ) : null}
          <Text
            numberOfLines={1}
            style={{ flex: 1, color: job.status === "error" ? tc.danger : tc.foreground, fontWeight: "700", fontSize: 13 }}
          >
            {label}
          </Text>
          {uploading ? <ActivityIndicator size="small" color={colors.brand.bright} /> : null}
        </View>

        {uploading ? (
          <View style={{ height: 4, borderRadius: 2, backgroundColor: tc.foreground + "1a", overflow: "hidden" }}>
            <View style={{ height: "100%", width: `${pct * 100}%`, backgroundColor: colors.brand.bright, borderRadius: 2 }} />
          </View>
        ) : null}
      </View>

      {job.status === "error" ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Pressable
            onPress={() => retryUpload(job.id)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Retry upload"
            style={{ backgroundColor: colors.brand.bright, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}
          >
            <Text style={{ color: colors.brand.deep, fontWeight: "800", fontSize: 12 }}>Retry</Text>
          </Pressable>
          <Pressable onPress={() => dismissUpload(job.id)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Dismiss" style={{ padding: 4 }}>
            <AppIcon name="close" size={16} color={tc.muted} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

export function UploadIndicator() {
  const insets = useSafeAreaInsets();
  const jobs = useUploadJobs();
  if (!jobs.length) return null;

  return (
    <View
      pointerEvents="box-none"
      style={{ position: "absolute", top: insets.top + 8, left: 0, right: 0, alignItems: "center", zIndex: 50 }}
    >
      <View style={{ width: "100%", maxWidth: 470, paddingHorizontal: 12, gap: 8 }}>
        {jobs.map((j) => (
          <JobPill key={j.id} job={j} />
        ))}
      </View>
    </View>
  );
}
