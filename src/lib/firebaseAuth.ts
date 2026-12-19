/**
 * App-facing sign-in actions. Each signs the user into Firebase; the resulting
 * ID token is picked up by the AuthProvider's onIdTokenChanged subscriber,
 * stored, and sent as the Bearer. No-ops cleanly when Firebase isn't configured
 * (callers should check env.firebaseEnabled first).
 */
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut as fbSignOut,
  type Auth,
} from "firebase/auth";
import { getFirebaseAuth } from "./firebase";
import { signInGoogle, signInApple } from "./providers";

function need(): Auth {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error("Firebase is not configured");
  return auth;
}

export const firebaseAuth = {
  google: () => signInGoogle(need()),
  apple: () => signInApple(need()),
  email: (email: string, password: string) =>
    signInWithEmailAndPassword(need(), email.trim(), password).then(() => {}),
  register: (email: string, password: string) =>
    createUserWithEmailAndPassword(need(), email.trim(), password).then(() => {}),
  /** Email the user a secure link to set a new password (Settings → Password). */
  resetPassword: (email: string) => sendPasswordResetEmail(need(), email.trim()).then(() => {}),
  signOut: async () => {
    const auth = getFirebaseAuth();
    if (auth) await fbSignOut(auth);
  },
};
