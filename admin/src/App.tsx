import { useState } from "react";
import { LogOut, Database, Loader2, ExternalLink, RefreshCw } from "lucide-react";

/** The live KSI app (GitHub Pages demo) — opened from the "Open app" header button. */
const APP_URL = "https://mattadoyle85.github.io/KSI/";
import { Sidebar, type PageKey } from "@/components/Sidebar";
import { Avatar } from "@/components/ui/bits";
import { useAuth } from "@/lib/auth";
import { useAdminData } from "@/data/store";
import { Overview } from "@/pages/Overview";
import { UsersPage } from "@/pages/Users";
import { OrganizationsPage } from "@/pages/Organizations";
import { CampaignsPage } from "@/pages/Campaigns";
import { PostsPage } from "@/pages/Posts";
import { AdminsPage } from "@/pages/Admins";

function DataBanner() {
  const { loading, error, empty, refresh, refreshing } = useAdminData();

  if (loading) {
    return (
      <div className="mb-5 flex items-center gap-2 rounded-xl border border-border bg-card/40 px-4 py-3 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Loading live data from the backend…
      </div>
    );
  }

  if (error) {
    return (
      <div className="mb-5 flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
        <Database className="mt-0.5 size-5 shrink-0" />
        <div className="flex-1">
          <div className="font-medium">Couldn’t load live data</div>
          <div className="text-xs opacity-90">
            {error} The Postgres backend may not be deployed yet, or your admin sign-in isn’t authorized on it.
          </div>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={refreshing}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-medium hover:bg-destructive/10 disabled:opacity-60"
        >
          <RefreshCw className={refreshing ? "size-3.5 animate-spin" : "size-3.5"} /> Retry
        </button>
      </div>
    );
  }

  if (empty) {
    return (
      <div className="mb-5 flex items-start gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-4">
        <Database className="mt-0.5 size-5 shrink-0 text-primary" />
        <div>
          <div className="text-sm font-medium">No data yet</div>
          <div className="text-xs text-muted-foreground">
            The backend has no records. Seed the shared dataset server-side with <code className="rounded bg-muted px-1">npm run seed</code> in the backend, then refresh.
          </div>
        </div>
      </div>
    );
  }

  return null;
}

const TITLES: Record<PageKey, { title: string; subtitle: string }> = {
  overview: { title: "Overview", subtitle: "Platform at a glance" },
  users: { title: "Users", subtitle: "Accounts, roles and status" },
  organizations: { title: "Organizations", subtitle: "Charities and their Stripe Connect status" },
  campaigns: { title: "Campaigns", subtitle: "Fundraising campaigns across organizations" },
  posts: { title: "Posts", subtitle: "Review and moderate reported content" },
  admins: { title: "Admins", subtitle: "Who can access this console" },
};

export default function App() {
  const [page, setPage] = useState<PageKey>("overview");
  const { title, subtitle } = TITLES[page];
  const { user, signOut } = useAuth();
  const { refresh, refreshing } = useAdminData();
  const displayName = user?.displayName || user?.email || "Admin";

  return (
    <div className="flex h-full">
      <Sidebar page={page} onNavigate={setPage} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass-panel flex items-center justify-between border-b border-border px-8 py-4">
          <div>
            <h1 className="font-display text-2xl tracking-tight">{title}</h1>
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={refreshing}
              title="Refresh data"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-60"
            >
              <RefreshCw className={refreshing ? "h-4 w-4 animate-spin" : "h-4 w-4"} /> Refresh
            </button>
            <a
              href={APP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mr-1 inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <ExternalLink className="h-4 w-4" /> Open app
            </a>
            <div className="text-right leading-tight">
              <div className="text-sm font-medium">{displayName}</div>
              <div className="text-xs text-muted-foreground">Admin</div>
            </div>
            <Avatar name={displayName} size={36} />
            <button
              type="button"
              onClick={() => void signOut()}
              title="Sign out"
              className="ml-1 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>
        <main className="min-h-0 flex-1 overflow-auto p-8">
          <DataBanner />
          {page === "overview" && <Overview />}
          {page === "users" && <UsersPage />}
          {page === "organizations" && <OrganizationsPage />}
          {page === "campaigns" && <CampaignsPage />}
          {page === "posts" && <PostsPage />}
          {page === "admins" && <AdminsPage />}
        </main>
      </div>
    </div>
  );
}
