/**
 * Simple auth state. The original app supports email/password, Google and
 * Apple sign-in. This provider holds the session token (in MMKV) and exposes
 * sign-in / sign-out. Wire the actual calls to your backend's auth endpoints.
 */
import React, { createContext, useContext, useEffect, useState } from "react";
import { tokenStore } from "./storage";
import { api, endpoints } from "./api";
import { env } from "./env";

type User = { id: string; name?: string; email?: string } | null;

type AuthContextValue = {
  user: User;
  loading: boolean;
  signIn: (token: string) => Promise<void>;
  signOut: () => void;
  /** Enter without an account (guest / demo build). */
  continueAsGuest: () => void;
};

const GUEST_USER = { id: "guest", name: "Guest", email: undefined };

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      // With a real backend, restore the session from the stored token.
      // Without one, land on the welcome screen (guest entry from there).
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
    tokenStore.clear();
    setUser(null);
  };

  const continueAsGuest = () => setUser(GUEST_USER);

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signOut, continueAsGuest }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
