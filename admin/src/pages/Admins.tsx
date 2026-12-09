import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, doc, setDoc, deleteDoc } from "firebase/firestore";
import { ShieldCheck, UserPlus, Trash2, Loader2, Crown } from "lucide-react";
import { Avatar, Badge } from "@/components/ui/bits";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";
import { BOOTSTRAP_ADMINS, isBootstrap } from "@/lib/auth";

type AdminDoc = { email: string; addedBy?: string; addedAt?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AdminsPage() {
  const { user } = useAuth();
  const [admins, setAdmins] = useState<AdminDoc[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [subError, setSubError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <div className="flex max-w-2xl flex-col gap-6">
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
            <li key={e} className="flex items-center gap-3 py-3">
              <Avatar name={e} size={32} />
              <span className="min-w-0 flex-1 truncate text-sm">{e}</span>
              {user?.email?.toLowerCase() === e ? <Badge tone="blue">you</Badge> : null}
              <Badge tone="amber" icon={<Crown />}>Owner</Badge>
            </li>
          ))}

          {extraAdmins.map((a) => (
            <li key={a.email} className="flex items-center gap-3 py-3">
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
              <button
                type="button"
                onClick={() => void remove(a.email)}
                title="Remove admin"
                className="inline-flex size-8 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-destructive/15 hover:text-destructive"
              >
                <Trash2 className="size-4" />
              </button>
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
