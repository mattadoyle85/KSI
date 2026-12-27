// The second sign-in step: entering a code, setting up an authenticator app, and
// being asked to sign in again. Shown by the Gate; see lib/secondStepRules.ts for when.
import { useState } from "react";
import {
  multiFactor,
  TotpMultiFactorGenerator,
  type MultiFactorResolver,
  type TotpSecret,
  type User,
} from "firebase/auth";
import { LogOut } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { AuthShell } from "@/components/AuthShell";
import { useAuth } from "@/lib/auth";
import { useSecondStep } from "@/lib/secondStep";
import { cleanCode, codeProblem, setupProblem } from "@/lib/secondStepRules";

const ISSUER = "KSI Admin";

const PRIMARY =
  "rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50";
const TEXT_LINK = "mt-4 w-full text-center text-xs text-muted-foreground hover:text-foreground";

function errorCode(e: unknown): string | undefined {
  return (e as { code?: string } | null)?.code;
}

/** Six-digit field plus its button. */
function CodeForm({
  label,
  busy,
  onSubmit,
}: {
  label: string;
  busy: boolean;
  onSubmit: (code: string) => Promise<void>;
}) {
  const [code, setCode] = useState("");
  const ready = code.length === 6 && !busy;
  const submit = async () => {
    if (!ready) return;
    await onSubmit(code);
    setCode(""); // each code works once, so a retry always needs a new one
  };
  return (
    <div className="flex flex-col gap-3">
      <input
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        placeholder="6-digit code"
        aria-label="6-digit code"
        value={code}
        onChange={(e) => setCode(cleanCode(e.target.value))}
        onKeyDown={(e) => e.key === "Enter" && void submit()}
        className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary"
      />
      <button type="button" disabled={!ready} onClick={() => void submit()} className={PRIMARY}>
        {busy ? "…" : label}
      </button>
    </div>
  );
}

/** After the password or Google was accepted: ask for the authenticator code. */
export function CodePrompt({
  resolver,
  onStartAgain,
}: {
  resolver: MultiFactorResolver;
  onStartAgain: (message?: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (code: string) => {
    const hint = resolver.hints.find((h) => h.factorId === TotpMultiFactorGenerator.FACTOR_ID);
    if (!hint) {
      setError("This account’s second step isn’t an authenticator app. Ask the Firebase project owner to reset it.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await resolver.resolveSignIn(TotpMultiFactorGenerator.assertionForSignIn(hint.uid, code));
    } catch (e) {
      const problem = codeProblem(errorCode(e));
      if (problem.next === "restart") onStartAgain(problem.text);
      else setError(problem.text);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <p className="mb-4 text-center text-sm text-foreground">Enter the 6-digit code from your authenticator app.</p>
      <CodeForm label="Continue" busy={busy} onSubmit={submit} />
      {error && <p role="alert" className="mt-3 text-center text-xs text-red-500">{error}</p>}
      <button type="button" disabled={busy} onClick={() => onStartAgain()} className={TEXT_LINK}>
        Use a different account
      </button>
      <p className="mt-5 text-center text-[11px] leading-4 text-muted-foreground">
        Lost your phone? Ask the other founder to reset your second step from the Admins page, or ask the Firebase
        project owner.
      </p>
    </AuthShell>
  );
}

/** Set up an authenticator app: explain, scan the QR code, confirm a code. */
export function SetUpAuthenticator({ user }: { user: User }) {
  const { signOut } = useAuth();
  const { check, cancelSetup, finishSetup, signOutWithNotice } = useSecondStep();
  // The secret lives only in this state while the QR code is on screen. Never log,
  // store or send it anywhere; the QR code is drawn here in the browser.
  const [secret, setSecret] = useState<TotpSecret | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const required = check.state === "known" && check.required;

  const run = async (step: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await step();
    } catch (e) {
      const problem = setupProblem(errorCode(e));
      if (problem.next !== "stay") setSecret(null);
      if (problem.next === "sign-in") await signOutWithNotice(problem.text);
      else setError(problem.text);
    } finally {
      setBusy(false);
    }
  };

  const start = () =>
    run(async () => {
      const session = await multiFactor(user).getSession();
      setSecret(await TotpMultiFactorGenerator.generateSecret(session));
    });

  const confirm = (code: string) =>
    run(async () => {
      if (!secret) return;
      await multiFactor(user).enroll(
        TotpMultiFactorGenerator.assertionForEnrollment(secret, code),
        "Authenticator app",
      );
      setSecret(null);
      setDone(true);
      await finishSetup();
    });

  const leave = () => {
    cancelSetup();
    if (required) void signOut();
  };

  if (done) {
    return (
      <AuthShell>
        <p className="text-center text-sm text-foreground">Your authenticator is on. Finishing up…</p>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      {secret ? (
        <>
          <p className="mb-4 text-center text-sm text-foreground">
            Scan this with your authenticator app, then enter the 6-digit code it shows.
          </p>
          <div className="mb-4 flex justify-center">
            <div className="rounded-lg bg-foreground p-3 text-background">
              <QRCodeSVG
                // Firebase doesn't escape these, and the issuer has a space in it.
                value={secret.generateQrCodeUrl(encodeURIComponent(user.email ?? "admin"), encodeURIComponent(ISSUER))}
                size={176}
                bgColor="transparent"
                fgColor="currentColor"
                title="QR code for your authenticator app"
              />
            </div>
          </div>
          <p className="text-center text-xs text-muted-foreground">Can’t scan it? Type in this key instead:</p>
          <p className="mb-5 mt-1 select-all break-words text-center font-mono text-xs text-foreground">
            {secret.secretKey.replace(/(.{4})(?=.)/g, "$1 ")}
          </p>
          <CodeForm label="Turn on" busy={busy} onSubmit={confirm} />
        </>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-center text-sm text-foreground">
            {required ? "One more step to protect this console." : "Add a second step to your sign-in."}
          </p>
          <p className="mb-2 text-center text-xs text-muted-foreground">
            You’ll need an authenticator app on your phone, such as Google Authenticator, 1Password or Apple Passwords.
            It gives you a 6-digit code to enter each time you sign in. The KSI app will ask for a code too.
          </p>
          <button type="button" disabled={busy} onClick={() => void start()} className={PRIMARY}>
            {busy ? "…" : "Set up your authenticator"}
          </button>
        </div>
      )}

      {error && <p role="alert" className="mt-3 text-center text-xs text-red-500">{error}</p>}

      <button type="button" disabled={busy} onClick={leave} className={TEXT_LINK}>
        {required ? "Sign out" : "Not now"}
      </button>
    </AuthShell>
  );
}

/** They have an authenticator, but this session began without a code. */
export function SignInAgain() {
  const { user, signOut } = useAuth();
  return (
    <AuthShell>
      <div className="text-center">
        <p className="text-sm text-foreground">Sign in again to use your authenticator code.</p>
        <p className="mt-2 text-xs text-muted-foreground">
          <span className="font-medium">{user?.email}</span> has a second step, but this session started without it.
        </p>
        <button
          type="button"
          onClick={() => void signOut()}
          className="mt-5 inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
        >
          <LogOut className="h-4 w-4" /> Sign in again
        </button>
      </div>
    </AuthShell>
  );
}
