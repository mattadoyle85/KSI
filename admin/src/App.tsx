import { useState } from "react";
import { Sidebar, type PageKey } from "@/components/Sidebar";
import { Avatar } from "@/components/ui/bits";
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
              <div className="text-sm font-medium">Matt Doyle</div>
              <div className="text-xs text-muted-foreground">Admin</div>
            </div>
            <Avatar name="Matt Doyle" size={36} />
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
