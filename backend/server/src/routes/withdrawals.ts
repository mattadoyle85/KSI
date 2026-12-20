// Charity-facing payouts: withdrawable balance, withdrawal history, and
// requesting a payout. A request lands as a 'pending' withdrawal that a
// platform admin approves via /withdrawals/admin/* (in admin.ts); the Stripe
// transfer itself is a deliberate follow-up (see that approve handler).
//
// Balance model: donations credit ledger_entries on payment success (see the
// webhook); withdrawals are NOT debited from the ledger, so the withdrawable
// balance is (sum of ledger credits) minus (withdrawals not rejected).
import { Router } from "express";
import { query } from "../db.js";
import { requireAuth } from "../auth.js";
import { asyncHandler, HttpError } from "../http.js";
import { primaryCharityForUser } from "../lib/charityMembership.js";

export const withdrawalsRouter = Router();

// Resolve the charity the caller OWNS, for the money-path (payout) routes.
// Returns null when the user runs no charity (soft empty state); throws 403
// when the user is linked but only as a member.
async function ownerCharity(userId: string): Promise<string | null> {
  const primary = await primaryCharityForUser(userId);
  if (!primary) return null;
  if (primary.role !== "owner") {
    throw new HttpError(403, "only the organization's owner can manage payouts");
  }
  return primary.charityId;
}

// Floor so a request is worth an admin's time / a real payout.
const MIN_WITHDRAWAL_CENTS = 100;

async function availableBalance(charityId: string): Promise<{ cents: number; currency: string }> {
  const r = await query<{ credited: string; withdrawn: string; ledger_ccy: string | null; camp_ccy: string | null }>(
    `select
        coalesce((select sum(amount_cents) from ledger_entries where charity_id = $1), 0) as credited,
        coalesce((select sum(amount_cents) from withdrawals
                   where charity_id = $1 and status <> 'rejected'), 0) as withdrawn,
        (select currency from ledger_entries where charity_id = $1 order by created_at desc limit 1) as ledger_ccy,
        (select currency from campaigns where charity_id = $1 order by created_at desc limit 1) as camp_ccy`,
    [charityId]
  );
  const row = r.rows[0]!;
  return {
    cents: Number(row.credited) - Number(row.withdrawn),
    currency: row.ledger_ccy ?? row.camp_ccy ?? "USD",
  };
}

// GET /withdrawals/balance — withdrawable balance for the caller's charity.
withdrawalsRouter.get(
  "/withdrawals/balance",
  requireAuth,
  asyncHandler(async (req, res) => {
    const charityId = await ownerCharity(req.user!.id);
    if (!charityId) {
      res.json({ balance: 0, currency: "USD" });
      return;
    }
    const { cents, currency } = await availableBalance(charityId);
    res.json({ balance: cents / 100, currency });
  })
);

// GET /withdrawals — the caller's charity's withdrawal history, newest first.
withdrawalsRouter.get(
  "/withdrawals",
  requireAuth,
  asyncHandler(async (req, res) => {
    const charityId = await ownerCharity(req.user!.id);
    if (!charityId) {
      res.json([]);
      return;
    }
    const r = await query<{ id: string; amount_cents: string; currency: string; status: string; created_at: Date }>(
      `select id, amount_cents, currency, status, created_at
         from withdrawals where charity_id = $1 order by created_at desc`,
      [charityId]
    );
    res.json(
      r.rows.map((w) => ({
        id: w.id,
        amount: Number(w.amount_cents) / 100,
        currency: w.currency,
        status: w.status,
        createdAt: w.created_at,
      }))
    );
  })
);

// POST /withdrawals/request  { amountCents } — request a payout (pending approval).
withdrawalsRouter.post(
  "/withdrawals/request",
  requireAuth,
  asyncHandler(async (req, res) => {
    const charityId = await ownerCharity(req.user!.id);
    if (!charityId) throw new HttpError(403, "no charity to withdraw from");

    const amountCents = Math.round(Number((req.body ?? {}).amountCents));
    if (!Number.isFinite(amountCents) || amountCents < MIN_WITHDRAWAL_CENTS) {
      throw new HttpError(400, "amount is below the minimum withdrawal");
    }

    const { cents: available, currency } = await availableBalance(charityId);
    if (amountCents > available) throw new HttpError(400, "amount exceeds the available balance");

    // Re-check the balance inside the insert so two concurrent requests can't
    // both pass the read above and overdraw.
    const ins = await query<{ id: string; status: string; created_at: Date }>(
      `insert into withdrawals (charity_id, amount_cents, currency, status)
         select $1, $2::bigint, $3, 'pending'
          where (
            coalesce((select sum(amount_cents) from ledger_entries where charity_id = $1), 0)
            - coalesce((select sum(amount_cents) from withdrawals
                         where charity_id = $1 and status <> 'rejected'), 0)
          ) >= $2::bigint
         returning id, status, created_at`,
      [charityId, amountCents, currency]
    );
    if (!ins.rowCount) throw new HttpError(400, "amount exceeds the available balance");

    const w = ins.rows[0]!;
    res.status(201).json({
      id: w.id,
      amount: amountCents / 100,
      currency,
      status: w.status,
      createdAt: w.created_at,
    });
  })
);
