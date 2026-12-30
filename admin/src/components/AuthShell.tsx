import type { ReactNode } from "react";

/** The centred card behind every sign-in screen. Taller cards scroll on small phones. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full items-center justify-center bg-background p-6">
      <div className="glass-panel w-full max-w-sm rounded-2xl border border-border p-8 shadow-xl">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <img src="/icon-ks.png" alt="Kingdom Seed" className="h-12 w-12 rounded-xl" />
          <h1 className="font-display text-2xl tracking-tight text-foreground">KSI Admin</h1>
          <p className="text-sm text-muted-foreground">Global administration console</p>
        </div>
        {children}
      </div>
    </div>
  );
}
