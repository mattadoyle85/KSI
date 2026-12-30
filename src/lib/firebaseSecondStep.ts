/**
 * The second sign-in step: the 6-digit code from an authenticator app. It is set
 * up in the admin console only; the app just asks for it when Firebase does.
 *
 * Plain decisions and in-memory state, free of Firebase and React imports so
 * they can be tested alone (firebaseSecondStep.test.ts).
 */
import { createPendingLink } from "./firebasePendingLink";

export const CODE_LENGTH = 6;

/** Digits only, so a pasted "123 456" works. */
export function cleanCode(text: string): string {
  return text.replace(/\D/g, "").slice(0, CODE_LENGTH);
}

/** The authenticator-app entry among an account's second steps, if it has one. */
export function pickTotpHint<Hint extends { factorId: string }>(hints: readonly Hint[]): Hint | null {
  return hints.find((h) => h.factorId === "totp") ?? null;
}

/** Errors no new code can fix: the first step has to be done again. */
const START_AGAIN = new Set([
  "auth/code-expired",
  "auth/invalid-multi-factor-session",
  "auth/missing-multi-factor-session",
  "auth/multi-factor-info-not-found",
]);

export function mustStartAgain(errorCode: string): boolean {
  return START_AGAIN.has(errorCode);
}

/**
 * What a half-finished sign-in is holding: a Google credential waiting to be
 * linked, and/or a second step waiting for its code. Memory only: never write
 * either to storage, a URL or a log.
 */
export function createSignInHold<Credential, Step>() {
  const google = createPendingLink<Credential>();
  let step: Step | null = null;
  return {
    google,
    step: (): Step | null => step,
    holdStep(next: Step) {
      step = next;
    },
    dropStep() {
      step = null;
    },
    /** Going on to the code step isn't backing out, so Google stays held then. */
    leaveLogin() {
      if (!step) google.drop();
    },
    dropAll() {
      step = null;
      google.drop();
    },
  };
}
