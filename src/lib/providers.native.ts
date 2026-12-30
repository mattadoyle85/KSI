/**
 * Google / Apple sign-in (native). Uses the native Google Sign-In and Apple
 * Authentication SDKs to get a credential, then signs into Firebase with it.
 * Kept out of the web bundle by the providers.ts / .native.ts split.
 */
import { Platform } from "react-native";
import {
  GoogleAuthProvider,
  OAuthProvider,
  signInWithCredential,
  type Auth,
  type OAuthCredential,
} from "firebase/auth";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import * as AppleAuthentication from "expo-apple-authentication";
import { env } from "./env";

/**
 * Switched on and usable here; otherwise the button says "Coming soon". Google
 * needs its client IDs too: the web one for the ID token, plus iOS's own.
 */
export const googleReady =
  env.firebaseEnabled &&
  env.googleAuthEnabled &&
  !!env.googleWebClientId &&
  (Platform.OS !== "ios" || !!env.googleIosClientId);
/** Apple's native library is iOS only. */
export const appleOffered = Platform.OS === "ios";
export const appleReady = appleOffered && env.firebaseEnabled && env.appleAuthEnabled;

let configured = false;
function configureGoogle() {
  if (configured) return;
  GoogleSignin.configure({
    webClientId: env.googleWebClientId,
    iosClientId: env.googleIosClientId || undefined,
  });
  configured = true;
}

export async function signInGoogle(auth: Auth): Promise<void> {
  configureGoogle();
  await GoogleSignin.hasPlayServices();
  const res: any = await GoogleSignin.signIn();
  // v13+ reports a cancel as a result, not an error.
  if (res?.type === "cancelled") {
    throw Object.assign(new Error("Google sign-in cancelled"), { code: "SIGN_IN_CANCELLED" });
  }
  // v13+ returns { data: { idToken } }; older returns { idToken }.
  const idToken: string | undefined = res?.data?.idToken ?? res?.idToken;
  if (!idToken) throw new Error("Google sign-in returned no ID token");
  await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
}

/** The Google credential carried by an "account exists" error, if there is one. */
export function googleCredentialFromError(e: unknown): OAuthCredential | null {
  return GoogleAuthProvider.credentialFromError(e as Parameters<typeof GoogleAuthProvider.credentialFromError>[0]);
}

export async function signInApple(auth: Auth): Promise<void> {
  const cred = await AppleAuthentication.signInAsync({
    requestedScopes: [
      AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
      AppleAuthentication.AppleAuthenticationScope.EMAIL,
    ],
  });
  if (!cred.identityToken) throw new Error("Apple sign-in returned no identity token");
  const provider = new OAuthProvider("apple.com");
  await signInWithCredential(auth, provider.credential({ idToken: cred.identityToken }));
}
