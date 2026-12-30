// Express auth middleware. requireAuth verifies the Firebase ID token, upserts
// a row in `users` keyed by firebase_uid, and attaches the DB user to req.
import type { Request, Response, NextFunction } from "express";
import { isEndedSession, verifyIdToken, verifyLiveIdToken } from "./firebase.js";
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
      /** The token or the stored row has an ADMIN_EMAILS address, unproven by this sign-in. */
      adminEmailUnverified?: boolean;
      /** The ADMIN_EMAILS address this sign-in proved it owns; unset for everyone else. */
      founderEmail?: string;
      /** This sign-in used a second factor. */
      secondFactor?: boolean;
      /** An admin or moderator held back only for want of a second factor. */
      adminSecondFactorMissing?: boolean;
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
 * Where a sign-in stands against ADMIN_EMAILS. Anyone can register an address
 * they don't own, so only a verified one counts as a founder.
 */
export function founderStatus(
  email: string | null | undefined,
  emailVerified: boolean,
  adminEmails: string[] = env.adminEmails
): "none" | "unverified" | "verified" {
  if (!email || !adminEmails.includes(email.toLowerCase())) return "none";
  return emailVerified ? "verified" : "unverified";
}

/** The same user without platform powers. In memory only; the row is untouched. */
export function withoutAdminPower(u: AuthUser): AuthUser {
  return u.role === "admin" || u.role === "moderator" ? { ...u, role: "user" } : u;
}

/**
 * Find the user by firebase_uid, inserting on first sign-in. Founders in
 * ADMIN_EMAILS with a verified email are promoted to role 'admin'.
 */
async function upsertUser(decoded: {
  uid: string;
  email?: string;
  name?: string;
  isFounder: boolean;
}): Promise<AuthUser> {
  const email = decoded.email ?? null;
  const { isFounder } = decoded;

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
    const founder = founderStatus(decoded.email, req.firebaseEmailVerified);
    const user = await upsertUser({
      uid: decoded.uid,
      email: decoded.email,
      name: decoded.name,
      isFounder: founder === "verified",
    });
    // Firebase documents only "phone" here. The exact value for an authenticator
    // app (TOTP) is still to be confirmed, so any non-empty value counts.
    const factor: unknown = decoded.firebase?.sign_in_second_factor;
    req.secondFactor = typeof factor === "string" && factor !== "";
    req.founderEmail = founder === "verified" ? decoded.email : undefined;
    // Downgraded here so every role check downstream is covered, even when the
    // row already says admin. The stored email counts too: a login's email can be
    // changed in Firebase, and the row keeps the founder address it was made with.
    req.adminEmailUnverified = founder !== "verified" &&
      (founder === "unverified" || founderStatus(user.email, false) === "unverified");
    req.adminSecondFactorMissing =
      env.adminSecondStepRequired &&
      !req.secondFactor &&
      !req.adminEmailUnverified &&
      (user.role === "admin" || user.role === "moderator");
    req.user =
      req.adminEmailUnverified || req.adminSecondFactorMissing ? withoutAdminPower(user) : user;
    if (req.user.status === "suspended") {
      return res.status(403).json({ error: "account suspended" });
    }
    next();
  } catch {
    return res.status(401).json({ error: "invalid or expired token" });
  }
}

export const SECOND_FACTOR_REQUIRED = {
  error:
    "Admin access needs your authenticator code. Sign in again with it, or set it up in the admin console.",
  code: "second_factor_required",
};

/**
 * Admins and moderators, including one held back for want of a second factor.
 * Only for telling them so; anything with admin power uses requireAdmin.
 */
export function requireAdminAccount(req: Request, res: Response, next: NextFunction) {
  const u = req.user;
  if (!u) return res.status(401).json({ error: "not authenticated" });
  if (req.adminEmailUnverified) {
    return res.status(403).json({
      error: "Verify your email address to use admin access, then sign in again.",
      code: "email_unverified",
    });
  }
  if (u.role !== "admin" && u.role !== "moderator" && !req.adminSecondFactorMissing) {
    return res.status(403).json({ error: "admin access required" });
  }
  next();
}

/** Gate for admin/moderation routes — must be signed in AND role admin/moderator. */
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.adminSecondFactorMissing) return res.status(403).json(SECOND_FACTOR_REQUIRED);
  return requireAdminAccount(req, res, next);
}

/**
 * Used after requireAuth on the most sensitive routes: also refuses a session
 * that was signed out elsewhere, which requireAuth accepts for up to an hour.
 */
export async function requireLiveSession(req: Request, res: Response, next: NextFunction) {
  try {
    await verifyLiveIdToken(bearer(req) ?? "");
    next();
  } catch (e) {
    if (!isEndedSession(e)) return next(e); // Firebase trouble, not a bad session
    return res.status(401).json({ error: "Your session has ended. Sign in again." });
  }
}

/** Stricter gate, used after requireAdmin: role admin only, not moderator. */
export function requireFullAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ error: "full admin access required" });
  }
  next();
}
