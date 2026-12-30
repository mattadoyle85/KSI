/**
 * App-facing sign-in actions. Each signs the user into Firebase; the resulting
 * ID token is picked up by the AuthProvider's onIdTokenChanged subscriber,
 * stored, and sent as the Bearer. No-ops cleanly when Firebase isn't configured
 * (callers should check env.firebaseEnabled first).
 */
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  linkWithCredential,
  sendPasswordResetEmail,
  signOut as fbSignOut,
  type Auth,
  type OAuthCredential,
} from "firebase/auth";
import { getFirebaseAuth } from "./firebase";
import { authErrorCode } from "./authErrors";
import { createPendingLink } from "./firebasePendingLink";
import { signInGoogle, signInApple, googleCredentialFromError } from "./providers";

/** Google credential waiting for its owner to sign in to their existing account. */
const pendingGoogle = createPendingLink<OAuthCredential>();

function need(): Auth {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error("Firebase is not configured");
  return auth;
}

export const firebaseAuth = {
  /**
   * "existing-account" means this email already has an account here: the Google
   * credential is held (memory only) until they sign in to that account with
   * email(), or dropPendingGoogle() is called. Send them to the login screen.
   */
  google: async (): Promise<"signed-in" | "existing-account"> => {
    pendingGoogle.drop();
    try {
      await signInGoogle(need());
      return "signed-in";
    } catch (e) {
      if (authErrorCode(e) !== "auth/account-exists-with-different-credential") throw e;
      const email = (e as { customData?: { email?: string } }).customData?.email;
      const credential = googleCredentialFromError(e);
      if (!email || !credential) throw e;
      pendingGoogle.hold(email, credential);
      return "existing-account";
    }
  },
  /** The email a held Google sign-in is waiting on, or null. */
  pendingGoogleEmail: () => pendingGoogle.email(),
  dropPendingGoogle: () => pendingGoogle.drop(),
  apple: () => signInApple(need()),
  /**
   * Password sign-in. If a Google sign-in was waiting on this same email, also
   * connects it. A failed connection doesn't undo the sign-in: it comes back as
   * googleLinkFailed so the screen can say so.
   */
  email: async (email: string, password: string): Promise<{ googleLinkFailed: boolean }> => {
    const { user } = await signInWithEmailAndPassword(need(), email.trim(), password);
    const credential = pendingGoogle.takeFor(user.email);
    if (!credential) return { googleLinkFailed: false };
    try {
      await linkWithCredential(user, credential);
      return { googleLinkFailed: false };
    } catch {
      return { googleLinkFailed: true };
    }
  },
  register: (email: string, password: string) =>
    createUserWithEmailAndPassword(need(), email.trim(), password).then(() => {}),
  /** Email the user a secure link to set a new password (Settings → Password). */
  resetPassword: (email: string) => sendPasswordResetEmail(need(), email.trim()).then(() => {}),
  signOut: async () => {
    pendingGoogle.drop();
    const auth = getFirebaseAuth();
    if (auth) await fbSignOut(auth);
  },
};
