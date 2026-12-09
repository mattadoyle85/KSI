/**
 * Google / Apple sign-in (native). Uses the native Google Sign-In and Apple
 * Authentication SDKs to get a credential, then signs into Firebase with it.
 * Kept out of the web bundle by the providers.ts / .native.ts split.
 */
import { GoogleAuthProvider, OAuthProvider, signInWithCredential, type Auth } from "firebase/auth";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import * as AppleAuthentication from "expo-apple-authentication";
import { env } from "./env";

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
  // v13+ returns { data: { idToken } }; older returns { idToken }.
  const idToken: string | undefined = res?.data?.idToken ?? res?.idToken;
  if (!idToken) throw new Error("Google sign-in returned no ID token");
  await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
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
