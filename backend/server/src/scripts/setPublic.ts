// One-off: grant public READ on the Firebase Storage bucket so uploaded media
// (feed images, avatars, campaign images) actually displays. The app serves
// media via plain https://storage.googleapis.com/<bucket>/<key> URLs, which are
// governed by bucket IAM — NOT by Firebase Storage security rules. A fresh
// Firebase bucket is private, so images upload but render as a blank/placeholder
// box until allUsers has roles/storage.objectViewer.
//
// Usage (takes effect immediately, no deploy):
//   npm run make-public -- /path/to/service-account.json [bucket-name]
//
// Falls back to GOOGLE_APPLICATION_CREDENTIALS, then FIREBASE_* env vars.
// Bucket defaults to <project-id>.firebasestorage.app.
import { readFileSync } from "node:fs";
import { initializeApp, cert, type ServiceAccount } from "firebase-admin/app";
import { getStorage } from "firebase-admin/storage";

const PUBLIC_READ_ROLE = "roles/storage.objectViewer";

function loadServiceAccount(): { sa: ServiceAccount; projectId: string } {
  const keyPath = process.argv[2] || process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (keyPath) {
    const raw = JSON.parse(readFileSync(keyPath, "utf8"));
    return {
      sa: { projectId: raw.project_id, clientEmail: raw.client_email, privateKey: raw.private_key },
      projectId: raw.project_id,
    };
  }
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) {
    console.error(
      "No credentials. Pass a service-account JSON:\n" +
        "  npm run make-public -- /path/to/service-account.json [bucket]\n" +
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
  const bucket = getStorage().bucket(bucketName);

  const [policy] = await bucket.iam.getPolicy({ requestedPolicyVersion: 3 });
  policy.bindings = policy.bindings ?? [];
  const already = policy.bindings.some(
    (b) => b.role === PUBLIC_READ_ROLE && (b.members ?? []).includes("allUsers")
  );
  if (already) {
    console.log(`✓ Already public: allUsers already has ${PUBLIC_READ_ROLE} on gs://${bucketName}`);
    return;
  }
  policy.bindings.push({ role: PUBLIC_READ_ROLE, members: ["allUsers"] });
  await bucket.iam.setPolicy(policy);

  console.log(`✓ Public read granted: allUsers → ${PUBLIC_READ_ROLE} on gs://${bucketName}`);
  console.log("  Uploaded media is now readable by anyone with the (unguessable) object URL.");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error("Failed to grant public read:", e?.message ?? e);
    if (String(e?.message ?? e).match(/public access prevention|publicAccessPrevention|412|constraint/i)) {
      console.error(
        "\nThis looks like 'Public access prevention' is enforced on the bucket/project.\n" +
          "Turn it off first: Cloud console → bucket → Configuration/Protection →\n" +
          "Public access prevention → set to 'Not enforced', then re-run this."
      );
    }
    process.exit(1);
  });
