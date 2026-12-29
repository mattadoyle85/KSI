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

  // Map seed-user handles -> ids for the social content below.
  const rows = (await query<{ id: string; handle: string }>(`select id, handle from users where firebase_uid like 'seed:%'`)).rows;
  const uid: Record<string, string> = Object.fromEntries(rows.map((r) => [r.handle, r.id]));

  // Follows (so the "followed" feed and follower counts aren't empty).
  const FOLLOWS: [string, string][] = [["demo", "river"], ["demo", "samuel"], ["demo", "joy"], ["joy", "river"], ["samuel", "river"]];
  for (const [f, t] of FOLLOWS) {
    if (uid[f] && uid[t]) await query(`insert into follows (follower_id, followee_id) values ($1,$2) on conflict do nothing`, [uid[f], uid[t]]);
  }

  // Text posts for the feed (caption-only; media is uploaded separately).
  const POSTS = [
    { by: "river", caption: "Sunday service starts in 30 minutes — join us online! 🙌", likes: 42, comments: 5 },
    { by: "samuel", caption: "Grateful for everyone who helped at the water project this week. 💧", likes: 28, comments: 3 },
    { by: "joy", caption: "“She opens her arms to the poor.” — Proverbs 31:20", likes: 63, comments: 8 },
    { by: "grace", caption: "Food packs going out to the camp today. Thank you for giving. ❤️", likes: 19, comments: 2 },
  ];
  for (const p of POSTS) {
    if (!uid[p.by]) continue;
    const dup = await query(`select 1 from posts where author_id = $1 and caption = $2`, [uid[p.by], p.caption]);
    if (dup.rowCount) continue;
    await query(
      `insert into posts (author_id, caption, visibility, like_count, comment_count) values ($1,$2,'public',$3,$4)`,
      [uid[p.by], p.caption, p.likes, p.comments]
    );
  }

  // Real engagement on one post so like/comment state (not just counters) works.
  const joyPost = (await query<{ id: string }>(`select id from posts where author_id = $1 order by created_at desc limit 1`, [uid.joy])).rows[0];
  if (joyPost) {
    if (uid.samuel) {
      const c = await query(`select 1 from comments where post_id = $1 and author_id = $2`, [joyPost.id, uid.samuel]);
      if (!c.rowCount) await query(`insert into comments (post_id, author_id, body) values ($1,$2,$3)`, [joyPost.id, uid.samuel, "Amen 🙏"]);
    }
    if (uid.demo) {
      const liked = await query(`select 1 from reactions where user_id = $1 and post_id = $2 and comment_id is null and type = 'like'`, [uid.demo, joyPost.id]);
      if (!liked.rowCount) await query(`insert into reactions (user_id, post_id, type) values ($1,$2,'like')`, [uid.demo, joyPost.id]);
    }
  }

  // Text stories (24h) so the rail has active rings.
  const STORIES: { by: string; text: string; bg: [string, string]; color: string }[] = [
    { by: "river", text: "Worship tonight at 7 🙏", bg: ["#1f6f54", "#0a1410"], color: "#ffffff" },
    { by: "joy", text: "Thank you for 10,000 meals! ❤️", bg: ["#d9b44a", "#7d5f12"], color: "#0a1410" },
  ];
  for (const s of STORIES) {
    if (!uid[s.by]) continue;
    const active = await query(`select 1 from stories where author_id = $1 and expires_at > now()`, [uid[s.by]]);
    if (active.rowCount) continue;
    const st = (await query<{ id: string }>(`insert into stories (author_id, expires_at) values ($1, now() + interval '24 hours') returning id`, [uid[s.by]])).rows[0];
    await query(
      `insert into story_frames (story_id, ordinal, kind, bg_gradient, text, text_color) values ($1,0,'text',$2,$3,$4)`,
      [st.id, s.bg, s.text, s.color]
    );
  }

  // A DM thread for the inbox (demo ⇄ samuel).
  if (uid.demo && uid.samuel) {
    const existing = (
      await query<{ id: string }>(
        `select c.id from conversations c
           join conversation_participants a on a.conversation_id = c.id and a.user_id = $1
           join conversation_participants b on b.conversation_id = c.id and b.user_id = $2
          limit 1`,
        [uid.demo, uid.samuel]
      )
    ).rows[0];
    if (!existing) {
      const conv = (await query<{ id: string }>(`insert into conversations default values returning id`)).rows[0];
      await query(`insert into conversation_participants (conversation_id, user_id) values ($1,$2),($1,$3)`, [conv.id, uid.demo, uid.samuel]);
      await query(`insert into dm_messages (conversation_id, sender_id, body) values ($1,$2,$3)`, [conv.id, uid.samuel, "Hey! So glad you joined KSI 🙌"]);
      await query(`insert into dm_messages (conversation_id, sender_id, body) values ($1,$2,$3)`, [conv.id, uid.samuel, "Let me know if you want to help with the next water project."]);
    }
  }

  // Notifications for the demo user.
  const NOTIFS: { type: string; actor: string; target: string | null }[] = [
    { type: "follow", actor: "samuel", target: null },
    { type: "like", actor: "joy", target: joyPost ? `post:${joyPost.id}` : null },
  ];
  for (const n of NOTIFS) {
    if (!uid.demo || !uid[n.actor]) continue;
    const g = await query(
      `select 1 from notifications where user_id = $1 and type = $2 and actor_id = $3 and target is not distinct from $4`,
      [uid.demo, n.type, uid[n.actor], n.target]
    );
    if (!g.rowCount) await query(`insert into notifications (user_id, type, actor_id, target) values ($1,$2,$3,$4)`, [uid.demo, n.type, uid[n.actor], n.target]);
  }

  // A live room (hosted by the church) with a couple of chat messages. Seed it
  // with a public demo HLS source so the live room actually plays video out of
  // the box (no Cloudflare account needed to try the feature) — the real deploy
  // overwrites playback_url with the provider's live manifest when a host goes
  // live. (The Discover preview tile still shows a placeholder: a still thumbnail
  // can only be derived from a Cloudflare Stream URL, not an arbitrary manifest.)
  const DEMO_PLAYBACK_URL = "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8";
  if (uid.river) {
    let stream = (await query<{ id: string }>(`select id from streams where host_id = $1 and title = $2 and status = 'live'`, [uid.river, "Sunday Morning Worship"])).rows[0];
    if (!stream) {
      stream = (await query<{ id: string }>(`insert into streams (host_id, title, status, playback_url) values ($1,$2,'live',$3) returning id`, [uid.river, "Sunday Morning Worship", DEMO_PLAYBACK_URL])).rows[0];
      const chat: [string, string][] = [["samuel", "Good morning from Nairobi! 🙌"], ["joy", "Praying for everyone watching ❤️"]];
      for (const [h, body] of chat) {
        if (uid[h]) await query(`insert into stream_messages (stream_id, author_id, kind, body) values ($1,$2,'message',$3)`, [stream.id, uid[h], body]);
      }
    } else {
      // Backfill an existing demo stream that was seeded before it had a source,
      // but never clobber a real provider URL.
      await query(`update streams set playback_url = $2 where id = $1 and playback_url is null`, [stream.id, DEMO_PLAYBACK_URL]);
    }
  }

  console.log("[seed] done — charities, campaigns, users, posts, stories, DMs, notifications and a live room ensured");
}

main()
  .catch((e) => {
    console.error("[seed] failed:", e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
