import {
  LayoutDashboard,
  Users,
  Building2,
  Megaphone,
  ImageIcon,
  Radio,
  ShieldCheck,
  RefreshCw,
  ExternalLink,
  LogOut,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/bits";
import { useAuth } from "@/lib/auth";
import { useAdminData } from "@/data/store";

export type PageKey = "overview" | "users" | "organizations" | "campaigns" | "posts" | "streams" | "admins";

/** The live KSI app (GitHub Pages) — opened from the sidebar "Open app" button. */
const APP_URL = "https://mattadoyle85.github.io/KSI/";

const NAV: { key: PageKey; label: string; icon: typeof Users }[] = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "users", label: "Users", icon: Users },
  { key: "organizations", label: "Organizations", icon: Building2 },
  { key: "campaigns", label: "Campaigns", icon: Megaphone },
  { key: "posts", label: "Posts", icon: ImageIcon },
  { key: "streams", label: "Live", icon: Radio },
  { key: "admins", label: "Admins", icon: ShieldCheck },
];

export function Sidebar({
  page,
  onNavigate,
  open = false,
  onClose,
}: {
  page: PageKey;
  onNavigate: (p: PageKey) => void;
  open?: boolean;
  onClose?: () => void;
}) {
  const { user, signOut } = useAuth();
  const { refresh, refreshing } = useAdminData();
  const displayName = user?.displayName || user?.email || "Admin";
  const email = user?.email || "";

  const go = (k: PageKey) => {
    onNavigate(k);
    onClose?.();
  };

  return (
    <>
      {/* Mobile backdrop */}
      <div
        className={cn("fixed inset-0 z-40 bg-black/50 md:hidden", open ? "block" : "hidden")}
        onClick={onClose}
        aria-hidden
      />
      <aside
        className={cn(
          "glass-panel z-50 flex w-64 shrink-0 flex-col overflow-y-auto border-r border-border px-3 py-4",
          // Desktop: a static column. Mobile: an off-canvas drawer that slides in.
          "max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:w-72 max-md:transition-transform max-md:duration-200",
          open ? "max-md:translate-x-0" : "max-md:-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between gap-2.5 px-2 pb-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <img src="/icon-ks.png" alt="Kingdom Seed" className="size-8 shrink-0 rounded-lg" />
            <div className="min-w-0 leading-tight">
              <div className="truncate font-display text-base">Kingdom Seed</div>
              <div className="truncate text-xs text-muted-foreground">Admin console</div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-muted md:hidden"
            aria-label="Close menu"
          >
            <X className="size-5" />
          </button>
        </div>

        <nav className="flex flex-col gap-1">
          {NAV.map(({ key, label, icon: Icon }) => {
            const active = page === key;
            return (
              <button
                key={key}
                onClick={() => go(key)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
                  active
                    ? "bg-primary/15 font-medium text-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-4 shrink-0" />
                {label}
              </button>
            );
          })}
        </nav>

        {/* Account + actions — moved here from the top bar to keep the header lean on mobile. */}
        <div className="mt-auto flex flex-col gap-2 pt-6">
          <div className="flex items-center gap-2.5 rounded-lg border border-border bg-background px-3 py-2">
            <Avatar name={displayName} size={32} />
            <div className="min-w-0 leading-tight">
              <div className="truncate text-sm font-medium">{displayName}</div>
              {email ? <div className="truncate text-xs text-muted-foreground">{email}</div> : null}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={refreshing}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border px-2 py-2 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-60"
            >
              <RefreshCw className={refreshing ? "size-3.5 animate-spin" : "size-3.5"} /> Refresh
            </button>
            <a
              href={APP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border px-2 py-2 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <ExternalLink className="size-3.5" /> Open app
            </a>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border px-2 py-2 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <LogOut className="size-3.5" /> Log out
          </button>
          <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs text-muted-foreground">
            <ShieldCheck className="size-4 text-primary" /> Live · Postgres
          </div>
        </div>
      </aside>
    </>
  );
}
