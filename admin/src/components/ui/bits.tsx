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

export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  const initials = name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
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
const TONES: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground border-border",
  green: "bg-primary/15 text-success-foreground border-primary/30",
  amber: "bg-gold/15 text-gold border-gold/30",
  red: "bg-destructive/15 text-destructive border-destructive/30",
  blue: "bg-accent/10 text-accent border-accent/25",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium capitalize", TONES[tone])}>
      {children}
    </span>
  );
}
