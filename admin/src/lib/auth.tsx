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
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "./firebase";

/**
 * Permanent "bootstrap" admins — the KSI founders. These two can always get in,
 * even if the /admins collection is empty or unreachable. Everyone else is granted
 * access through the /admins collection in Firestore (managed on the Admins page).
 * The same allowlist is enforced server-side in firestore.rules.
 */
export const BOOTSTRAP_ADMINS = ["shawnleege@gmail.com", "matt@buildarray.com"];

export function isBootstrap(email: string | null | undefined): boolean {
  return !!email && BOOTSTRAP_ADMINS.includes(email.toLowerCase());
}

/** Is this email allowed in — a bootstrap founder, or listed in /admins? */
export async function isEmailAdmin(email: string | null | undefined): Promise<boolean> {
  if (!email) return false;
  if (isBootstrap(email)) return true;
  try {
    const snap = await getDoc(doc(db, "admins", email.toLowerCase()));
    return snap.exists();
  } catch {
    return false;
  }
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
  const [allowed, setAllowed] = useState(false);

  useEffect(
    () =>
      onAuthStateChanged(auth, async (u) => {
        setUser(u);
        if (!u?.email) {
          setAllowed(false);
          setLoading(false);
          return;
        }
        // Bootstrap founders resolve instantly; others are checked against /admins.
        if (isBootstrap(u.email)) {
          setAllowed(true);
          setLoading(false);
          return;
        }
        setAllowed(await isEmailAdmin(u.email));
        setLoading(false);
      }),
    [],
  );

  const value: AuthValue = {
    user,
    loading,
    allowed,
    signInGoogle: async () => {
      await signInWithPopup(auth, new GoogleAuthProvider());
    },
    signInEmail: async (email, password) => {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    },
    registerEmail: async (email, password) => {
      // Guard: never create an account for an email that isn't an admin.
      if (!(await isEmailAdmin(email))) {
        throw new Error("This email is not authorized for the admin console.");
      }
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
