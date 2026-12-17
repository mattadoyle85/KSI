/**
 * Turn a Firebase Auth error (or anything thrown by the sign-in flow) into a
 * short, human message for an Alert. Firebase's raw messages read like
 * "Firebase: Error (auth/email-already-in-use)." — not something to show a user.
 */
const MESSAGES: Record<string, string> = {
  "auth/email-already-in-use": "That email already has an account. Try signing in instead.",
  "auth/invalid-email": "That email address doesn't look right.",
  "auth/weak-password": "Pick a stronger password (at least 6 characters).",
  "auth/missing-password": "Enter a password.",
  "auth/wrong-password": "Wrong email or password.",
  "auth/invalid-credential": "Wrong email or password.",
  "auth/user-not-found": "No account for that email yet. Create one below.",
  "auth/user-disabled": "This account has been disabled.",
  "auth/too-many-requests": "Too many attempts. Wait a moment and try again.",
  "auth/network-request-failed": "Can't reach the network. Check your connection and try again.",
  "auth/operation-not-allowed": "Email sign-in isn't enabled for this app yet.",
};

export function authErrorMessage(e: unknown): string {
  const code = typeof e === "object" && e && "code" in e ? String((e as { code: unknown }).code) : "";
  if (code && MESSAGES[code]) return MESSAGES[code];
  const raw =
    typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : "";
  // Strip Firebase's "Firebase: ... (auth/...)." wrapper if we fell through.
  const cleaned = raw.replace(/^Firebase:\s*/i, "").replace(/\s*\(auth\/[^)]+\)\.?$/i, "").trim();
  return cleaned || "Something went wrong. Please try again.";
}
