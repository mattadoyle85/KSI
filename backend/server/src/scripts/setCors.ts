// One-off: apply the Firebase Storage bucket CORS policy that lets the WEB app
// PUT media straight to the bucket via a signed URL. Native apps don't do CORS
// preflight, so uploads (e.g. profile photos) only fail on web until this runs.
//
// Usage — point it at your service-account JSON (takes effect immediately, no
// deploy):
//   npm run set-cors -- /path/to/service-account.json [bucket-name]
//
// Falls back to GOOGLE_APPLICATION_CREDENTIALS, then to the backend's
// FIREBASE_* env vars, if no path is given. Bucket defaults to
// <project-id>.firebasestorage.app.
import { readFileSync } from "node:fs";
import { initializeApp, cert, type ServiceAccount } from "firebase-admin/app";
import { getStorage } from "firebase-admin/storage";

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

function loadServiceAccount(): { sa: ServiceAccount; projectId: string } {
  const keyPath = process.argv[2] || process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (keyPath) {
    const raw = JSON.parse(readFileSync(keyPath, "utf8"));
    return {
      sa: { projectId: raw.project_id, clientEmail: raw.client_email, privateKey: raw.private_key },
      projectId: raw.project_id,
    };
  }
  // Fall back to the backend's env vars (e.g. when run on Render).
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) {
    console.error(
      "No credentials. Pass a service-account JSON:\n" +
        "  npm run set-cors -- /path/to/service-account.json [bucket]\n" +
        "or set GOOGLE_APPLICATION_CREDENTIALS / FIREBASE_* env vars."
    );
    process.exit(1);
  }
  return { sa: { projectId, clientEmail, privateKey }, projectId };
}

async function main() {
  const { sa, projectId } = loadServiceAccount();
  const bucketName =
    process.argv[3] || process.env.FIREBASE_STORAGE_BUCKET || `${projectId}.firebasestorage.app`;

  initializeApp({ credential: cert(sa), storageBucket: bucketName });
  await getStorage().bucket(bucketName).setCorsConfiguration(CORS);

  console.log(`✓ CORS applied to gs://${bucketName}`);
  console.log(`  origins: ${CORS[0].origin.join(", ")}`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error("Failed to set CORS:", e);
    process.exit(1);
  });
