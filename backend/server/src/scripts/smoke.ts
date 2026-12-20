// End-to-end smoke test against a LIVE ksi-server. Hits the real HTTP API as a
// signed-in user and reports PASS / WARN / FAIL per endpoint.
//
//   npm run smoke -- <BASE_URL> <FIREBASE_ID_TOKEN>
//   BASE_URL=https://ksi-server.onrender.com ID_TOKEN=... npm run smoke
//
// It creates a post / comment / DM / story view / stream chat and requests a
// signed upload URL in the caller's own account — safe, test-mode only. WARN
// marks expected gating on a fresh backend (e.g. a donation is 409 until a
// charity finishes Stripe Connect onboarding); FAIL marks a real problem. Exits
// non-zero if anything FAILs. Needs Node 20+ (uses global fetch).

const BASE = (process.argv[2] ?? process.env.BASE_URL ?? "").replace(/\/$/, "");
const TOKEN = (process.argv[3] ?? process.env.ID_TOKEN ?? "").trim();

if (!BASE || !TOKEN) {
  console.error("usage: npm run smoke -- <BASE_URL> <FIREBASE_ID_TOKEN>");
  process.exit(2);
}

const TS = new Date().toTimeString().slice(0, 8);
let pass = 0;
let warnings = 0;
let failures = 0;
const state: Record<string, string | undefined> = {};

interface Result {
  status: number;
  data: any;
}

