import { useMemo, useState, type ReactNode } from "react";
import { BadgeCheck, Search, Check, X, AlertTriangle, Plus, Loader2 } from "lucide-react";
import { DataTable, type TableColumn } from "@/components/premium/data-table";
import { Avatar, Badge } from "@/components/ui/bits";
import { cn } from "@/lib/utils";
import { useAdminData } from "@/data/store";
import { type User, type Role, type AccountStatus } from "@/data/sample";

const roleTone: Record<Role, "neutral" | "amber" | "blue"> = {
  user: "neutral",
  charity_admin: "amber",
  moderator: "blue",
  admin: "blue",
};
const statusTone: Record<AccountStatus, "green" | "red" | "amber"> = {
  active: "green",
  suspended: "red",
  pending: "amber",
};
const statusIcon: Record<AccountStatus, ReactNode> = {
  active: <Check />,
  suspended: <X />,
  pending: <AlertTriangle />,
};
const roleLabel: Record<Role, string> = {
  user: "User",
  charity_admin: "Charity admin",
  moderator: "Moderator",
  admin: "Admin",
};

const columns: TableColumn<User>[] = [
  {
    key: "name",
    header: "User",
    sortable: true,
    width: "32%",
    cell: (u) => (
      <div className="flex min-w-0 items-center gap-3">
        <Avatar name={u.name} src={u.avatarUrl} size={32} />
        <div className="min-w-0">
          <div className="flex items-center gap-1 truncate font-medium">
            {u.name}
            {u.verified ? <BadgeCheck className="size-3.5 shrink-0 text-accent" /> : null}
          </div>
          <div className="truncate text-xs text-muted-foreground">@{u.handle}</div>
        </div>
      </div>
    ),
  },
  { key: "email", header: "Email", width: "24%", cell: (u) => <span className="truncate text-muted-foreground">{u.email}</span> },
  { key: "role", header: "Role", cell: (u) => <Badge tone={roleTone[u.role]}>{roleLabel[u.role]}</Badge> },
  { key: "status", header: "Status", cell: (u) => <Badge tone={statusTone[u.status]} icon={statusIcon[u.status]}>{u.status}</Badge> },
  { key: "posts", header: "Posts", sortable: true, align: "right", cell: (u) => <span className="tabular-nums">{u.posts}</span> },
  { key: "joined", header: "Joined", sortable: true, align: "right", cell: (u) => <span className="text-muted-foreground">{u.joined}</span> },
];

export function UsersPage() {
  const { users, setUserStatus } = useAdminData();
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const data = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? users.filter((u) => u.name.toLowerCase().includes(t) || u.handle.includes(t) || u.email.includes(t)) : users;
  }, [q, users]);

  const toggleStatus = async (u: User) => {
    const next = u.status === "suspended" ? "active" : "suspended";
    setBusyId(u.id);
    setActionError(null);
    try {
      await setUserStatus(u.id, next);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Could not update the user.");
    } finally {
      setBusyId(null);
    }
  };

  const actionColumn: TableColumn<User> = {
    key: "actions",
    header: "",
    align: "right",
    cell: (u) =>
      u.role === "admin" ? (
        <span className="text-xs text-muted-foreground">—</span>
      ) : (
        <button
          onClick={(e) => {
            e.stopPropagation();
            void toggleStatus(u);
          }}
          disabled={busyId === u.id}
          className={cn(
            "rounded-lg border px-2.5 py-1 text-xs font-medium transition disabled:opacity-50",
            u.status === "suspended"
              ? "border-border hover:bg-muted"
              : "border-destructive/30 text-destructive hover:bg-destructive/10",
          )}
        >
          {busyId === u.id ? "…" : u.status === "suspended" ? "Reactivate" : "Suspend"}
        </button>
      ),
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex w-full max-w-sm items-center gap-2 rounded-lg border border-border bg-card/40 px-3">
          <Search className="size-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search users…"
            className="h-10 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90"
        >
          <Plus className="size-4" /> New user
        </button>
      </div>
      {actionError ? (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <AlertTriangle className="size-4 shrink-0" /> {actionError}
        </div>
      ) : null}
      <DataTable data={data} columns={[...columns, actionColumn]} getRowId={(u) => u.id} selectable height={560} emptyState={`No users match “${q}”.`} />
      {creating ? <NewUserModal onClose={() => setCreating(false)} /> : null}
    </div>
  );
}

function genPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  let out = "";
  const rnd = new Uint32Array(14);
  crypto.getRandomValues(rnd);
  for (let i = 0; i < rnd.length; i++) out += chars[rnd[i] % chars.length];
  return out;
}

function NewUserModal({ onClose }: { onClose: () => void }) {
  const { createUser } = useAdminData();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState(genPassword());
  const [role, setRole] = useState<Role>("user");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!name.trim()) return setError("Enter the person's name.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return setError("Enter a valid email address.");
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    setBusy(true);
    setError(null);
    try {
      await createUser({ name: name.trim(), email: email.trim().toLowerCase(), password, role });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create the account.");
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    "w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button aria-label="Close" className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-border bg-background p-6 shadow-xl">
        <div className="mb-1 flex items-center justify-between">
          <h2 className="text-lg font-semibold">New user</h2>
          <button onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-muted">
            <X className="size-5" />
          </button>
        </div>
        <p className="mb-4 text-xs text-muted-foreground">
          Creates a login for someone else (e.g. a charity owner). They can sign in right away with this email and
          password, and change the password later.
        </p>
        <div className="flex flex-col gap-3">
          <label>
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Full name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Grace Okoye" className={inputCls} />
          </label>
          <label>
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Email</span>
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              autoCapitalize="none"
              placeholder="person@example.org"
              className={inputCls}
            />
          </label>
          <label>
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Temporary password</span>
            <div className="flex gap-2">
              <input value={password} onChange={(e) => setPassword(e.target.value)} className={`${inputCls} font-mono`} />
              <button
                type="button"
                onClick={() => setPassword(genPassword())}
                className="shrink-0 rounded-lg border border-border px-3 text-xs font-medium hover:bg-muted"
              >
                Generate
              </button>
            </div>
            <span className="mt-1 block text-[11px] text-muted-foreground">Share this with them so they can sign in.</span>
          </label>
          <label>
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Role</span>
            <select value={role} onChange={(e) => setRole(e.target.value as Role)} className={inputCls}>
              <option value="user">User</option>
              <option value="charity_admin">Charity admin</option>
              <option value="moderator">Moderator</option>
            </select>
          </label>

          {error ? (
            <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              <AlertTriangle className="size-4 shrink-0" /> {error}
            </div>
          ) : null}

          <div className="mt-1 flex justify-end gap-2">
            <button onClick={onClose} className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted">
              Cancel
            </button>
            <button
              onClick={() => void submit()}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Create account
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
