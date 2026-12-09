// Seed a fresh database with the app's demo dataset (mirrors
// ksi-app/public/api-snapshot and the admin console seed) so a live backend has
// the same starting point. Idempotent: re-running leaves existing rows alone.
import { pool, query } from "../db.js";

const CHARITIES = [
  { id: "24a7ad97-50d4-4672-b498-3bd7023c0601", name: "Kingdom Seed International", country: "US", type: "Relief / missions" },
  { id: "c0b6deef-32e9-43cb-b7ea-e50fa55d05c6", name: "Demo Ministry", country: "US", type: "General / demo" },
];

const CAMPAIGNS = [
  { charity: "24a7ad97-50d4-4672-b498-3bd7023c0601", title: "Clean water wells", goal: 500000, raised: 20000, currency: "USD" },
  { charity: "c0b6deef-32e9-43cb-b7ea-e50fa55d05c6", title: "Food packs for the camp", goal: 100000, raised: 25000, currency: "USD" },
];

const USERS = [
  { uid: "seed:u_river", handle: "river", name: "Living River Church", role: "charity_admin", verified: true },
  { uid: "seed:u_samuel", handle: "samuel", name: "Samuel Adeyemi", role: "user", verified: false },
  { uid: "seed:u_joy", handle: "joy", name: "Joy Waters", role: "user", verified: false },
  { uid: "seed:u_grace", handle: "grace", name: "Grace Okafor", role: "user", verified: false },
  { uid: "seed:u_demo", handle: "demo", name: "Demo User", role: "user", verified: false },
  { uid: "seed:u_hope", handle: "hope", name: "Hope Mission", role: "charity_admin", verified: true },
];

async function main() {
  for (const c of CHARITIES) {
    await query(
      `insert into charities (id, name, country, type, status, charges_enabled, payouts_enabled, verified_at)
         values ($1,$2,$3,$4,'approved',true,true,now())
       on conflict (id) do nothing`,
      [c.id, c.name, c.country, c.type]
    );
  }
  for (const c of CAMPAIGNS) {
    await query(
      `insert into campaigns (charity_id, title, goal_cents, raised_cents, currency, status)
         select $1,$2,$3,$4,$5,'active'
         where not exists (select 1 from campaigns where charity_id = $1 and title = $2)`,
      [c.charity, c.title, c.goal, c.raised, c.currency]
    );
  }
  for (const u of USERS) {
    await query(
      `insert into users (firebase_uid, handle, name, email, role, verified)
         values ($1,$2,$3,$4,$5,$6)
       on conflict (firebase_uid) do nothing`,
      [u.uid, u.handle, u.name, `${u.handle}@ksi.test`, u.role, u.verified]
    );
  }
  console.log("[seed] done — charities, campaigns and demo users ensured");
}

main()
  .catch((e) => {
    console.error("[seed] failed:", e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
