import { LayoutDashboard, Users, Building2, Megaphone, ImageIcon, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export type PageKey = "overview" | "users" | "organizations" | "campaigns" | "posts" | "admins";

const NAV: { key: PageKey; label: string; icon: typeof Users }[] = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "users", label: "Users", icon: Users },
  { key: "organizations", label: "Organizations", icon: Building2 },
  { key: "campaigns", label: "Campaigns", icon: Megaphone },
  { key: "posts", label: "Posts", icon: ImageIcon },
  { key: "admins", label: "Admins", icon: ShieldCheck },
];

export function Sidebar({ page, onNavigate }: { page: PageKey; onNavigate: (p: PageKey) => void }) {
  return (
    <aside className="glass-panel flex w-60 shrink-0 flex-col border-r border-border px-3 py-4">
      <div className="flex items-center gap-2.5 px-2 pb-6">
        <span className="flex size-8 items-center justify-center rounded-lg bg-primary font-display text-sm font-bold text-primary-foreground">KS</span>
        <div className="leading-tight">
          <div className="font-display text-base">Kingdom Seed</div>
          <div className="text-xs text-muted-foreground">Admin console</div>
        </div>
      </div>
      <nav className="flex flex-col gap-1">
        {NAV.map(({ key, label, icon: Icon }) => {
          const active = page === key;
          return (
            <button
              key={key}
              onClick={() => onNavigate(key)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                active ? "bg-primary/15 font-medium text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="size-4" />
              {label}
            </button>
          );
        })}
      </nav>
      <div className="mt-auto flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs text-muted-foreground">
        <ShieldCheck className="size-4 text-primary" />
        Live · Postgres
      </div>
    </aside>
  );
}
