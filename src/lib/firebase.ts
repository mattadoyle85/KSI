/**
 * Firebase app + auth (web / default). The native override
 * (firebase.native.ts) adds React-Native persistence. Returns null until the
 * Firebase config is set (env.firebaseEnabled), so the demo/guest flow still
 * works with no config.
 */
import { initializeApp, getApps } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { env } from "./env";

let auth: Auth | null = null;

export function getFirebaseAuth(): Auth | null {
  if (!env.firebaseEnabled) return null;
  if (!auth) auth = getAuth(getApps()[0] ?? initializeApp(env.firebase));
  return auth;
}
