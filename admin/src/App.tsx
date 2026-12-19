import { useState } from "react";
import { Database, Loader2, RefreshCw, Menu } from "lucide-react";
import { Sidebar, type PageKey } from "@/components/Sidebar";
import { useAdminData } from "@/data/store";
import { Overview } from "@/pages/Overview";
import { UsersPage } from "@/pages/Users";
import { OrganizationsPage } from "@/pages/Organizations";
import { CampaignsPage } from "@/pages/Campaigns";
import { PostsPage } from "@/pages/Posts";
import { LivePage } from "@/pages/Live";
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
  streams: { title: "Live", subtitle: "Live streams happening now" },
  admins: { title: "Admins", subtitle: "Who can access this console" },
};

export default function App() {
  const [page, setPage] = useState<PageKey>("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { title, subtitle } = TITLES[page];

  return (
    <div className="flex h-full">
      <Sidebar page={page} onNavigate={setPage} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass-panel flex items-center gap-3 border-b border-border px-4 py-4 md:px-8">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-muted hover:text-foreground md:hidden"
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate font-display text-xl tracking-tight md:text-2xl">{title}</h1>
            <p className="truncate text-sm text-muted-foreground">{subtitle}</p>
          </div>
        </header>
        <main className="min-h-0 flex-1 overflow-auto p-4 md:p-8">
          <DataBanner />
          {page === "overview" && <Overview />}
          {page === "users" && <UsersPage />}
          {page === "organizations" && <OrganizationsPage />}
          {page === "campaigns" && <CampaignsPage />}
          {page === "posts" && <PostsPage />}
          {page === "streams" && <LivePage />}
          {page === "admins" && <AdminsPage />}
        </main>
      </div>
    </div>
  );
}
