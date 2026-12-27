# Kingdom Seed (KSI): how work is organised

The live backend is `backend/server` in this repo. The separate `ksi-backend`
repo is an older version: leave it alone.

## Pods

| Pod | Owns |
|---|---|
| Accounts & Sign-in | `app/(auth)`, `app/settings`, `app/profile`, `src/features/{settings,profile}`, `src/lib/{auth,firebase*,providers*,authErrors}`, `backend/server/src/{auth,firebase}.ts`, `backend/server/src/routes/me.ts` |
| Social & Feed | `app/(tabs)`, `app/{create,comments,p,story,u,messages}`, `app/activity.tsx`, `src/features/{feed,create,comments,stories,social,messages,discover,activity}`, `backend/server/src/routes/{posts,discover,conversations,notifications,media}.ts` |
| Live | `app/{live,vod}`, `src/features/live`, `backend/server/src/routes/{streams,cloudflareWebhook}.ts` |
| Giving & Charities (money) | `app/{give,campaign,charity,organisations,connect}`, `src/features/{give,organisations,connect}`, `backend/server/src/routes/{giving,payments,payouts,withdrawals,connect,charities,campaigns,webhooks}.ts` |
| Admin | `admin/`, `backend/server/src/routes/admin.ts` |
| Shared | Everything not listed above, including `src/components`, `src/theme`, `src/lib/env.ts`, `backend/schema.sql`, `app.config.ts` |

Changing anything in Shared, or in another pod, needs Matt's OK first.

## Release

- Pull requests go into `main`.
- The release agent may merge reviewed, everyday changes into `main`.
- These are never merged without Matt's OK: anything that handles money,
  sign-in or admin access, database changes, Firestore rules, secrets, and app
  store builds.
- Merging a change under `backend/server` publishes it straight away: Render
  deploys the live backend from `main`. Those changes wait for Matt's OK too.
- The website (`gh-pages`), the admin area and the Firestore rules are published
  by hand as separate steps. Merging to `main` does not publish them.
