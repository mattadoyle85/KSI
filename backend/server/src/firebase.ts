// Firebase Admin — verifies the ID tokens the app sends as `Authorization:
// Bearer <token>`. Uses a service account from env (never a JSON file on disk).
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getAuth, type DecodedIdToken } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { env } from "./env.js";

if (getApps().length === 0) {
  initializeApp({
    credential: cert({
      projectId: env.firebase.projectId,
      clientEmail: env.firebase.clientEmail,
      privateKey: env.firebase.privateKey,
    }),
    storageBucket: env.storageBucket,
  });
}

export const adminAuth = getAuth();

/** Verify an ID token; throws if invalid/expired. */
export function verifyIdToken(token: string): Promise<DecodedIdToken> {
  return adminAuth.verifyIdToken(token);
}

/** Verify an ID token and ask Firebase whether its session has been ended. */
export function verifyLiveIdToken(token: string): Promise<DecodedIdToken> {
  return adminAuth.verifyIdToken(token, true);
}

/** The session is over, as opposed to Firebase being unreachable. */
export function isEndedSession(e: unknown): boolean {
  return [
    "auth/id-token-revoked",
    "auth/id-token-expired",
    "auth/user-disabled",
    "auth/user-not-found",
    "auth/argument-error",
  ].includes((e as { code?: string })?.code ?? "");
}

const FIRESTORE_TIMEOUT_MS = 10_000;

/**
 * Is this lowercased email on the console's Admins page, i.e. is there a Firestore
 * /admins/{email} doc? Throws if Firestore can't answer.
 */
export async function isListedAdmin(email: string): Promise<boolean> {
  if (email.includes("/")) return false; // would point at a different path
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Firestore timed out")), FIRESTORE_TIMEOUT_MS);
  });
  try {
    return (await Promise.race([getFirestore().doc(`admins/${email}`).get(), timeout])).exists;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Set (or create) the password for a Firebase Auth user by email, and mark the
 * email verified so they can sign in immediately. Lets an admin provision admin
 * logins directly while there's no password-reset-email flow set up.
 * An unverified login may have been registered by someone who doesn't own the
 * address, so any other way into it is removed before it becomes verified.
 * Returns whether a brand-new account was created.
 */
export async function setPasswordForEmail(
  email: string,
  password: string
): Promise<{ created: boolean }> {
  try {
    const user = await adminAuth.getUserByEmail(email);
    if (user.emailVerified) {
      await adminAuth.updateUser(user.uid, { password });
      return { created: false };
    }
    const providersToUnlink = user.providerData
      .map((p) => p.providerId)
      .filter((id) => id !== "password" && id !== "phone"); // phone goes via phoneNumber
    await adminAuth.updateUser(user.uid, {
      password,
      ...(providersToUnlink.length ? { providersToUnlink } : {}),
      ...(user.phoneNumber ? { phoneNumber: null } : {}),
      ...(user.multiFactor?.enrolledFactors.length ? { multiFactor: { enrolledFactors: null } } : {}),
    });
    await adminAuth.revokeRefreshTokens(user.uid);
    // Last, so no old session can pick up a verified token along the way.
    await adminAuth.updateUser(user.uid, { emailVerified: true });
    return { created: false };
  } catch (e: unknown) {
    if ((e as { code?: string })?.code === "auth/user-not-found") {
      await adminAuth.createUser({ email, password, emailVerified: true });
      return { created: true };
    }
    throw e;
  }
}

/** The login's uid for an email, or null when there's no such login. */
export async function loginUidForEmail(email: string): Promise<string | null> {
  try {
    return (await adminAuth.getUserByEmail(email)).uid;
  } catch (e: unknown) {
    if ((e as { code?: string })?.code === "auth/user-not-found") return null;
    throw e;
  }
}

/** Remove every second factor from a login. */
export async function removeSecondFactors(uid: string): Promise<void> {
  await adminAuth.updateUser(uid, { multiFactor: { enrolledFactors: null } });
}

/** Stop a login's sessions renewing. Tokens already issued last up to an hour. */
export async function revokeSessions(uid: string): Promise<void> {
  await adminAuth.revokeRefreshTokens(uid);
}

/**
 * Provision a BRAND-NEW Firebase Auth account with a password. The caller decides
 * whether the email counts as verified. Returns the new uid. Throws
 * `auth/email-already-exists` if the email is taken — callers surface that as a
 * conflict rather than ever touching an existing account's password. This is how
 * an admin creates a login for someone else (e.g. a charity owner).
 */
export async function createUserWithPassword(
  email: string,
  password: string,
  displayName: string,
  emailVerified: boolean
): Promise<string> {
  const user = await adminAuth.createUser({
    email,
    password,
    emailVerified,
    displayName,
  });
  return user.uid;
}
