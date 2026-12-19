// One-off: apply the Firebase Storage bucket CORS policy that lets the WEB app
// PUT media straight to the bucket via a signed URL. Native apps don't do CORS
// preflight, so uploads only fail on web until this is set.
//
// Run with the same credentials the server uses (service-account key available
// to firebase-admin): `npm run set-cors`. Takes effect on the bucket immediately
// — no deploy needed.
import { bucket } from "../storage.js";
import { env } from "../env.js";

const CORS = [
  {
    origin: [
      "https://mattadoyle85.github.io", // GitHub Pages (current web preview)
      "https://ksi-app-6ed14.web.app", // Firebase Hosting
      "https://ksi-app-6ed14.firebaseapp.com", // Firebase Hosting (alt)
      "http://localhost:8081", // Expo web dev
      "http://localhost:19006",
      "http://localhost:5173",
    ],
    method: ["GET", "HEAD", "PUT"],
    responseHeader: ["Content-Type"],
    maxAgeSeconds: 3600,
  },
];

async function main() {
  await bucket().setCorsConfiguration(CORS);
  console.log(`CORS applied to gs://${env.storageBucket}`);
  for (const rule of CORS) console.log("  origins:", rule.origin.join(", "));
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error("Failed to set CORS:", e);
    process.exit(1);
  });
