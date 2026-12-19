/**
 * Simple auth state. The original app supports email/password, Google and
 * Apple sign-in. This provider holds the session token (in MMKV) and exposes
 * sign-in / sign-out. Wire the actual calls to your backend's auth endpoints.
 */
import React, { createContext, useContext, useEffect, useState } from "react";
import { onIdTokenChanged } from "firebase/auth";
import { tokenStore } from "./storage";
import { api, endpoints } from "./api";
import { env } from "./env";
import { getFirebaseAuth } from "./firebase";
import { firebaseAuth } from "./firebaseAuth";

type User = {
  id: string;
  name?: string;
  email?: string;
  handle?: string;
  avatarUrl?: string;
  bio?: string;
  role?: string;
  verified?: boolean;
  /** Topics the user follows (Settings → Your topics). */
  interests?: string[];
  /** Notification toggles (Settings → Notifications). Absent keys default on. */
  notifPrefs?: Record<string, boolean>;
} | null;

type AuthContextValue = {
  user: User;
  loading: boolean;
  signIn: (token: string) => Promise<void>;
  signOut: () => void;
  /** Enter without an account (guest / demo build). */
  continueAsGuest: () => void;
  /** Optimistically merge fields into the current user (e.g. after editing the profile). */
  patchUser: (patch: Partial<NonNullable<User>>) => void;
  /** Re-fetch the signed-in user from the backend (no-op without one). */
  refreshUser: () => Promise<void>;
};

const GUEST_USER = { id: "guest", name: "Guest", email: undefined };

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Firebase mode: let Firebase own the session. On every ID-token change
    // (sign-in, refresh, sign-out) we sync the stored Bearer and the user.
    if (env.firebaseEnabled) {
      const auth = getFirebaseAuth();
      if (auth) {
        return onIdTokenChanged(auth, async (fbUser) => {
          if (fbUser) {
            tokenStore.set(await fbUser.getIdToken());
            try {
              setUser(await api.get<User>(endpoints.auth.me));
            } catch {
              // Backend not reachable yet — fall back to the Firebase profile.
              setUser({
                id: fbUser.uid,
                name: fbUser.displayName ?? undefined,
                email: fbUser.email ?? undefined,
              });
            }
          } else {
            tokenStore.clear();
            setUser(null);
          }
          setLoading(false);
        });
      }
    }

    (async () => {
      // No Firebase: with a real backend, restore the session from the stored
      // token. Without one, land on the welcome screen (guest entry from there).
      if (env.hasBackend && !tokenStore.get() && env.demo) {
        // Demo build: auto sign-in with a dev token so the app shows real
        // backend data without a login step. (Dev auth mode trusts
        // "dev:<uid>:<name>:<email>".) No effect against a production backend.
        tokenStore.set("dev:u_demo:Demo User:demo@ksi.test");
      }
      if (env.hasBackend && tokenStore.get()) {
        try {
          setUser(await api.get<User>(endpoints.auth.me));
        } catch {
          tokenStore.clear();
        }
      }
      setLoading(false);
    })();
  }, []);

  const signIn = async (token: string) => {
    tokenStore.set(token);
    setUser(await api.get<User>(endpoints.auth.me));
  };

  const signOut = () => {
    // Firebase sign-out triggers onIdTokenChanged, which clears token + user.
    if (env.firebaseEnabled) void firebaseAuth.signOut();
    tokenStore.clear();
    setUser(null);
  };

  const continueAsGuest = () => setUser(GUEST_USER);

  const patchUser = (patch: Partial<NonNullable<User>>) =>
    setUser((u) => (u ? { ...u, ...patch } : u));

  const refreshUser = async () => {
    if (!env.hasBackend) return;
    try {
      setUser(await api.get<User>(endpoints.auth.me));
    } catch {
      // keep the current user if the refresh fails
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, signIn, signOut, continueAsGuest, patchUser, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
