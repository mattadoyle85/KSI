// Local admin user-manager — a tiny offline UI for setting KSI admin passwords
// while there's no password-reset email/SMS flow yet. Runs ENTIRELY on your
// machine with the Firebase service-account key; nothing is deployed, nothing
// is emailed. It can see every Firebase Auth user, set/replace any password,
// and create new logins (marked email-verified so they can sign in at once).
//
// Run it:
//   # Option A — point at a downloaded service-account JSON:
//   GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccount.json \
//     node backend/server/scripts/admin-ui/server.mjs
//
//   # Option B — reuse the same values you put in Render:
//   FIREBASE_PROJECT_ID=ksi-app-6ed14 \
//   FIREBASE_CLIENT_EMAIL=...@...gserviceaccount.com \
//   FIREBASE_PRIVATE_KEY='-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n' \
//     node backend/server/scripts/admin-ui/server.mjs
//
// Then open http://127.0.0.1:4600 . Download a key at:
//   Firebase console -> Project settings -> Service accounts -> Generate new private key.
//
// The server binds to localhost only and has no login of its own — holding the
// service-account key is the gate. Stop it with Ctrl-C when you're done.
import http from "node:http";
import { initializeApp, cert, applicationDefault, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const PORT = Number(process.env.ADMIN_UI_PORT || 4600);
const MIN_PASSWORD = 8;

function initAdmin() {
  if (getApps().length) return;
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    initializeApp({ credential: applicationDefault() });
    return;
  }
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || "").replace(/\\n/g, "\n");
  if (projectId && clientEmail && privateKey) {
    initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
    return;
  }
  throw new Error(
    "No Firebase credentials. Set GOOGLE_APPLICATION_CREDENTIALS to a service-account " +
      "JSON path, or set FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY."
  );
}

