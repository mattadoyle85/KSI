import { useState, type ReactNode } from "react";
import { getMultiFactorResolver, type MultiFactorError, type MultiFactorResolver } from "firebase/auth";
import { LogOut } from "lucide-react";
import { AuthShell as Shell } from "@/components/AuthShell";
import { isBootstrap, useAuth } from "@/lib/auth";
import { auth } from "@/lib/firebase";
import { useSecondStep } from "@/lib/secondStep";
import { gateScreen } from "@/lib/secondStepRules";
import { CodePrompt, SetUpAuthenticator, SignInAgain } from "@/SecondStep";

/**
 * Renders the app only for a signed-in, allowlisted admin who has done the second
 * step when the server requires it; otherwise the screen that gets them there.
 */
export function Gate({ children }: { children: ReactNode }) {
  const { user, loading, allowed, signOut } = useAuth();
  const { check, enrolled, setupRequested } = useSecondStep();
  const screen = gateScreen({ loading, signedIn: !!user, allowed, check, enrolled, setupRequested });

  if (screen === "loading") {
    return (
      <div className="flex h-full items-center justify-center bg-background text-muted-foreground">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-primary" />
      </div>
    );
  }
  if (!user || screen === "login") return <Login />;
  if (screen === "not-authorized" || screen === "verify-email") {
    const needsVerification = screen === "verify-email" || (isBootstrap(user.email) && !user.emailVerified);
    return <NotAuthorized email={user.email} needsVerification={needsVerification} onSignOut={signOut} />;
  }
  if (screen === "setup") return <SetUpAuthenticator user={user} />;
  if (screen === "sign-in-again") return <SignInAgain />;
  return <>{children}</>;
}

function Login() {
  const { signInGoogle, signInEmail, registerEmail } = useAuth();
  const { notice } = useSecondStep();
  // Set once the first step (password or Google) is accepted and a code is needed.
  const [resolver, setResolver] = useState<MultiFactorResolver | null>(null);
  const [mode, setMode] = useState<"signin" | "create">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e: any) {
      const code = e?.code as string | undefined;
      if (code === "auth/multi-factor-auth-required") {
        setPassword("");
        setResolver(getMultiFactorResolver(auth, e as MultiFactorError));
      } else if (code === "auth/operation-not-allowed") {
        setError("Google sign-in isn't enabled yet. Use email/password for now.");
      } else if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
        setError("Wrong email or password. First time here? Choose “Create your login”.");
      } else if (code === "auth/email-already-in-use") {
        setError("That login already exists — switch to Sign in.");
      } else if (code === "auth/account-exists-with-different-credential") {
        setError("This email already has a password login. Sign in with your password instead.");
      } else if (code === "auth/weak-password") {
        setError("Password must be at least 6 characters.");
      } else if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request") {
        setError(e?.message ?? "Something went wrong.");
      }
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = () => {
    // Authorization is enforced by registerEmail (for new logins) and by the gate's
    // `allowed` check (after sign-in), both of which consult the Firestore allowlist.
    run(() => (mode === "create" ? registerEmail(email, password) : signInEmail(email, password)));
  };

  if (resolver) {
    return (
      <CodePrompt
        resolver={resolver}
        onStartAgain={(message) => {
          setResolver(null);
          setMode("signin");
          setError(message ?? null);
        }}
      />
    );
  }

  return (
    <Shell>
      {notice && <p className="mb-5 text-center text-sm text-foreground">{notice}</p>}

      <button
        type="button"
        disabled={busy}
        onClick={() => run(signInGoogle)}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-background py-2.5 text-sm font-medium text-foreground transition hover:bg-muted disabled:opacity-50"
      >
        <GoogleMark /> Continue with Google
      </button>

      <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
        <div className="h-px flex-1 bg-border" /> or <div className="h-px flex-1 bg-border" />
      </div>

      <div className="flex flex-col gap-3">
        <input
          type="email"
          placeholder="Email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary"
        />
        <input
          type="password"
          placeholder="Password"
          autoComplete={mode === "create" ? "new-password" : "current-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && onSubmit()}
          className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary"
        />
        <button
          type="button"
          disabled={busy}
          onClick={onSubmit}
          className="rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
        >
          {busy ? "…" : mode === "create" ? "Create your login" : "Sign in"}
        </button>
      </div>

      {error && <p className="mt-3 text-center text-xs text-red-500">{error}</p>}

      <button
        type="button"
        onClick={() => { setMode(mode === "create" ? "signin" : "create"); setError(null); }}
        className="mt-4 w-full text-center text-xs text-muted-foreground hover:text-foreground"
      >
        {mode === "create" ? "Already set up? Sign in" : "First time here? Create your login"}
      </button>

      <p className="mt-5 text-center text-[11px] leading-4 text-muted-foreground">
        Access is limited to authorized KSI administrators.
      </p>
    </Shell>
  );
}

function NotAuthorized({
  email,
  needsVerification,
  onSignOut,
}: {
  email: string | null;
  needsVerification: boolean;
  onSignOut: () => void;
}) {
  return (
    <Shell>
      <div className="text-center">
        <p className="text-sm text-foreground">
          <span className="font-medium">{email}</span>{" "}
          {needsVerification ? "hasn’t been verified yet." : "isn’t authorized for the admin console."}
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          {needsVerification
            ? "Sign out, then continue with Google using this address. Or ask the other owner to set your password from the Admins page, which also verifies your email."
            : "Ask a KSI administrator to add you from the Admins page."}
        </p>
        <button
          type="button"
          onClick={onSignOut}
          className="mt-5 inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
        >
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </div>
    </Shell>
  );
}

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.9 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.3 6.1 29.4 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.3-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16 19 13 24 13c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.3 7.1 29.4 5 24 5 16.3 5 9.7 9.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35 26.7 36 24 36c-5.3 0-9.7-3.1-11.3-7.6l-6.5 5C9.6 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4.1 5.6l6.2 5.2C41.9 35.5 44 30.2 44 24c0-1.3-.1-2.3-.4-3.5z" />
    </svg>
  );
}
