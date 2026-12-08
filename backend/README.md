# KSI backend — local dev kit

Everything backend-related that can be built **without a live server**, so the
app and admin can develop against a real API now and the production server
(Phase 2) has a spec to implement.

| File | What it is |
|---|---|
| [`openapi.yaml`](openapi.yaml) | The API contract — the paths/shapes the client speaks. The source of truth for whoever builds the real server. |
| [`schema.sql`](schema.sql) | PostgreSQL schema (core tables) from the data model. Money is integer cents; timestamps UTC. |
| [`mock/`](mock) | A runnable, in-memory mock of the API (Node + Express). Implements the contract so the app/admin work locally. |

> This is **not** the production backend — that's Phase 2 (Kotlin/Spring or Node, under KSI ownership, see `../BACKEND_PLAN.md` §1 and §14). The mock is a dev stand-in; the schema + OpenAPI are the design the real server implements.

## Run the mock

```bash
cd backend/mock
npm install
npm run dev        # http://localhost:4000  (set PORT to change)
curl localhost:4000/health
```

- Data is **in-memory** and resets on restart.
- **Auth is permissive** in dev: any `Bearer` token (or none) resolves to the demo user. Writes (likes, comments, posts, stories, follows, donations) persist in memory until restart.
- `POST /auth/dev-login` returns a dev token + the demo user.

## Point the app / admin at it

The Expo app reads `EXPO_PUBLIC_API_URL`. To develop against the mock instead of the baked snapshot:

```bash
# in ksi-app/.env.local
EXPO_PUBLIC_API_URL=http://localhost:4000
# remove EXPO_PUBLIC_STATIC_DATA and EXPO_PUBLIC_DEMO for real API mode
```

> The app currently signs in through Firebase; wiring its auth to the mock's `dev-login` (so it runs end-to-end without Firebase) is the one remaining bridge — a small app change, separate from this kit.

The admin console (`../admin`) uses sample data today; switch its data layer to `fetch('http://localhost:4000/admin/...')` to drive it from the mock.

## What the mock covers

Users/profiles/follow/block · feed · stories (create/view) · posts (create/delete/like/save/share) · comments · notifications · search · clips · campaigns + donations · charities · reports · admin (overview/users/organizations/posts + approve/reject/moderate). See `openapi.yaml` for the full list.

## Next (the server, this week)

1. Pick the stack (Kotlin/Spring recommended; Node/Nest alternative) — see `../BACKEND_PLAN.md`.
2. Stand up Postgres from `schema.sql`; implement `openapi.yaml`; verify Firebase token auth.
3. Swap the app's `EXPO_PUBLIC_API_URL` to the staging server — needs the ownership + DNS decisions (`../BACKEND_PLAN.md` §14).
