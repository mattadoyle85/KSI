import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as fbSignOut,
  onAuthStateChanged,
  type User,
} from "firebase/auth";
import { auth } from "./firebase";

/**
 * Only these emails may use the admin console. This is a client-side gate for an
 * internal tool — once the backend verifies Firebase ID tokens it should enforce
 * the same allowlist (or an "admin" custom claim) server-side too.
 */
export const ADMIN_ALLOWLIST = ["shawnleege@gmail.com", "matt@buildarray.com"];

export function isAllowed(email: string | null | undefined): boolean {
  return !!email && ADMIN_ALLOWLIST.includes(email.toLowerCase());
}

type AuthValue = {
  user: User | null;
  loading: boolean;
  allowed: boolean;
  signInGoogle: () => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  registerEmail: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<AuthValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => onAuthStateChanged(auth, (u) => {
    setUser(u);
    setLoading(false);
  }), []);

  const value: AuthValue = {
    user,
    loading,
    allowed: isAllowed(user?.email),
    signInGoogle: async () => {
      await signInWithPopup(auth, new GoogleAuthProvider());
    },
    signInEmail: async (email, password) => {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    },
    registerEmail: async (email, password) => {
      // Guard: never create an account for a non-allowlisted email.
      if (!isAllowed(email)) throw new Error("This email is not authorized for the admin console.");
      await createUserWithEmailAndPassword(auth, email.trim(), password);
    },
    signOut: async () => {
      await fbSignOut(auth);
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
