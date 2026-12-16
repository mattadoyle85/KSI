# Local admin user-manager

A tiny, offline web UI for managing KSI admin logins **right now** — before any
password-reset email/SMS flow exists, and without deploying the backend.

It runs entirely on your machine using the Firebase **service-account** key, talks
straight to Firebase Auth via the Admin SDK, and lets you:

- see every Firebase Auth user (and whether they have a password set),
- set/replace the password on any account,
- create a new login (email + password),

…with the account marked **email-verified** so the person can sign in immediately.
Nothing is emailed or texted.

## Run it

Get a service-account key: Firebase console → **Project settings → Service
accounts → Generate new private key** (downloads a JSON file). Then:

```bash
cd backend/server

# Option A — point at the downloaded JSON:
GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccount.json npm run admin:ui

# Option B — reuse the same values you put into Render:
FIREBASE_PROJECT_ID=ksi-app-6ed14 \
FIREBASE_CLIENT_EMAIL=...@...gserviceaccount.com \
FIREBASE_PRIVATE_KEY='-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n' \
  npm run admin:ui
```

Open **http://127.0.0.1:4600**, do what you need, then stop it with `Ctrl-C`.

## Notes

- Binds to `127.0.0.1` only. It has no login of its own — holding the
  service-account key is the gate. Don't expose it to the network.
- The key is a secret: keep it out of git/chat/email, and delete the downloaded
  JSON when you're done (or keep it in your password manager).
- `ADMIN_UI_PORT` overrides the port (default `4600`).
- This is the same thing the in-console **Set password** button (PR #97) does —
  this just works today, without the backend being deployed.
