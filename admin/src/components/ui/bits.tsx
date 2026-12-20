import { useState } from "react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function money(cents: number) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(cents / 100);
}

const PALETTE = ["#1f7a4d", "#3f4fa8", "#b4791f", "#8a3b6b", "#2a7d8c", "#7a4b2a"];
function colorFor(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

export function Avatar({ name, size = 32, src }: { name: string; size?: number; src?: string | null }) {
  const [broken, setBroken] = useState(false);
  const initials = name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  if (src && !broken) {
    return (
      <img
        src={src}
        alt=""
        onError={() => setBroken(true)}
        className="inline-block shrink-0 rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className="inline-flex items-center justify-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, backgroundColor: colorFor(name), fontSize: size * 0.4 }}
    >
      {initials}
    </span>
  );
}

type Tone = "neutral" | "green" | "amber" | "red" | "blue";
// Pill colors matched to beUI Pro's AnimatedBadge (pro.beui.dev/app):
// bordered rounded-full, 10% tinted bg, status-colored text.
const TONES: Record<Tone, string> = {
  neutral: "border-border bg-card text-muted-foreground",
  green: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  amber: "border-amber-500/30 bg-amber-500/10 text-amber-400",
  red: "border-destructive/30 bg-destructive/10 text-destructive",
  blue: "border-primary/30 bg-muted text-primary",
};

export function Badge({ tone = "neutral", icon, children }: { tone?: Tone; icon?: ReactNode; children: ReactNode }) {
  return (
    <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-full border px-2 text-[11px] font-medium capitalize", TONES[tone])}>
      {icon ? <span className="[&_svg]:size-3">{icon}</span> : null}
      {children}
    </span>
  );
}
