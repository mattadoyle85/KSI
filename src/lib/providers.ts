/**
 * Google / Apple sign-in (web / default). Uses Firebase popup flows. The
 * native override (providers.native.ts) uses the native Google / Apple SDKs.
 */
import {
  GoogleAuthProvider,
  OAuthProvider,
  signInWithPopup,
  type Auth,
  type OAuthCredential,
} from "firebase/auth";
import { env } from "./env";

/** Switched on and usable here; otherwise the button says "Coming soon". */
export const googleReady = env.firebaseEnabled && env.googleAuthEnabled;
export const appleReady = env.firebaseEnabled && env.appleAuthEnabled;
/** Whether this platform can have an Apple button at all. */
export const appleOffered = true;

export async function signInGoogle(auth: Auth): Promise<void> {
  const provider = new GoogleAuthProvider();
  // Always ask which account: the browser may belong to someone else.
  provider.setCustomParameters({ prompt: "select_account" });
  await signInWithPopup(auth, provider);
}

/** The Google credential carried by an "account exists" error, if there is one. */
export function googleCredentialFromError(e: unknown): OAuthCredential | null {
  return GoogleAuthProvider.credentialFromError(e as Parameters<typeof GoogleAuthProvider.credentialFromError>[0]);
}

export async function signInApple(auth: Auth): Promise<void> {
  const provider = new OAuthProvider("apple.com");
  provider.addScope("email");
  provider.addScope("name");
  await signInWithPopup(auth, provider);
}