function sendJson(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, { "content-type": "application/json", "content-length": Buffer.byteLength(data) });
  res.end(data);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (c) => {
      raw += c;
      if (raw.length > 1_000_000) req.destroy();
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

async function listUsers() {
  const out = [];
  let pageToken;
  do {
    const page = await getAuth().listUsers(1000, pageToken);
    for (const u of page.users) {
      out.push({
        uid: u.uid,
        email: u.email || "(no email)",
        emailVerified: u.emailVerified,
        disabled: u.disabled,
        hasPassword: (u.providerData || []).some((p) => p.providerId === "password"),
        providers: (u.providerData || []).map((p) => p.providerId),
        lastSignIn: u.metadata?.lastSignInTime || null,
      });
    }
    pageToken = page.pageToken;
  } while (pageToken);
  out.sort((a, b) => a.email.localeCompare(b.email));
  return out;
}

async function setPassword(email, password) {
  const clean = String(email || "").trim().toLowerCase();
  if (!clean) throw new Error("email is required");
  if (String(password || "").length < MIN_PASSWORD) {
    throw new Error(`password must be at least ${MIN_PASSWORD} characters`);
  }
  try {
    const user = await getAuth().getUserByEmail(clean);
    await getAuth().updateUser(user.uid, { password, emailVerified: true });
    return { created: false, email: clean };
  } catch (e) {
    if (e?.code === "auth/user-not-found") {
      await getAuth().createUser({ email: clean, password, emailVerified: true });
      return { created: true, email: clean };
    }
    throw e;
  }
}

const PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>KSI admin — users</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #0d0d0d; color: #e7e7e7; font: 15px/1.5 -apple-system, system-ui, sans-serif; }
  .wrap { max-width: 760px; margin: 0 auto; padding: 28px 20px 64px; }
  h1 { font-size: 20px; font-weight: 600; margin: 0 0 4px; }
  .sub { color: #8a8a8a; font-size: 13px; margin: 0 0 24px; }
  .card { border: 1px solid #262626; border-radius: 14px; padding: 18px; margin-bottom: 20px; background: #121212; }
  .card h2 { font-size: 15px; font-weight: 600; margin: 0 0 12px; display: flex; align-items: center; gap: 8px; }
  label { display: block; font-size: 12px; color: #9a9a9a; margin: 10px 0 4px; }
  input { width: 100%; height: 38px; padding: 0 12px; border-radius: 9px; border: 1px solid #333; background: #1a1a1a; color: #fff; font-size: 14px; }
  input:focus { outline: none; border-color: #3b82f6; }
  button { height: 38px; padding: 0 16px; border-radius: 9px; border: 1px solid #3b82f6; background: #2563eb; color: #fff; font-size: 14px; font-weight: 500; cursor: pointer; }
  button.ghost { background: transparent; border-color: #333; color: #cfcfcf; }
  button:disabled { opacity: .55; cursor: default; }
  .row { display: flex; align-items: center; gap: 12px; padding: 12px 0; border-top: 1px solid #1f1f1f; }
  .row:first-child { border-top: none; }
  .ava { width: 34px; height: 34px; border-radius: 50%; background: #1f3d2e; color: #7ee2b8; display: flex; align-items: center; justify-content: center; font-weight: 600; font-size: 13px; flex: none; }
  .who { flex: 1; min-width: 0; }
  .who .em { font-size: 14px; }
  .who .meta { font-size: 11px; color: #7a7a7a; }
  .pill { font-size: 11px; padding: 2px 8px; border-radius: 999px; border: 1px solid #333; color: #b9b9b9; }
  .pill.warn { border-color: #6b4a16; color: #e7b765; }
  .pill.ok { border-color: #1f5137; color: #6fd8a6; }
  .inline { display: flex; gap: 8px; margin: 8px 0 2px; }
  .inline input { height: 34px; }
  .inline button { height: 34px; }
  .msg { font-size: 12px; margin-top: 6px; }
  .msg.ok { color: #5fd39a; }
  .msg.err { color: #ef6b6b; }
  .hint { font-size: 12px; color: #7a7a7a; margin-top: 8px; }
</style></head>
<body><div class="wrap">
  <h1>KSI admin — users</h1>
  <p class="sub">Local tool · sets Firebase passwords directly · nothing is emailed. Stop with Ctrl-C.</p>

  <div class="card">
    <h2>Create a login</h2>
    <label>Email</label>
    <input id="c-email" type="email" placeholder="name@example.com" autocomplete="off" />
    <label>Password (min 8)</label>
    <input id="c-pass" type="text" placeholder="choose a password" autocomplete="off" />
    <div style="margin-top:12px"><button id="c-btn">Create / set password</button></div>
    <div id="c-msg" class="msg"></div>
    <p class="hint">Works for a new email or an existing one. The account is marked verified so they can sign in right away.</p>
  </div>

  <div class="card">
    <h2>Existing users <button class="ghost" id="refresh" style="margin-left:auto">Refresh</button></h2>
    <div id="list">Loading…</div>
  </div>
</div>
<script>
const $ = (id) => document.getElementById(id);
function initials(em){ return (em||"?").slice(0,1).toUpperCase(); }
async function api(path, body){
  const r = await fetch(path, { method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify(body) });
  const d = await r.json().catch(()=>({error:"bad response"}));
  if(!r.ok) throw new Error(d.error || ("failed ("+r.status+")"));
  return d;
}
async function load(){
  $("list").textContent = "Loading…";
  try{
    const r = await fetch("/api/users"); const d = await r.json();
    if(!r.ok) throw new Error(d.error||"failed");
    if(!d.users.length){ $("list").textContent = "No users yet. Create one above."; return; }
    $("list").innerHTML = "";
    for(const u of d.users){
      const row = document.createElement("div"); row.className = "row";
      const pw = u.hasPassword ? '<span class="pill ok">password</span>' : '<span class="pill warn">no password</span>';
      const vf = u.emailVerified ? "" : ' <span class="pill warn">unverified</span>';
      row.innerHTML =
        '<div class="ava"></div>'+
        '<div class="who"><div class="em"></div>'+
        '<div class="meta">'+pw+vf+' · '+(u.providers.join(", ")||"—")+'</div>'+
        '<div class="inline" style="display:none"><input type="text" placeholder="new password (min 8)" autocomplete="off"/>'+
        '<button>Save</button></div><div class="msg"></div></div>'+
        '<button class="ghost">Set password</button>';
      row.querySelector(".ava").textContent = initials(u.email);
      row.querySelector(".em").textContent = u.email;
      const inline = row.querySelector(".inline");
      const inp = inline.querySelector("input");
      const save = inline.querySelector("button");
      const msg = row.querySelector(".who > .msg");
      row.querySelector("button.ghost").onclick = () => {
        inline.style.display = inline.style.display === "none" ? "flex" : "none";
        msg.textContent = ""; inp.value = ""; inp.focus();
      };
      const doSave = async () => {
        msg.textContent = ""; msg.className = "msg";
        if(inp.value.length < 8){ msg.textContent = "At least 8 characters."; msg.className = "msg err"; return; }
        save.disabled = true;
        try{ await api("/api/set-password", { email: u.email, password: inp.value });
          msg.textContent = "Password updated."; msg.className = "msg ok"; inp.value = ""; }
        catch(e){ msg.textContent = e.message; msg.className = "msg err"; }
        finally{ save.disabled = false; }
      };
      save.onclick = doSave;
      inp.onkeydown = (e) => { if(e.key === "Enter") doSave(); };
      $("list").appendChild(row);
    }
  }catch(e){ $("list").textContent = "Error: " + e.message; }
}
$("c-btn").onclick = async () => {
  const m = $("c-msg"); m.textContent = ""; m.className = "msg";
  const email = $("c-email").value.trim(); const pass = $("c-pass").value;
  if(!email){ m.textContent = "Enter an email."; m.className = "msg err"; return; }
  if(pass.length < 8){ m.textContent = "Password must be at least 8 characters."; m.className = "msg err"; return; }
  $("c-btn").disabled = true;
  try{ const d = await api("/api/set-password", { email, password: pass });
    m.textContent = d.created ? "Login created — they can sign in now." : "Password updated.";
    m.className = "msg ok"; $("c-pass").value = ""; load(); }
  catch(e){ m.textContent = e.message; m.className = "msg err"; }
  finally{ $("c-btn").disabled = false; }
};
$("refresh").onclick = load;
load();
</script>
</body></html>`;

initAdmin();

const handler = async (req, res) => {
  try {
    if (req.method === "GET" && (req.url === "/" || req.url === "/index.html")) {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(PAGE);
      return;
    }
    if (req.method === "GET" && req.url === "/api/users") {
      sendJson(res, 200, { users: await listUsers() });
      return;
    }
    if (req.method === "POST" && req.url === "/api/set-password") {
      const body = await readBody(req);
      const result = await setPassword(body.email, body.password);
      sendJson(res, 200, { ok: true, ...result });
      return;
    }
    sendJson(res, 404, { error: "not found" });
  } catch (e) {
    sendJson(res, 400, { error: e?.message || "error" });
  }
};

// Bind BOTH loopback addresses so the tool works whether the browser resolves
// "localhost" to IPv4 (127.0.0.1) or IPv6 (::1) — macOS browsers often prefer
// ::1, which a 127.0.0.1-only bind refuses ("Failed to fetch"). Still loopback
// only: never exposed to the LAN, since this holds the service-account key.
const HOSTS = ["127.0.0.1", "::1"];
let ready = 0;
for (const host of HOSTS) {
  const server = http.createServer(handler);
  server.on("error", (err) => {
    if (err?.code === "EADDRNOTAVAIL") return; // host family unavailable — skip quietly
    if (err?.code === "EADDRINUSE") {
      console.error(`\n  Port ${PORT} is already in use on ${host}. Stop the other instance first.\n`);
      process.exit(1);
    }
    throw err;
  });
  server.listen(PORT, host, () => {
    if (ready++ === 0) {
      console.log(
        `\n  KSI admin user-manager running:` +
          `\n    http://127.0.0.1:${PORT}` +
          `\n    http://localhost:${PORT}` +
          `\n  (local only — stop with Ctrl-C)\n`
      );
    }
  });
}
