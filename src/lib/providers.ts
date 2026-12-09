/**
 * Google / Apple sign-in (web / default). Uses Firebase popup flows. The
 * native override (providers.native.ts) uses the native Google / Apple SDKs.
 */
import { GoogleAuthProvider, OAuthProvider, signInWithPopup, type Auth } from "firebase/auth";

export async function signInGoogle(auth: Auth): Promise<void> {
  await signInWithPopup(auth, new GoogleAuthProvider());
}

export async function signInApple(auth: Auth): Promise<void> {
  const provider = new OAuthProvider("apple.com");
  provider.addScope("email");
  provider.addScope("name");
  await signInWithPopup(auth, provider);
}
