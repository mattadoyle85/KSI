/**
 * App-facing sign-in actions. Each signs the user into Firebase; the resulting
 * ID token is picked up by the AuthProvider's onIdTokenChanged subscriber,
 * stored, and sent as the Bearer. No-ops cleanly when Firebase isn't configured
 * (callers should check env.firebaseEnabled first).
 */
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  getMultiFactorResolver,
  linkWithCredential,
  sendPasswordResetEmail,
  signOut as fbSignOut,
  TotpMultiFactorGenerator,
  type Auth,
  type MultiFactorError,
  type MultiFactorResolver,
  type OAuthCredential,
  type User,
} from "firebase/auth";
import { getFirebaseAuth } from "./firebase";
import { authErrorCode } from "./authErrors";
import { createSignInHold, pickTotpHint } from "./firebaseSecondStep";
import { signInGoogle, signInApple, googleCredentialFromError } from "./providers";

/**
 * A half-finished sign-in: a Google credential waiting for its owner to sign in
 * to their existing account, and/or a sign-in waiting for its 6-digit code.
 */
const hold = createSignInHold<OAuthCredential, { resolver: MultiFactorResolver; enrollmentId: string }>();

function need(): Auth {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error("Firebase is not configured");
  return auth;
}

/**
 * If this error is Firebase asking for an authenticator code, hold the sign-in
 * for finishWithCode(); anything else (including a kind of second step the app
 * can't do) is thrown on for the screen to explain.
 */
function holdForCode(e: unknown): "needs-code" {
  if (authErrorCode(e) !== "auth/multi-factor-auth-required") throw e;
  const resolver = getMultiFactorResolver(need(), e as MultiFactorError);
  const hint = pickTotpHint(resolver.hints);
  if (!hint) throw e;
  hold.holdStep({ resolver, enrollmentId: hint.uid });
  return "needs-code";
}

/** Attach a waiting Google sign-in, if it was for this same email. */
async function connectGoogle(user: User): Promise<"signed-in" | "link-failed"> {
  const credential = hold.google.takeFor(user.email);
  if (!credential) return "signed-in";
  try {
    await linkWithCredential(user, credential);
    return "signed-in";
  } catch {
    return "link-failed";
  }
}

/**
 * Every sign-in can come back as "needs-code": the account has an authenticator
 * app, so send them to the code screen, which calls finishWithCode().
 */
export const firebaseAuth = {
  /**
   * "existing-account" means this email already has an account here: the Google
   * credential is held (memory only) until they sign in to that account with
   * email(), or it is dropped. Send them to the login screen.
   */
  google: async (): Promise<"signed-in" | "existing-account" | "needs-code"> => {
    hold.dropAll();
    try {
      await signInGoogle(need());
      return "signed-in";
    } catch (e) {
      if (authErrorCode(e) !== "auth/account-exists-with-different-credential") return holdForCode(e);
      const email = (e as { customData?: { email?: string } }).customData?.email;
      const credential = googleCredentialFromError(e);
      if (!email || !credential) throw e;
      hold.google.hold(email, credential);
      return "existing-account";
    }
  },
  /** The email a held Google sign-in is waiting on, or null. */
  pendingGoogleEmail: () => hold.google.email(),
  apple: async (): Promise<"signed-in" | "needs-code"> => {
    hold.dropAll();
    try {
      await signInApple(need());
      return "signed-in";
    } catch (e) {
      return holdForCode(e);
    }
  },
  /**
   * Password sign-in. If a Google sign-in was waiting on this same email, also
   * connects it. A failed connection doesn't undo the sign-in: it comes back as
   * "link-failed" so the screen can say so. With "needs-code", Google stays held
   * until the code is in.
   */
  email: async (email: string, password: string): Promise<"signed-in" | "link-failed" | "needs-code"> => {
    hold.dropStep();
    let user: User;
    try {
      ({ user } = await signInWithEmailAndPassword(need(), email.trim(), password));
    } catch (e) {
      return holdForCode(e);
    }
    return connectGoogle(user);
  },
  /** Whether a sign-in is waiting for its code. */
  secondStepPending: () => hold.step() !== null,
  /** Finish a "needs-code" sign-in. A wrong code can be tried again. */
  finishWithCode: async (code: string): Promise<"signed-in" | "link-failed"> => {
    const step = hold.step();
    if (!step) throw Object.assign(new Error("No sign-in is waiting"), { code: "auth/missing-multi-factor-session" });
    const { user } = await step.resolver.resolveSignIn(
      TotpMultiFactorGenerator.assertionForSignIn(step.enrollmentId, code)
    );
    // They backed out while this was being checked: leave any newer attempt alone.
    if (hold.step() !== step) return "signed-in";
    hold.dropStep();
    return connectGoogle(user);
  },
  /** Call on leaving the login screen; going on to the code step keeps Google held. */
  leaveLogin: () => hold.leaveLogin(),
  /** Backed out of a half-finished sign-in: forget all of it. */
  dropPendingSignIn: () => hold.dropAll(),
  register: (email: string, password: string) =>
    createUserWithEmailAndPassword(need(), email.trim(), password).then(() => {}),
  /** Email the user a secure link to set a new password (Settings → Password). */
  resetPassword: (email: string) => sendPasswordResetEmail(need(), email.trim()).then(() => {}),
  signOut: async () => {
    hold.dropAll();
    const auth = getFirebaseAuth();
    if (auth) await fbSignOut(auth);
  },
};
