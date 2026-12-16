// Resolve (or lazily create) the Stripe Customer for a KSI user. Saved cards and
// reusable payment methods live on this *platform* Customer. Donations are
// destination charges on the platform account (money is routed to the charity's
// connected account at charge time), so a card saved on this Customer can be
// reused for future gifts to any charity.
import { stripe } from "./stripe.js";
import { query } from "./db.js";
import { HttpError } from "./http.js";

type Row = { stripe_customer_id: string | null; email: string | null; name: string };

/** The user's Stripe Customer id, creating and persisting one on first use. */
export async function getOrCreateStripeCustomer(userId: string): Promise<string> {
  const r = await query<Row>(`select stripe_customer_id, email, name from users where id = $1`, [userId]);
  if (!r.rowCount) throw new HttpError(404, "user not found");
  const row = r.rows[0]!;
  if (row.stripe_customer_id) return row.stripe_customer_id;

  const customer = await stripe.customers.create({
    email: row.email ?? undefined,
    name: row.name,
    metadata: { ksiUserId: userId },
  });
  await query(`update users set stripe_customer_id = $1 where id = $2`, [customer.id, userId]);
  return customer.id;
}
