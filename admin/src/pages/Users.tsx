import { useMemo, useState, type ReactNode } from "react";
import { BadgeCheck, Search, Check, X, AlertTriangle } from "lucide-react";
import { DataTable, type TableColumn } from "@/components/premium/data-table";
import { Avatar, Badge } from "@/components/ui/bits";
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
        <Avatar name={u.name} size={32} />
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
  const { users } = useAdminData();
  const [q, setQ] = useState("");
  const data = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? users.filter((u) => u.name.toLowerCase().includes(t) || u.handle.includes(t) || u.email.includes(t)) : users;
  }, [q, users]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2 rounded-lg border border-border bg-card/40 px-3 max-w-sm">
        <Search className="size-4 text-muted-foreground" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search users…"
          className="h-10 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>
      <DataTable data={data} columns={columns} getRowId={(u) => u.id} selectable height={560} emptyState={`No users match “${q}”.`} />
    </div>
  );
}
