// Firebase Admin — verifies the ID tokens the app sends as `Authorization:
// Bearer <token>`. Uses a service account from env (never a JSON file on disk).
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getAuth, type DecodedIdToken } from "firebase-admin/auth";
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

/**
 * Set (or create) the password for a Firebase Auth user by email, and mark the
 * email verified so they can sign in immediately. Lets an admin provision admin
 * logins directly while there's no password-reset-email flow set up.
 * Returns whether a brand-new account was created.
 */
export async function setPasswordForEmail(
  email: string,
  password: string
): Promise<{ created: boolean }> {
  try {
    const user = await adminAuth.getUserByEmail(email);
    await adminAuth.updateUser(user.uid, { password, emailVerified: true });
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
 * Provision a BRAND-NEW Firebase Auth account with a password (email marked
 * verified so they can sign in at once). Returns the new uid. Throws
 * `auth/email-already-exists` if the email is taken — callers surface that as a
 * conflict rather than ever touching an existing account's password. This is how
 * an admin creates a login for someone else (e.g. a charity owner).
 */
export async function createUserWithPassword(
  email: string,
  password: string,
  displayName?: string
): Promise<string> {
  const user = await adminAuth.createUser({
    email,
    password,
    emailVerified: true,
    ...(displayName ? { displayName } : {}),
  });
  return user.uid;
}