async function req(method: string, path: string, body?: unknown, auth = true): Promise<Result> {
  const headers: Record<string, string> = {};
  if (auth) headers["Authorization"] = `Bearer ${TOKEN}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  try {
    const resp = await fetch(BASE + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(30_000),
    });
    const text = await resp.text();
    let data: any = text;
    try {
      data = JSON.parse(text);
    } catch {
      /* non-JSON body: keep the text */
    }
    return { status: resp.status, data };
  } catch (e) {
    return { status: 0, data: String(e) };
  }
}

function short(d: unknown, n = 200): string {
  const s = typeof d === "string" ? d : JSON.stringify(d);
  return s.length <= n ? s : s.slice(0, n) + "…";
}
function ok(name: string, code: number, extra = ""): void {
  pass++;
  console.log(`  \x1b[32mPASS\x1b[0m  ${name}  (${code})${extra ? "  " + extra : ""}`);
}
function warn(name: string, code: number, why: string): void {
  warnings++;
  console.log(`  \x1b[33mWARN\x1b[0m  ${name}  (${code})  ${why}`);
}
function bad(name: string, code: number, data: unknown): void {
  failures++;
  console.log(`  \x1b[31mFAIL\x1b[0m  ${name}  (${code})  ${short(data)}`);
}

/** Pull an id out of a list, a wrapper dict, or a bare object. */
function firstId(data: any): string | undefined {
  if (Array.isArray(data)) return data[0]?.id;
  if (data && typeof data === "object") {
    for (const k of ["items", "campaigns", "streams", "data", "donations"]) {
      const v = data[k];
      if (Array.isArray(v) && v.length) return v[0]?.id;
    }
    return data.id;
  }
  return undefined;
}
function asList(data: any): any[] {
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object") {
    for (const k of ["items", "messages", "streams", "campaigns", "data"]) {
      if (Array.isArray(data[k])) return data[k];
    }
  }
  return [];
}

async function main(): Promise<void> {
  console.log(`== KSI backend smoke test @ ${TS} ==`);
  console.log(`base: ${BASE}\n`);

  let r = await req("GET", "/health", undefined, false);
  if (r.status === 200 && r.data?.ok) ok("health", r.status, r.data.service ?? "");
  else {
    bad("health", r.status, r.data);
    console.log("\nAborting: server not healthy.");
    process.exit(1);
  }

  r = await req("GET", "/users/me");
  if (r.status === 200 && r.data?.id) {
    state.me = r.data.id;
    state.role = r.data.role;
    ok("auth: GET /users/me", r.status, `${r.data.handle} role=${r.data.role} verified=${r.data.verified}`);
  } else {
    bad("auth: GET /users/me", r.status, r.data);
    console.log("\nAborting: token did not authenticate (check FIREBASE_* env on Render and that the token is fresh).");
    process.exit(1);
  }

  r = await req("POST", "/posts", { caption: `KSI smoke ✅ ${TS}` });
  if ([200, 201].includes(r.status) && r.data?.id) {
    state.post = r.data.id;
    ok("create post", r.status, r.data.id);
  } else bad("create post", r.status, r.data);

  if (state.post) {
    r = await req("GET", "/feed");
    const ids = asList(r.data).map((i: any) => i?.id);
    if (r.status === 200 && ids.includes(state.post)) ok("feed shows new post", r.status, `${ids.length} items`);
    else if (r.status === 200) warn("feed shows new post", r.status, "post not in first page (ok if feed is long)");
    else bad("GET /feed", r.status, r.data);

    r = await req("POST", `/posts/${state.post}/like`);
    if (r.status === 200 && r.data && "liked" in r.data) ok("like post", r.status, `liked=${r.data.liked} count=${r.data.likeCount}`);
    else bad("like post", r.status, r.data);

    r = await req("POST", `/posts/${state.post}/comments`, { text: "verifying ✔" });
    if ([200, 201].includes(r.status) && r.data?.id) ok("comment on post", r.status);
    else bad("comment on post", r.status, r.data);

    // Reshare is a toggle on its own route: first call reposts (reshared=true),
    // second undoes it. /share stays a plain external-share counter.
    r = await req("POST", `/posts/${state.post}/reshare`);
    if (r.status === 200 && r.data?.reshared === true && typeof r.data?.reshareCount === "number") {
      ok("reshare post (on)", r.status, `count=${r.data.reshareCount}`);
      r = await req("POST", `/posts/${state.post}/reshare`);
      if (r.status === 200 && r.data?.reshared === false) ok("reshare post (toggle off)", r.status, `count=${r.data.reshareCount}`);
      else bad("reshare post (toggle off)", r.status, r.data);
    } else bad("reshare post (on)", r.status, r.data);

    // Reshare again so it shows up in the viewer's own reshares grid below.
    await req("POST", `/posts/${state.post}/reshare`);
    r = await req("GET", `/users/${state.me}/reshares`);
    const reshareIds = asList(r.data).map((i: any) => i?.id);
    if (r.status === 200 && reshareIds.includes(state.post)) ok("reshares grid shows reshared post", r.status, `${reshareIds.length} items`);
    else if (r.status === 200) warn("reshares grid shows reshared post", r.status, "not in grid");
    else bad("GET /users/:id/reshares", r.status, r.data);
  }

  r = await req("PATCH", "/users/me", { bio: `verified ${TS}` });
  if (r.status === 200) ok("edit profile (bio)", r.status);
  else bad("edit profile (bio)", r.status, r.data);

  let other: string | undefined;
  let lastSearchCode = 0;
  for (const q of ["e", "a", "o", "i", "r", "s"]) {
    r = await req("GET", `/users/search?q=${q}`);
    lastSearchCode = r.status;
    if (r.status === 200 && Array.isArray(r.data) && r.data.length) {
      other = r.data[0].id;
      ok("user search", r.status, `q='${q}' -> ${r.data[0].handle}`);
      break;
    }
  }
  if (!other) warn("user search", lastSearchCode, "no other users found (seed may not have run) — skipping DM");
  else state.other = other;

  // Tagging: create a post tagging another member, then confirm it lands in that
  // member's Tagged grid (visible to the viewer who authored it).
  if (state.other) {
    r = await req("POST", "/posts", { caption: `KSI smoke tag ✅ ${TS}`, taggedUserIds: [state.other] });
    if ([200, 201].includes(r.status) && r.data?.id) {
      const taggedPost = r.data.id;
      ok("create post with tag", r.status, taggedPost);
      r = await req("GET", `/users/${state.other}/tagged`);
      const taggedIds = asList(r.data).map((i: any) => i?.id);
      if (r.status === 200 && taggedIds.includes(taggedPost)) ok("tagged grid shows tagged post", r.status, `${taggedIds.length} items`);
      else if (r.status === 200) warn("tagged grid shows tagged post", r.status, "not in grid");
      else bad("GET /users/:id/tagged", r.status, r.data);
    } else bad("create post with tag", r.status, r.data);
  }

  if (state.other) {
    r = await req("POST", "/conversations", { userId: state.other });
    if ([200, 201].includes(r.status) && r.data?.id) {
      state.conv = r.data.id;
      ok("start conversation", r.status, r.data.id);
    } else bad("start conversation", r.status, r.data);
  }
  if (state.conv) {
    r = await req("POST", `/conversations/${state.conv}/messages`, { text: "hi from smoke" });
    if ([200, 201].includes(r.status) && r.data?.id) ok("send DM", r.status);
    else bad("send DM", r.status, r.data);

    r = await req("GET", "/conversations");
    const convIds = asList(r.data).map((c: any) => c?.id);
    if (r.status === 200 && convIds.includes(state.conv)) ok("inbox shows conversation", r.status, `${convIds.length} threads`);
    else bad("inbox shows conversation", r.status, r.data);
  }

  if (state.other) {
    r = await req("GET", `/users/${state.other}/stories`);
    if (r.status === 200 && r.data && "frames" in r.data) ok("view user's stories", r.status, `${(r.data.frames ?? []).length} frames`);
    else bad("view user's stories", r.status, r.data);
  }
  r = await req("GET", "/stories");
  if (r.status === 200 && Array.isArray(r.data)) ok("story rail", r.status, `${r.data.length} rings`);
  else bad("story rail", r.status, r.data);

  r = await req("GET", "/streams");
  const sid = firstId(r.data);
  if (r.status === 200 && sid) {
    state.stream = sid;
    ok("list live streams", r.status, sid);
  } else if (r.status === 200) warn("list live streams", r.status, "no live streams (seed may not have added one) — skipping chat");
  else bad("GET /streams", r.status, r.data);

  if (state.stream) {
    r = await req("GET", `/streams/${state.stream}`);
    if (r.status === 200) ok("get stream", r.status);
    else bad("get stream", r.status, r.data);

    const marker = `smoke-chat-${TS}`;
    r = await req("POST", `/streams/${state.stream}/chat`, { text: marker });
    if ([200, 201].includes(r.status)) ok("post stream chat", r.status);
    else bad("post stream chat", r.status, r.data);

    r = await req("GET", `/streams/${state.stream}/chat`);
    if (r.status === 200 && JSON.stringify(asList(r.data)).includes(marker)) ok("stream chat echoes message", r.status);
    else if (r.status === 200) warn("stream chat echoes message", r.status, "posted text not found in last page");
    else bad("GET stream chat", r.status, r.data);
  }

  r = await req("POST", "/media/upload-url", { contentType: "image/jpeg" });
  if (r.status === 200 && typeof r.data?.uploadUrl === "string" && r.data.uploadUrl.startsWith("https://")) {
    ok("signed upload URL (Storage/Blaze)", r.status, "uploadUrl issued");
  } else {
    bad("signed upload URL (Storage/Blaze)", r.status, r.data);
    console.log("        ^ if this 500s, Firebase Storage/Blaze or service-account signing isn't ready.");
  }

  r = await req("GET", "/campaigns");
  const cid = firstId(r.data);
  if (r.status === 200 && cid) {
    state.campaign = cid;
    ok("list campaigns", r.status, cid);
  } else warn("list campaigns", r.status, "no campaigns — skipping donation");

  if (state.campaign) {
    r = await req("POST", `/campaigns/${state.campaign}/donate`, { amountCents: 500 });
    if (r.status === 200 && r.data?.clientSecret) ok("donate (PaymentIntent created)", r.status, "clientSecret issued");
    else if (r.status === 409) warn("donate", r.status, "charity hasn't finished Stripe Connect onboarding yet (expected on a fresh backend)");
    else if ([400, 404].includes(r.status)) warn("donate", r.status, short(r.data));
    else {
      bad("donate", r.status, r.data);
      console.log("        ^ a 500 here points at STRIPE_SECRET_KEY.");
    }
  }

  if (state.role === "admin" && state.campaign) {
    const cd = (await req("GET", `/campaigns/${state.campaign}`)).data;
    const charityId = cd?.charityId ?? cd?.charity_id ?? cd?.charity?.id;
    if (charityId) {
      r = await req("POST", "/stripe-connect", { charityId });
      if (r.status === 200 && r.data?.url) ok("stripe-connect onboarding link", r.status, "account + link created");
      else if (r.status === 403) warn("stripe-connect", r.status, "role not allowed (expected for non-charity admins)");
      else bad("stripe-connect", r.status, r.data);
    } else {
      console.log("  NOTE  stripe-connect: couldn't resolve a charityId from the campaign — skipped");
    }
  } else {
    console.log("  NOTE  stripe-connect: needs an admin/charity token — skipped (full Connect+card flow is the deferred Stripe-UI work)");
  }

  console.log(`\n== ${pass} pass · ${warnings} warn · ${failures} fail ==`);
  if (failures) {
    console.log("Some checks FAILED — see above. (WARNs are expected gating, not bugs.)");
    process.exit(1);
  }
  console.log("All core checks passed. WARNs (if any) are expected on a fresh backend.");
}

main().catch((e) => {
  console.error("smoke test crashed:", e);
  process.exit(1);
});
