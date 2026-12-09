import { AlertTriangle, Building2, Wallet } from "lucide-react";
import { StatCard } from "@/components/StatCard";
import { Badge, money } from "@/components/ui/bits";
import { useAdminData } from "@/data/store";

export function Overview() {
  const { users, organizations, posts } = useAdminData();

  const pending = organizations.filter((o) => o.status === "pending");
  const reported = posts.filter((p) => p.reports > 0 && p.status === "live");
  const totalRaisedCents = organizations.reduce((sum, o) => sum + (o.raisedCents || 0), 0);
  const totalPosts = posts.length;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total users" value={users.length.toLocaleString()} note={`${totalPosts} posts across all users`} />
        <StatCard label="Organizations" value={String(organizations.length)} note={`${pending.length} pending review`} />
        <StatCard label="Raised (all time)" value={money(totalRaisedCents)} note="across all campaigns" />
        <StatCard label="Open reports" value={String(reported.length)} note="to moderate" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card/40 p-5 lg:col-span-2">
          <div className="mb-1 flex items-baseline justify-between">
            <h3 className="font-medium">Donations</h3>
            <span className="text-sm text-muted-foreground">last 14 days</span>
          </div>
          <div className="flex h-[200px] flex-col items-center justify-center gap-1.5 text-center">
            <Wallet className="size-6 text-muted-foreground/60" />
            <p className="text-sm text-muted-foreground">Donation tracking isn’t wired up yet.</p>
            <p className="text-xs text-muted-foreground/70">This chart will fill in once payments flow through the app.</p>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card/40 p-5">
          <h3 className="mb-3 font-medium">Needs attention</h3>
          <ul className="flex flex-col divide-y divide-border">
            {pending.map((o) => (
              <li key={o.id} className="flex items-center gap-3 py-2.5">
                <Building2 className="size-4 text-gold" />
                <span className="flex-1 truncate text-sm">{o.name}</span>
                <Badge tone="amber">pending</Badge>
              </li>
            ))}
            {reported.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-2.5">
                <AlertTriangle className="size-4 text-destructive" />
                <span className="flex-1 truncate text-sm">{p.author}'s post</span>
                <Badge tone="red">{p.reports} reports</Badge>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
