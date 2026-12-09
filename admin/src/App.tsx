import { useState } from "react";
import { LogOut } from "lucide-react";
import { Sidebar, type PageKey } from "@/components/Sidebar";
import { Avatar } from "@/components/ui/bits";
import { useAuth } from "@/lib/auth";
import { Overview } from "@/pages/Overview";
import { UsersPage } from "@/pages/Users";
import { OrganizationsPage } from "@/pages/Organizations";
import { PostsPage } from "@/pages/Posts";

const TITLES: Record<PageKey, { title: string; subtitle: string }> = {
  overview: { title: "Overview", subtitle: "Platform at a glance" },
  users: { title: "Users", subtitle: "Accounts, roles and status" },
  organizations: { title: "Organizations", subtitle: "Charities and their Stripe Connect status" },
  posts: { title: "Posts", subtitle: "Review and moderate reported content" },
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
          {page === "overview" && <Overview />}
          {page === "users" && <UsersPage />}
          {page === "organizations" && <OrganizationsPage />}
          {page === "posts" && <PostsPage />}
        </main>
      </div>
    </div>
  );
}
