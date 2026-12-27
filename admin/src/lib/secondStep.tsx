import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { multiFactor, type User } from "firebase/auth";
import { api, ApiError, onRefusal, SECOND_STEP_PATH } from "./api";
import { useAuth } from "./auth";
import { checkFromBody, checkFromFailure, checkFromRefusal, type SecondStepCheck } from "./secondStepRules";

/** Stop holding the loading screen after this long; a late answer still applies. */
const CHECK_PATIENCE_MS = 20_000;

/** Ask the server about this session. Never throws. */
async function fetchCheck(user: User): Promise<SecondStepCheck> {
  const ask = async () => {
    try {
      return checkFromBody(await api.get<unknown>(SECOND_STEP_PATH));
    } catch (e) {
      // Only a 404 (a server from before this feature) means "not required". Any other
      // failure comes back as "unknown": the admin isn't locked out, and the step isn't
      // treated as done either. The server is the real gate and refuses /admin/* itself.
      return e instanceof ApiError ? checkFromFailure(e.status, e.code) : checkFromFailure(undefined, undefined);
    }
  };
  const first = await ask();
  if (first.state !== "email-unverified") return first;
  // The email may have been verified since this token was issued, so try a fresh one.
  try {
    await user.getIdToken(true);
  } catch {
    return first;
  }
  return ask();
}

type SecondStepValue = {
  check: SecondStepCheck;
  /** This account has an authenticator set up. */
  enrolled: boolean;
  setupRequested: boolean;
  requestSetup: () => void;
  cancelSetup: () => void;
  /** Call once the authenticator is enrolled: opens the console, or asks for a fresh sign-in. */
  finishSetup: () => Promise<void>;
  /** Sign out and say why on the login screen. Requested set-up carries on after sign-in. */
  signOutWithNotice: (notice: string) => Promise<void>;
  notice: string | null;
};

const Ctx = createContext<SecondStepValue | undefined>(undefined);

type Snapshot = { user: User; check: SecondStepCheck; enrolled: boolean };

function snapshot(user: User, check: SecondStepCheck): Snapshot {
  return { user, check, enrolled: multiFactor(user).enrolledFactors.length > 0 };
}

export function SecondStepProvider({ children }: { children: ReactNode }) {
  const { user, allowed, signOut } = useAuth();
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [setupFor, setSetupFor] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setSnap(null);
    if (!user) return;
    setNotice(null);
    if (!allowed) return;
    let live = true;
    const patience = setTimeout(() => setSnap(snapshot(user, { state: "unknown" })), CHECK_PATIENCE_MS);
    void fetchCheck(user).then((check) => {
      clearTimeout(patience);
      if (live) setSnap(snapshot(user, check));
    });
    // Any later admin call can be refused too, e.g. once the requirement is switched on.
    const stopListening = onRefusal((code) => {
      const check = checkFromRefusal(code);
      if (check) setSnap(snapshot(user, check));
    });
    return () => {
      live = false;
      clearTimeout(patience);
      stopListening();
    };
  }, [user, allowed]);

  // An answer about a previous sign-in never counts for the current one.
  const current = snap && snap.user === user ? snap : null;

  const signOutWithNotice = async (text: string) => {
    setNotice(text);
    await signOut();
  };

  const value: SecondStepValue = {
    check: current?.check ?? { state: "checking" },
    enrolled: current?.enrolled ?? false,
    setupRequested: !!user?.email && setupFor === user.email,
    requestSetup: () => setSetupFor(user?.email ?? null),
    cancelSetup: () => setSetupFor(null),
    finishSetup: async () => {
      if (!user) return;
      let check: SecondStepCheck = { state: "unknown" };
      try {
        await user.getIdToken(true);
        const giveUp = new Promise<SecondStepCheck>((resolve) =>
          setTimeout(() => resolve({ state: "unknown" }), CHECK_PATIENCE_MS),
        );
        check = await Promise.race([fetchCheck(user), giveUp]);
      } catch {
        /* The authenticator is on; a fresh sign-in settles the rest. */
      }
      // Sign out before clearing the request, or the console would flash up in between.
      if (check.state === "known" && check.active) setSnap(snapshot(user, check));
      else await signOutWithNotice("All set. Sign in again with your new code.");
      setSetupFor(null);
    },
    signOutWithNotice,
    notice,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSecondStep(): SecondStepValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useSecondStep must be used within <SecondStepProvider>");
  return ctx;
}
