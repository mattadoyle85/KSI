// Express auth middleware. requireAuth verifies the Firebase ID token, upserts
// a row in `users` keyed by firebase_uid, and attaches the DB user to req.
import type { Request, Response, NextFunction } from "express";
import { verifyIdToken } from "./firebase.js";
import { query } from "./db.js";
import { env } from "./env.js";

export type AuthUser = {
  id: string;
  firebase_uid: string;
  handle: string;
  name: string;
  email: string | null;
  role: "user" | "charity_admin" | "moderator" | "admin";
  status: "active" | "suspended" | "pending";
  verified: boolean;
};

// Augment Express' Request with the resolved user.
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
      firebaseEmailVerified?: boolean;
    }
  }
}

function bearer(req: Request): string | null {
  const h = req.header("authorization") ?? req.header("Authorization");
  if (!h?.startsWith("Bearer ")) return null;
  return h.slice("Bearer ".length).trim() || null;
}

// Derive a unique-ish handle from email/name; collisions get a short suffix.
export function baseHandle(email: string | null, name: string | null, uid: string): string {
  const seed = (email?.split("@")[0] || name || uid).toLowerCase().replace(/[^a-z0-9_]/g, "");
  return seed.slice(0, 20) || `u${uid.slice(0, 8)}`;
}

/**
 * Find the user by firebase_uid, inserting on first sign-in. Founders in
 * ADMIN_EMAILS are promoted to role 'admin'.
 */
async function upsertUser(decoded: {
  uid: string;
  email?: string;
  name?: string;
}): Promise<AuthUser> {
  const email = decoded.email ?? null;
  const isFounder = !!email && env.adminEmails.includes(email.toLowerCase());

  const existing = await query<AuthUser>(
    `select id, firebase_uid, handle, name, email, role, status, verified
       from users where firebase_uid = $1`,
    [decoded.uid]
  );
  if (existing.rowCount && existing.rows[0]) {
    const u = existing.rows[0];
    // Keep founders at admin even if the row was created as a plain user.
    if (isFounder && u.role !== "admin") {
      const bumped = await query<AuthUser>(
        `update users set role = 'admin' where id = $1
           returning id, firebase_uid, handle, name, email, role, status, verified`,
        [u.id]
      );
      return bumped.rows[0]!;
    }
    return u;
  }

  // Insert, retrying the handle once on unique collision.
  const name = decoded.name ?? (email ? email.split("@")[0] : "Member");
  const role = isFounder ? "admin" : "user";
  for (let attempt = 0; attempt < 2; attempt++) {
    const handle =
      baseHandle(email, decoded.name ?? null, decoded.uid) +
      (attempt === 0 ? "" : Math.floor(Math.random() * 10000).toString());
    try {
      const inserted = await query<AuthUser>(
        `insert into users (firebase_uid, handle, name, email, role, verified)
           values ($1, $2, $3, $4, $5, $6)
           returning id, firebase_uid, handle, name, email, role, status, verified`,
        [decoded.uid, handle, name, email, role, isFounder]
      );
      return inserted.rows[0]!;
    } catch (e: any) {
      if (e?.code === "23505" && attempt === 0) continue; // unique_violation → retry
      throw e;
    }
  }
  throw new Error("could not create user");
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = bearer(req);
  if (!token) return res.status(401).json({ error: "missing bearer token" });
  try {
    const decoded = await verifyIdToken(token);
    req.firebaseEmailVerified = decoded.email_verified === true;
    req.user = await upsertUser({ uid: decoded.uid, email: decoded.email, name: decoded.name });
    if (req.user.status === "suspended") {
      return res.status(403).json({ error: "account suspended" });
    }
    next();
  } catch {
    return res.status(401).json({ error: "invalid or expired token" });
  }
}

/** Gate for admin/moderation routes — must be signed in AND role admin/moderator. */
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const u = req.user;
  if (!u) return res.status(401).json({ error: "not authenticated" });
  if (u.role !== "admin" && u.role !== "moderator") {
    return res.status(403).json({ error: "admin access required" });
  }
  next();
}
