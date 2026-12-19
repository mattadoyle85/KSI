import { useMemo, useState } from "react";
import { Heart, MessageCircle, Flag, Trash2, ShieldCheck, AlertTriangle, TrendingUp } from "lucide-react";
import { Avatar, Badge } from "@/components/ui/bits";
import { cn } from "@/lib/utils";
import { useAdminData } from "@/data/store";

export function PostsPage() {
  const { posts: items, updatePost, boostPost } = useAdminData();
  const [filter, setFilter] = useState<"all" | "reported">("all");
  const [error, setError] = useState<string | null>(null);

  const shown = useMemo(
    () => (filter === "reported" ? items.filter((p) => p.reports > 0 && p.status === "live") : items),
    [items, filter],
  );

  const guard = (p: Promise<unknown>) =>
    void p.catch((e) => setError(e instanceof Error ? e.message : "That change could not be saved."));

  const remove = (id: string) => guard(updatePost(id, { status: "removed" }));
  const keep = (id: string) => guard(updatePost(id, { reports: 0 }));

  return (
    <div className="flex flex-col gap-4">
      {error ? (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <AlertTriangle className="size-4 shrink-0" /> {error}
        </div>
      ) : null}
      <div className="flex gap-1 rounded-lg border border-border bg-card/40 p-1 w-fit">
        {(["all", "reported"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm capitalize transition-colors",
              filter === f ? "bg-primary/15 font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {f}
            {f === "reported" ? ` (${items.filter((p) => p.reports > 0 && p.status === "live").length})` : ""}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((p) => (
          <div key={p.id} className={cn("overflow-hidden rounded-2xl border border-border bg-card/40", p.status === "removed" && "opacity-60")}>
            <div className="relative aspect-square bg-muted">
              {p.image ? (
                p.mediaType === "video" ? (
                  <video src={p.image} muted playsInline preload="metadata" className="size-full object-cover" />
                ) : (
                  <img src={p.image} alt="" loading="lazy" className="size-full object-cover" />
                )
              ) : (
                <div className="flex size-full items-center justify-center text-xs text-muted-foreground">No media</div>
              )}
              {p.reports > 0 && p.status === "live" ? (
                <div className="absolute left-3 top-3">
                  <Badge tone="red">
                    <Flag className="size-3" /> {p.reports} reports
                  </Badge>
                </div>
              ) : null}
              {p.boosted && p.status === "live" ? (
                <div className="absolute right-3 top-3">
                  <Badge tone="green">
                    <TrendingUp className="size-3" /> Boosted
                  </Badge>
                </div>
              ) : null}
              {p.status === "removed" ? (
                <div className="absolute inset-0 flex items-center justify-center bg-background/70">
                  <Badge tone="neutral">Removed</Badge>
                </div>
              ) : null}
            </div>
            <div className="flex flex-col gap-3 p-4">
              <div className="flex items-center gap-2.5">
                <Avatar name={p.author} size={30} />
                <div className="min-w-0 leading-tight">
                  <div className="truncate text-sm font-medium">{p.author}</div>
                  <div className="truncate text-xs text-muted-foreground">@{p.handle} · {p.createdAt}</div>
                </div>
              </div>
              <p className="line-clamp-2 text-sm text-muted-foreground">{p.caption}</p>
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><Heart className="size-3.5" /> {p.likes}</span>
                <span className="flex items-center gap-1"><MessageCircle className="size-3.5" /> {p.comments}</span>
              </div>
              {p.status === "live" ? (
                <div className="flex flex-col gap-2">
                  <button
                    onClick={() => guard(boostPost(p.id, !p.boosted))}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-medium transition-colors",
                      p.boosted
                        ? "border border-border hover:bg-muted"
                        : "bg-primary/15 text-primary hover:bg-primary/25",
                    )}
                  >
                    <TrendingUp className="size-4" /> {p.boosted ? "Unboost" : "Boost"}
                  </button>
                  <div className="flex gap-2">
                    <button
                      onClick={() => remove(p.id)}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-destructive/15 py-2 text-sm font-medium text-destructive hover:bg-destructive/25"
                    >
                      <Trash2 className="size-4" /> Delete
                    </button>
                    {p.reports > 0 ? (
                      <button
                        onClick={() => keep(p.id)}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border py-2 text-sm font-medium hover:bg-muted"
                      >
                        <ShieldCheck className="size-4" /> Keep
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => guard(updatePost(p.id, { status: "live" }))}
                  className="rounded-lg border border-border py-2 text-sm font-medium hover:bg-muted"
                >
                  Restore
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
