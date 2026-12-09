import { useState } from "react";
import { LogOut, Database, Loader2, ExternalLink } from "lucide-react";

/** The live KSI app (GitHub Pages demo) — opened from the "Open app" header button. */
const APP_URL = "https://mattadoyle85.github.io/KSI/";
import { Sidebar, type PageKey } from "@/components/Sidebar";
import { Avatar } from "@/components/ui/bits";
import { useAuth } from "@/lib/auth";
import { useAdminData } from "@/data/store";
import { Overview } from "@/pages/Overview";
import { UsersPage } from "@/pages/Users";
import { OrganizationsPage } from "@/pages/Organizations";
import { PostsPage } from "@/pages/Posts";
import { AdminsPage } from "@/pages/Admins";

function DataBanner() {
  const { loading, error, empty, seeding, seedError, seedDemoData } = useAdminData();

  if (loading) {
    return (
      <div className="mb-5 flex items-center gap-2 rounded-xl border border-border bg-card/40 px-4 py-3 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Loading live data from Firestore…
      </div>
    );
  }

  if (error) {
    return (
      <div className="mb-5 flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
        <Database className="mt-0.5 size-5 shrink-0" />
        <div>
          <div className="font-medium">Couldn’t load live data</div>
          <div className="text-xs opacity-90">{error} — try refreshing the page. If it persists, your access may have been revoked.</div>
        </div>
      </div>
    );
  }

  if (empty) {
    return (
      <div className="mb-5 flex flex-col gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Database className="mt-0.5 size-5 shrink-0 text-primary" />
          <div>
            <div className="text-sm font-medium">The database is empty</div>
            <div className="text-xs text-muted-foreground">
              Load the starter dataset (users, organizations, posts) into Firestore so you can try the console. Real app activity will appear here as it comes in.
            </div>
            {seedError ? <div className="mt-1 text-xs text-destructive">{seedError}</div> : null}
          </div>
        </div>
        <button
          type="button"
          onClick={() => void seedDemoData()}
          disabled={seeding}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
        >
          {seeding ? <Loader2 className="size-4 animate-spin" /> : <Database className="size-4" />}
          {seeding ? "Seeding…" : "Seed starter data"}
        </button>
      </div>
    );
  }

  return null;
}

const TITLES: Record<PageKey, { title: string; subtitle: string }> = {
  overview: { title: "Overview", subtitle: "Platform at a glance" },
  users: { title: "Users", subtitle: "Accounts, roles and status" },
  organizations: { title: "Organizations", subtitle: "Charities and their Stripe Connect status" },
  posts: { title: "Posts", subtitle: "Review and moderate reported content" },
  admins: { title: "Admins", subtitle: "Who can access this console" },
};

export default function App() {
  const [page, setPage] = useState<PageKey>("overview");
  const { title, subtitle } = TITLES[page];
  const { user, signOut } = useAuth();
  const displayName = user?.displayName || user?.email || "Admin";

  return (
    <div className="flex h-full">
      <Sidebar page={page} onNavigate={setPage} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-border px-8 py-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          </div>
          <div className="flex items-center gap-2.5">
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
          {page === "posts" && <PostsPage />}
          {page === "admins" && <AdminsPage />}
        </main>
      </div>
    </div>
  );
}
