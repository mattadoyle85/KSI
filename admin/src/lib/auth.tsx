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
 * Permanent "bootstrap" admins — the KSI founders. These two can get in even if
 * the /admins collection is empty or unreachable. Everyone else is granted access
 * through the /admins collection in Firestore (managed on the Admins page). All
 * of them, founders included, must have a verified email. The same allowlist and
 * verified-email requirement are enforced server-side in firestore.rules.
 */
export const BOOTSTRAP_ADMINS = ["shawnleege@gmail.com", "matt@buildarray.com"];

export function isBootstrap(email: string | null | undefined): boolean {
  return !!email && BOOTSTRAP_ADMINS.includes(email.toLowerCase());
}

/** Is there an /admins doc for this email? (Readable only for your own address.) */
async function adminDocExists(email: string): Promise<boolean> {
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

  useEffect(() => {
    // Guard against out-of-order auth events: only the newest event's async
    // authorization result is allowed to update state.
    let gen = 0;
    const unsub = onAuthStateChanged(auth, async (u) => {
      const mine = ++gen;
      setUser(u);
      // Hold the loading screen until the allowlist answers, so a new sign-in
      // doesn't flash "not authorized" first.
      if (u) setLoading(true);
      if (!u?.email) {
        if (mine === gen) {
          setAllowed(false);
          setLoading(false);
        }
        return;
      }
      // Everyone needs a verified email. Founders then resolve instantly; delegated
      // admins must be in /admins (mirrors firestore.rules).
      const ok = u.emailVerified && (isBootstrap(u.email) || (await adminDocExists(u.email)));
      if (mine === gen) {
        setAllowed(ok);
        setLoading(false);
      }
    });
    return () => unsub();
  }, []);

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
      // No allowlist pre-check here: before sign-in the rules let a user read only
      // their OWN admin doc, which an invited admin can't do yet. Authorization is
      // enforced after sign-in by the gate's `allowed` check and by firestore.rules,
      // so a created account that isn't an admin simply lands on "Not authorized".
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
