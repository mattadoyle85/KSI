/**
 * Simple auth state. The original app supports email/password, Google and
 * Apple sign-in. This provider holds the session token (in MMKV) and exposes
 * sign-in / sign-out. Wire the actual calls to your backend's auth endpoints.
 */
import React, { createContext, useContext, useEffect, useState } from "react";
import { tokenStore } from "./storage";
import { api, endpoints } from "./api";

type User = { id: string; name?: string; email?: string } | null;

type AuthContextValue = {
  user: User;
  loading: boolean;
  signIn: (token: string) => Promise<void>;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      if (tokenStore.get()) {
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

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
