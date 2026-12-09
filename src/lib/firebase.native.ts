/**
 * Firebase app + auth (native). Persists the session with AsyncStorage so the
 * user stays signed in across launches. Mirrors firebase.ts (web).
 */
import { initializeApp, getApps } from "firebase/app";
import { getAuth, initializeAuth, type Auth } from "firebase/auth";
import * as fbAuth from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { env } from "./env";

// getReactNativePersistence ships in Firebase's React-Native build (index.rn),
// which Metro resolves on native — but the default (web) TypeScript types don't
// declare it, so reach it off the namespace to satisfy the typechecker.
const getReactNativePersistence = (fbAuth as any).getReactNativePersistence as (
  storage: unknown
) => any;

let auth: Auth | null = null;

export function getFirebaseAuth(): Auth | null {
  if (!env.firebaseEnabled) return null;
  if (!auth) {
    const app = getApps()[0] ?? initializeApp(env.firebase);
    try {
      auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
    } catch {
      // Already initialized (fast refresh) — fall back to the existing instance.
      auth = getAuth(app);
    }
  }
  return auth;
}
