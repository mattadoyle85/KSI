import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, doc, setDoc, deleteDoc } from "firebase/firestore";
import { ShieldCheck, UserPlus, Trash2, Loader2, Crown, KeyRound, Smartphone, RotateCcw } from "lucide-react";
import { Avatar, Badge } from "@/components/ui/bits";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";
import { BOOTSTRAP_ADMINS, isBootstrap } from "@/lib/auth";
import { resetSecondStep, setAdminPassword } from "@/lib/api";
import { useSecondStep } from "@/lib/secondStep";

type AdminDoc = { email: string; addedBy?: string; addedAt?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AdminsPage() {
  const { user } = useAuth();
  const { check, enrolled, requestSetup } = useSecondStep();
  const canReset = check.state === "known" && check.canReset;
  const myEmail = user?.email?.toLowerCase();
  const [resetTarget, setResetTarget] = useState<string | null>(null);
  const [admins, setAdmins] = useState<AdminDoc[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [subError, setSubError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pwTarget, setPwTarget] = useState<string | null>(null);
  const [pwValue, setPwValue] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "admins"),
      (snap) => {
        setAdmins(snap.docs.map((d) => ({ ...(d.data() as AdminDoc), email: d.id })));
        setSubError(null);
        setLoaded(true);
      },
      (e) => {
        console.error("[admins] subscription error", e);
        setSubError(e instanceof Error ? e.message : "Could not load the admin list.");
        setLoaded(true);
      },
    );
    return unsub;
  }, []);

  // Firestore admins that aren't also bootstrap founders (founders are shown separately).
  const extraAdmins = useMemo(
    () => admins.filter((a) => !isBootstrap(a.email)).sort((a, b) => a.email.localeCompare(b.email)),
    [admins],
  );

  const add = async () => {
    const e = email.trim().toLowerCase();
    setError(null);
    if (!EMAIL_RE.test(e)) {
      setError("Enter a valid email address.");
      return;
    }
    if (isBootstrap(e) || admins.some((a) => a.email === e)) {
      setError("That person is already an admin.");
      return;
    }
    setBusy(true);
    try {
      await setDoc(doc(db, "admins", e), {
        email: e,
        addedBy: user?.email ?? "unknown",
        addedAt: new Date().toISOString(),
      });
      setEmail("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add admin.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (e: string) => {
    try {
      await deleteDoc(doc(db, "admins", e));
    } catch (err) {
      console.error("[admins] remove failed", err);
      setError(err instanceof Error ? err.message : "Could not remove admin.");
    }
  };

  const openReset = (e: string) => {
    setPwTarget(null);
    setResetTarget((cur) => (cur === e ? null : e));
  };

  const openPw = (e: string) => {
    setResetTarget(null);
    setPwTarget((cur) => (cur === e ? null : e));
    setPwValue("");
    setPwMsg(null);
  };

  const savePassword = async (e: string) => {
    setPwMsg(null);
    if (pwValue.length < 8) {
      setPwMsg({ ok: false, text: "Password must be at least 8 characters." });
      return;
    }
    setPwBusy(true);
    try {
      const r = await setAdminPassword(e, pwValue);
      setPwMsg({
        ok: true,
        text: r.created
          ? "Login created — they can sign in with this password now."
          : "Password updated.",
      });
      setPwValue("");
    } catch (err) {
      setPwMsg({ ok: false, text: err instanceof Error ? err.message : "Could not set password." });
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      {/* Your own second step */}
      <div className="rounded-2xl border border-border bg-card/40 p-5">
        <div className="mb-1 flex items-center gap-2 font-medium">
          <Smartphone className="size-4 text-primary" /> Your second step
          <Badge tone={enrolled ? "green" : "neutral"}>{enrolled ? "On" : "Off"}</Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          {enrolled
            ? "You enter a code from your authenticator app each time you sign in."
            : "Protect your sign-in with a 6-digit code from an authenticator app on your phone."}
        </p>
        {check.state === "unknown" ? (
          <p className="mt-2 text-xs text-muted-foreground">
            Couldn’t check your second step with the backend just now, so this may be out of date.
          </p>
        ) : null}
        {!enrolled ? (
          <button
            type="button"
            onClick={requestSetup}
            className="mt-4 inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
          >
            <Smartphone className="size-4" /> Set up your authenticator
          </button>
        ) : null}
      </div>

      {/* Add admin */}
      <div className="rounded-2xl border border-border bg-card/40 p-5">
        <div className="mb-1 flex items-center gap-2 font-medium">
          <UserPlus className="size-4 text-primary" /> Add an admin
        </div>
        <p className="mb-4 text-sm text-muted-foreground">
          They get full access to this console. They sign in with Google, or create a password login, using this exact email.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void add()}
            placeholder="name@example.com"
            className="h-10 flex-1 rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary"
          />
          <button
            type="button"
            onClick={() => void add()}
            disabled={busy}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />}
            Add admin
          </button>
        </div>
        {error ? <p className="mt-2 text-xs text-destructive">{error}</p> : null}
      </div>

      {/* List */}
      <div className="rounded-2xl border border-border bg-card/40 p-5">
        <div className="mb-3 flex items-center gap-2 font-medium">
          <ShieldCheck className="size-4 text-primary" /> Admins with access
        </div>
        {subError ? (
          <div className="mb-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            Couldn’t load the full admin list: {subError}
          </div>
        ) : null}
        <ul className="flex flex-col divide-y divide-border">
          {BOOTSTRAP_ADMINS.map((e) => (
            <li key={e} className="flex flex-col gap-2 py-3">
              <div className="flex items-center gap-3">
                <Avatar name={e} size={32} />
                <span className="min-w-0 flex-1 truncate text-sm">{e}</span>
                {user?.email?.toLowerCase() === e ? <Badge tone="blue">you</Badge> : null}
                <Badge tone="amber" icon={<Crown />}>Owner</Badge>
                <button
                  type="button"
                  onClick={() => openPw(e)}
                  title="Set login password"
                  className="inline-flex size-8 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-primary/10 hover:text-primary"
                >
                  <KeyRound className="size-4" />
                </button>
                {canReset && myEmail !== e ? <ResetButton onClick={() => openReset(e)} /> : null}
              </div>
              {canReset && resetTarget === e ? <ResetPanel email={e} onClose={() => setResetTarget(null)} /> : null}
              {pwTarget === e ? (
                <div className="flex flex-col gap-2 rounded-lg border border-border bg-background/60 p-3">
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="password"
                      value={pwValue}
                      onChange={(ev) => setPwValue(ev.target.value)}
                      onKeyDown={(ev) => ev.key === "Enter" && void savePassword(e)}
                      placeholder="New password (min 8 characters)"
                      autoComplete="new-password"
                      className="h-9 flex-1 rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary"
                    />
                    <button
                      type="button"
                      onClick={() => void savePassword(e)}
                      disabled={pwBusy}
                      className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
                    >
                      {pwBusy ? <Loader2 className="size-4 animate-spin" /> : null}
                      Save password
                    </button>
                  </div>
                  {pwMsg ? (
                    <p className={`text-xs ${pwMsg.ok ? "text-emerald-600" : "text-destructive"}`}>{pwMsg.text}</p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Sets this owner’s sign-in password directly. Share it with them privately.
                    </p>
                  )}
                </div>
              ) : null}
            </li>
          ))}

          {extraAdmins.map((a) => (
            <li key={a.email} className="flex flex-col gap-2 py-3">
              <div className="flex items-center gap-3">
                <Avatar name={a.email} size={32} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 truncate text-sm">
                    {a.email}
                    {user?.email?.toLowerCase() === a.email ? <Badge tone="blue">you</Badge> : null}
                  </div>
                  {a.addedBy ? (
                    <div className="truncate text-xs text-muted-foreground">
                      Added by {a.addedBy}
                      {a.addedAt ? ` · ${a.addedAt.slice(0, 10)}` : ""}
                    </div>
                  ) : null}
                </div>
                {canReset && myEmail !== a.email ? <ResetButton onClick={() => openReset(a.email)} /> : null}
                <button
                  type="button"
                  onClick={() => void remove(a.email)}
                  title="Remove admin"
                  className="inline-flex size-8 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-destructive/15 hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
              {canReset && resetTarget === a.email ? (
                <ResetPanel email={a.email} onClose={() => setResetTarget(null)} />
              ) : null}
            </li>
          ))}

          {loaded && !subError && extraAdmins.length === 0 ? (
            <li className="py-3 text-sm text-muted-foreground">No additional admins yet. Add one above.</li>
          ) : null}
        </ul>
      </div>
    </div>
  );
}

function ResetButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title="Reset second step"
      aria-label="Reset second step"
      className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-primary/10 hover:text-primary"
    >
      <RotateCcw className="size-4" />
    </button>
  );
}

/** Explains what a reset does and asks before doing it. */
function ResetPanel({ email, onClose }: { email: string; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const reset = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await resetSecondStep(email);
      setMsg({ ok: true, text: "Second step reset. They need to set it up again. Anywhere they’re still signed in can take up to an hour to sign out." });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Could not reset the second step." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-background/60 p-3">
      {msg?.ok ? null : (
        <>
          <p className="text-xs text-muted-foreground">
            Reset the second step for <span className="break-words text-foreground">{email}</span>? They’ll be signed out
            and must set up their authenticator again. Only do this if you’re sure the request came from them.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void reset()}
              disabled={busy}
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              Reset second step
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-60"
            >
              Cancel
            </button>
          </div>
        </>
      )}
      {msg ? <p className={`text-xs ${msg.ok ? "text-emerald-600" : "text-destructive"}`}>{msg.text}</p> : null}
    </div>
  );
}
