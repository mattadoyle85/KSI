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
  "auth/operation-not-allowed": "This way of signing in isn't switched on yet. Please try another way.",
  "auth/popup-blocked": "Your browser blocked the sign-in window. Allow pop-ups for this site, then try again.",
  "auth/unauthorized-domain": "This sign-in option isn't set up for this web address yet. Please use email instead.",
  "auth/account-exists-with-different-credential":
    "You already have an account with this email. Log in the way you did before.",
  // Only shown when the second step isn't an authenticator app; otherwise the
  // app asks for the code instead.
  "auth/multi-factor-auth-required":
    "This account uses a second sign-in step that can't be used here. Ask another KSI admin for help.",
  "auth/invalid-verification-code": "That code isn't right. Check your authenticator app and try the newest one.",
  "auth/code-expired": "That took too long. Please start again.",
  "auth/invalid-multi-factor-session": "That took too long. Please start again.",
  "auth/missing-multi-factor-session": "That took too long. Please start again.",
  "auth/multi-factor-info-not-found": "Your sign-in settings have changed. Please start again.",
};

/** Signed in, but the waiting Google sign-in couldn't be attached. */
export const GOOGLE_LINK_FAILED = {
  title: "Google wasn’t connected",
  message: "You’re signed in, but we couldn’t connect Google to your account. Keep using your password for now.",
};

/** The person closed or cancelled the sign-in themselves: say nothing. */
const CANCELLED = new Set([
  "auth/popup-closed-by-user",
  "auth/cancelled-popup-request",
  "auth/user-cancelled",
  "ERR_REQUEST_CANCELED", // Apple, native
  "SIGN_IN_CANCELLED", // Google, native
]);

export function authErrorCode(e: unknown): string {
  return typeof e === "object" && e && "code" in e ? String((e as { code: unknown }).code) : "";
}

export function isAuthCancelled(e: unknown): boolean {
  return CANCELLED.has(authErrorCode(e));
}

export function authErrorMessage(e: unknown, via: "password" | "provider" = "password"): string {
  const code = authErrorCode(e);
  // With Google / Apple there was no password to get wrong.
  if (via === "provider" && code === "auth/invalid-credential") {
    return "That didn't go through. Please try again, or use email instead.";
  }
  if (code && MESSAGES[code]) return MESSAGES[code];
  const raw =
    typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : "";
  // Strip Firebase's "Firebase: ... (auth/...)." wrapper if we fell through.
  const cleaned = raw.replace(/^Firebase:\s*/i, "").replace(/\s*\(auth\/[^)]+\)\.?$/i, "").trim();
  // Firebase's undocumented codes come through as just "Error".
  return cleaned && cleaned !== "Error" ? cleaned : "Something went wrong. Please try again.";
}
