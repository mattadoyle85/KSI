/**
 * Web-only root HTML document (Expo Router). Wraps every web page's <head>.
 * Adds the Kingdom Seed app icon as favicon + apple-touch-icon so a browser tab
 * and an "Add to Home Screen" shortcut both use the KS tile. The icon is served
 * from public/icon-ks.png at the app's base URL (e.g. /KSI/icon-ks.png).
 */
import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";

const base = process.env.EXPO_PUBLIC_BASE_URL ?? "/";
const icon = `${base}icon-ks.png`;

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />

        <link rel="icon" href={icon} />
        <link rel="apple-touch-icon" href={icon} />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Kingdom Seed" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="theme-color" content="#0A0A0B" />

        <ScrollViewStyleReset />
      </head>
      <body>{children}</body>
    </html>
  );
}
