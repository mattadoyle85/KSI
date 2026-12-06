/**
 * Post-export web step: inject a pre-paint theme script into the exported
 * index.html (and the 404.html SPA fallback).
 *
 * On the web build NativeWind resolves the colour scheme and the app applies
 * the `.dark` class after it hydrates — so a dark-first viewer briefly sees a
 * light first paint. Expo's `output: "single"` HTML template has no hook for
 * head content (app/+html.tsx is only honoured for `output: "static"`), so we
 * post-process the exported HTML here instead.
 *
 * The script resolves the same `theme.mode` localStorage key the app writes
 * (src/lib/storage.web.ts) with the same logic as ThemeProvider
 * (src/theme/useTheme.tsx): explicit light/dark wins, otherwise follow the OS.
 *
 * Usage:  node scripts/inject-theme-head.mjs [distDir]   (default: dist)
 * Idempotent — running it twice is a no-op.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2] || "dist";

const SCRIPT =
  "<script>(function(){try{" +
  "var m=localStorage.getItem('theme.mode')||'system';" +
  "var d=m==='dark'||(m!=='light'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);" +
  "var r=document.documentElement;" +
  "if(d){r.classList.add('dark');}" +
  "r.style.colorScheme=d?'dark':'light';" +
  "}catch(e){}})();</script>";

let touched = 0;
for (const name of ["index.html", "404.html"]) {
  const p = join(dir, name);
  if (!existsSync(p)) continue;
  const html = readFileSync(p, "utf8");
  if (html.includes("theme.mode")) {
    console.log(`• ${name}: already has the theme script, skipping`);
    continue;
  }
  if (!html.includes("<head>")) {
    console.warn(`! ${name}: no <head> found, skipping`);
    continue;
  }
  writeFileSync(p, html.replace("<head>", `<head>\n    ${SCRIPT}`));
  console.log(`✓ ${name}: injected pre-paint theme script`);
  touched += 1;
}

if (touched === 0) console.log("No files updated.");
