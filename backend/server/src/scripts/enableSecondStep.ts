// Two-step sign-in for the Firebase project the FIREBASE_* env vars point at.
// Run in the backend's Render shell, where the env vars are already set:
//   npm run second-step:status   read-only: project setting + each founder's login
//   npm run second-step:enable   turns on authenticator-app codes (LIVE change)
import { adminAuth } from "../firebase.js";
import { env } from "../env.js";
import {
  describeSecondStep,
  enableTotp,
  isUnreadableReply,
  needsIdentityPlatform,
  readSecondStep,
  totpEnabled,
} from "../lib/secondStep.js";

const NOT_UPGRADED =
  "Firebase refused. The project probably hasn't been upgraded to Identity Platform:\n" +
  "  Firebase console → Authentication → Settings → upgrade, then run this again.";

async function currentSettings(): Promise<string> {
  try {
    return describeSecondStep(await readSecondStep(adminAuth.projectConfigManager()));
  } catch (e: unknown) {
    if (!isUnreadableReply(e)) throw e;
    return "Firebase's reply has no overall multi-factor state (usual if it was never set up)";
  }
}

async function founderLine(email: string): Promise<string> {
  try {
    const u = await adminAuth.getUserByEmail(email);
    const factors = u.multiFactor?.enrolledFactors?.length ?? 0;
    return `${email}: login exists, email ${u.emailVerified ? "verified" : "NOT verified"}, second factors: ${factors}`;
  } catch (e: unknown) {
    if ((e as { code?: string })?.code === "auth/user-not-found") return `${email}: no login`;
    throw e;
  }
}

async function main() {
  const action = process.argv[2];
  if (action !== "enable" && action !== "status") {
    throw new Error("say what to do: enable or status");
  }
  console.log(`Firebase project: ${env.firebase.projectId}`);

  if (action === "status") {
    console.log(await currentSettings());
    for (const email of env.adminEmails) console.log(await founderLine(email));
    return;
  }
  console.log(`before: ${await currentSettings()}`);
  const now = await enableTotp(adminAuth.projectConfigManager());
  console.log(`after:  ${describeSecondStep(now)}`);
  if (!totpEnabled(now)) throw new Error("Firebase accepted the change but it isn't on.");
}

main()
  .then(() => process.exit(0))
  .catch((e: unknown) => {
    if (needsIdentityPlatform(e)) console.error(NOT_UPGRADED);
    const { code, message } = (e ?? {}) as { code?: string; message?: string };
    console.error("Failed:", code ?? "", message ?? String(e));
    process.exit(1);
  });
