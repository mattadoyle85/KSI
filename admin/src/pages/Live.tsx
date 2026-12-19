import { useMemo } from "react";
import { Radio, Users as UsersIcon, Clock } from "lucide-react";
import { Badge } from "@/components/ui/bits";
import { cn } from "@/lib/utils";
import { useAdminData } from "@/data/store";
import { type Stream } from "@/data/sample";

function since(iso: string): string {
  const t = new Date(iso).getTime();
  if (isNaN(t)) return "";
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

export function LivePage() {
  const { streams } = useAdminData();
  const liveNow = useMemo(() => streams.filter((s) => s.status === "live" || s.status === "starting"), [streams]);
  const ended = useMemo(() => streams.filter((s) => s.status === "ended"), [streams]);

  return (
    <div className="flex flex-col gap-6">
      <section>
        <div className="mb-3 flex items-center gap-2 text-sm font-medium">
          <Radio className="size-4 text-primary" /> Live now
          <span className="text-muted-foreground">({liveNow.length})</span>
        </div>
        {liveNow.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card/40 px-4 py-10 text-center text-sm text-muted-foreground">
            No streams are live right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {liveNow.map((s) => (
              <LiveCard key={s.id} s={s} />
            ))}
          </div>
        )}
      </section>

      {ended.length > 0 ? (
        <section>
          <div className="mb-3 text-sm font-medium text-muted-foreground">Recently ended</div>
          <div className="flex flex-col divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card/40">
            {ended.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{s.title}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {s.host} · @{s.hostHandle}
                  </div>
                </div>
                <div className="shrink-0 text-xs text-muted-foreground">
                  {s.endedAt ? `ended ${since(s.endedAt)} ago` : "ended"}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function LiveCard({ s }: { s: Stream }) {
  const starting = s.status === "starting";
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card/40 p-4">
      <div className="flex items-center justify-between">
        <Badge tone={starting ? "amber" : "red"}>
          <span className={cn("size-1.5 rounded-full", starting ? "bg-amber-500" : "animate-pulse bg-red-500")} />
          {starting ? "Starting" : "LIVE"}
        </Badge>
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <UsersIcon className="size-3.5" /> {s.viewers}
        </span>
      </div>
      <div className="min-w-0">
        <div className="truncate font-medium">{s.title}</div>
        <div className="truncate text-sm text-muted-foreground">
          {s.host} · @{s.hostHandle}
        </div>
      </div>
      <div className="flex items-center gap-1 text-xs text-muted-foreground">
        <Clock className="size-3.5" /> {starting ? "preparing…" : `live for ${since(s.startedAt)}`}
      </div>
    </div>
  );
}
