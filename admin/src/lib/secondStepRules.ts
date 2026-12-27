// Pure rules for the admin console's second sign-in step (authenticator app).
// No Firebase, React or network imports, so `npm test` can run them directly.

/** What the server told us about the second step for the current session. */
export type SecondStepCheck =
  | { state: "checking" }
  /** The check failed (network, 5xx…), so we know nothing about the second step. */
  | { state: "unknown" }
  | { state: "email-unverified" }
  | { state: "known"; required: boolean; active: boolean; canReset: boolean };

export type GateScreen =
  | "loading"
  | "login"
  | "not-authorized"
  | "verify-email"
  | "setup"
  | "sign-in-again"
  | "console";

/** Decide which screen the gate shows. */
export function gateScreen(s: {
  loading: boolean;
  signedIn: boolean;
  allowed: boolean;
  check: SecondStepCheck;
  /** The account already has an authenticator. */
  enrolled: boolean;
  /** They chose "Set up your authenticator" on the Admins page. */
  setupRequested: boolean;
}): GateScreen {
  if (s.loading) return "loading";
  if (!s.signedIn) return "login";
  if (!s.allowed) return "not-authorized";
  if (s.check.state === "checking") return "loading";
  if (s.check.state === "email-unverified") return "verify-email";
  if (s.setupRequested && !s.enrolled) return "setup";
  // A failed check must not lock an admin out, and isn't treated as a pass either:
  // the server is the real gate and refuses /admin/* calls until the step is done.
  if (s.check.state === "unknown") return "console";
  if (s.check.required && !s.check.active) return s.enrolled ? "sign-in-again" : "setup";
  return "console";
}

/** Read a successful GET /admin/second-step body. */
export function checkFromBody(body: unknown): SecondStepCheck {
  const b = body as { required?: unknown; active?: unknown; canReset?: unknown } | null | undefined;
  if (typeof b?.required !== "boolean" || typeof b.active !== "boolean") return { state: "unknown" };
  return { state: "known", required: b.required, active: b.active, canReset: b.canReset === true };
}

/** Read a failed GET /admin/second-step. */
export function checkFromFailure(status: number | undefined, code: string | undefined): SecondStepCheck {
  // A server from before this feature has no such route, so nothing is required.
  if (status === 404) return { state: "known", required: false, active: false, canReset: false };
  return checkFromRefusal(code) ?? { state: "unknown" };
}

/** What a refusal code from any /admin/* route tells us, if anything. */
export function checkFromRefusal(code: string | undefined): SecondStepCheck | null {
  if (code === "second_factor_required") {
    return { state: "known", required: true, active: false, canReset: false };
  }
  if (code === "email_unverified") return { state: "email-unverified" };
  return null;
}

/** Keep only digits, at most six. */
export function cleanCode(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, 6);
}

/**
 * A friendly message for a Firebase error, plus what the screen should do:
 * stay = try again here; restart = begin this step again; sign-in = sign in afresh.
 */
export type StepProblem = { text: string; next: "stay" | "restart" | "sign-in" };

const WRONG_CODE = "That code didn’t work. Wait for a new one in your authenticator app, then try again.";

function commonProblem(code: string | undefined): StepProblem {
  switch (code) {
    case "auth/invalid-verification-code":
    case "auth/missing-verification-code":
    case "auth/missing-code":
      return { text: WRONG_CODE, next: "stay" };
    case "auth/too-many-requests":
      return { text: "Too many attempts. Wait a few minutes, then try again.", next: "stay" };
    case "auth/network-request-failed":
      return { text: "Can’t connect. Check your internet connection and try again.", next: "stay" };
    default:
      return { text: "Something went wrong. Try again.", next: "stay" };
  }
}

/** Problems while entering a code to sign in. */
export function codeProblem(code: string | undefined): StepProblem {
  switch (code) {
    case "auth/code-expired":
    case "auth/totp-challenge-timeout":
    case "auth/invalid-multi-factor-session":
    case "auth/missing-multi-factor-session":
    case "auth/multi-factor-info-not-found":
    case "auth/user-token-expired":
      return { text: "That took too long. Start again by signing in.", next: "restart" };
    default:
      return commonProblem(code);
  }
}

/** Problems while setting up an authenticator. */
export function setupProblem(code: string | undefined): StepProblem {
  switch (code) {
    case "auth/requires-recent-login":
    case "auth/user-token-expired":
      return { text: "For your security, sign in again to carry on setting up your authenticator.", next: "sign-in" };
    case "auth/second-factor-already-in-use":
    case "auth/maximum-second-factor-count-exceeded":
      return { text: "Your authenticator is already set up. Sign in again with a code from it.", next: "sign-in" };
    case "auth/code-expired":
    case "auth/totp-challenge-timeout":
    case "auth/invalid-multi-factor-session":
    case "auth/missing-multi-factor-session":
    case "auth/invalid-verification-id":
      return {
        text: "That took too long. Start again, and scan the new QR code (delete the old entry in your app).",
        next: "restart",
      };
    case "auth/unverified-email":
      return {
        text: "Your email hasn’t been verified yet. Sign out, then continue with Google using this address. Or ask another KSI administrator to set your password from the Admins page, which also verifies your email.",
        next: "stay",
      };
    case "auth/operation-not-allowed":
      return {
        text: "Authenticator codes aren’t switched on yet. Ask the Firebase project owner to switch them on, then try again.",
        next: "stay",
      };
    default:
      return commonProblem(code);
  }
}
