import { cn } from "@/lib/utils";

/** Compact KPI card in the beUI Pro style (inset panel + comparison footer). */
export function StatCard({
  label,
  value,
  delta,
  deltaPositive,
  note,
}: {
  label: string;
  value: string;
  delta?: string;
  deltaPositive?: boolean;
  note?: string;
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-border/60 bg-muted p-1">
      <div className="rounded-xl border border-border bg-background px-4 py-3">
        <div className="truncate font-mono text-xs font-medium uppercase tracking-tight text-muted-foreground" title={label}>
          {label}
        </div>
        <div className="mt-2 font-mono text-3xl font-medium tabular-nums tracking-tight">{value}</div>
      </div>
      <div className="flex min-h-9 items-center justify-between gap-2 px-2 text-xs text-muted-foreground">
        <span>{note ?? ""}</span>
        {delta ? (
          <span className={cn("font-medium tabular-nums", deltaPositive ? "text-success-foreground" : "text-destructive")}>
            {delta}
          </span>
        ) : null}
      </div>
    </div>
  );
}
