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
