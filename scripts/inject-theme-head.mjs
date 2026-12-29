/**
 * Post-export web step: inject into the exported index.html (and the 404.html
 * SPA fallback) the head content that Expo's `output: "single"` template drops.
 *
 *   1. A pre-paint theme script, so a dark-first viewer doesn't get a light
 *      flash before the app hydrates and applies the `.dark` class.
 *   2. The PWA / "Add to Home Screen" head: a web app manifest link, an
 *      apple-touch-icon (iOS) and icon, plus the apple-mobile-web-app meta so
 *      saving the site to a phone home screen uses the Kingdom Seed tile + name.
 *
 * Expo's `output: "single"` HTML template has no hook for head content
 * (app/+html.tsx is only honoured for `output: "static"`), so we post-process
 * the exported HTML here instead.
 *
 * The site is served from GitHub Pages under a base path (e.g. /KSI/), so every
 * injected URL must resolve under that base. We read the base straight off the
 * favicon link Expo itself injects (`href="<base>favicon.ico"`), so the paths
 * match the export no matter what EXPO_PUBLIC_BASE_URL was set to. The manifest
 * icon `src` and `start_url` are relative, so they resolve under the base too.
 *
 * Usage:  node scripts/inject-theme-head.mjs [distDir]   (default: dist)
 * Idempotent — running it twice is a no-op.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2] || "dist";

const THEME_SCRIPT =
  "<script>(function(){try{" +
  "var m=localStorage.getItem('theme.mode')||'system';" +
  "var d=m==='dark'||(m!=='light'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);" +
  "var r=document.documentElement;" +
  "if(d){r.classList.add('dark');}" +
  "r.style.colorScheme=d?'dark':'light';" +
  "}catch(e){}})();</script>";

/** Derive the served base path (e.g. "/KSI/") from Expo's own favicon link. */
function baseFrom(html) {
  const m = html.match(/href="([^"]*?)favicon\.ico"/);
  return m ? m[1] : "/";
}

/** The PWA / home-screen head tags, with every URL under the served base. */
function pwaHead(base) {
  return [
    // Expo already injects `<link rel="icon" href="<base>favicon.ico">` for the
    // browser tab; the manifest icons + apple-touch-icon drive the home-screen tile.
    `<link rel="manifest" href="${base}manifest.json" />`,
    `<link rel="apple-touch-icon" sizes="180x180" href="${base}apple-touch-icon.png" />`,
    `<meta name="apple-mobile-web-app-capable" content="yes" />`,
    `<meta name="mobile-web-app-capable" content="yes" />`,
    `<meta name="apple-mobile-web-app-title" content="Kingdom Seed" />`,
    `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />`,
    `<meta name="theme-color" content="#0A0A0B" />`,
  ].join("\n    ");
}

let touched = 0;
for (const name of ["index.html", "404.html"]) {
  const p = join(dir, name);
  if (!existsSync(p)) continue;
  let html = readFileSync(p, "utf8");

  if (!html.includes("<head>")) {
    console.warn(`! ${name}: no <head> found, skipping`);
    continue;
  }

  const parts = [];
  if (!html.includes("theme.mode")) parts.push(THEME_SCRIPT);
  if (!html.includes('rel="manifest"')) parts.push(pwaHead(baseFrom(html)));

  if (parts.length === 0) {
    console.log(`• ${name}: already injected, skipping`);
    continue;
  }

  html = html.replace("<head>", `<head>\n    ${parts.join("\n    ")}`);
  writeFileSync(p, html);
  console.log(`✓ ${name}: injected ${parts.length === 2 ? "theme + PWA head" : "head content"}`);
  touched += 1;
}

if (touched === 0) console.log("No files updated.");
