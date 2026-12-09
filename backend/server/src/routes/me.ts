// Current-user + public profile endpoints.
import { Router } from "express";
import { query } from "../db.js";
import { requireAuth } from "../auth.js";
import { asyncHandler, HttpError } from "../http.js";

export const meRouter = Router();

// GET /users/me — the signed-in user (upserted by requireAuth).
meRouter.get(
  "/users/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const u = req.user!;
    res.json({
      id: u.id,
      handle: u.handle,
      name: u.name,
      email: u.email,
      role: u.role,
      verified: u.verified,
      emailVerified: req.firebaseEmailVerified === true,
    });
  })
);

// GET /users/:id — public profile.
meRouter.get(
  "/users/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const r = await query(
      `select id, handle, name, bio, interests, verified, created_at
         from users where id = $1 and status <> 'suspended'`,
      [req.params.id]
    );
    if (!r.rowCount) throw new HttpError(404, "user not found");
    res.json(r.rows[0]);
  })
);
