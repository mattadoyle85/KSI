#!/usr/bin/env python3
"""Capture the running backend's GET responses into a static snapshot that the
public (GitHub Pages) demo reads offline — no live server required.

Usage:
    # with the backend running on :8080 and dev-auth seeded (see ksi-backend)
    python3 scripts/capture-snapshot.py

Output: public/api-snapshot/*.json + manifest.json (request path -> filename).
The app reads these when EXPO_PUBLIC_STATIC_DATA is set (see src/lib/api.ts).
Re-run this to refresh the demo's data, then rebuild the web export.
"""
import json, os, urllib.request

BASE = os.environ.get("KSI_API", "http://localhost:8080")
TOKEN = os.environ.get("KSI_TOKEN", "dev:u_demo:Demo User:demo@ksi.test")
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "api-snapshot")
os.makedirs(OUT, exist_ok=True)

index = {}  # request path -> filename


def slug(path):
    s = path.strip("/")
    for a, b in [("/", "_"), ("?", "__q_"), ("=", "-"), ("&", "_"), ("%", "_"), (":", "-")]:
        s = s.replace(a, b)
    return (s or "root") + ".json"


def get(path):
    req = urllib.request.Request(BASE + path, headers={"Authorization": "Bearer " + TOKEN})
    try:
        with urllib.request.urlopen(req, timeout=8) as r:
            return json.loads(r.read().decode())
    except Exception as e:
        print("  SKIP", path, "->", e)
        return None


def save(path, data):
    if data is None:
        return
    fn = slug(path)
    with open(os.path.join(OUT, fn), "w") as f:
        json.dump(data, f)
    index[path] = fn
    print("  ok", path, "->", fn)


def ids(lst):
    out = []
    if isinstance(lst, dict):
        lst = lst.get("items") or lst.get("content") or lst.get("data") or []
    if not isinstance(lst, list):
        return out
    for it in lst:
        if isinstance(it, dict) and it.get("id"):
            out.append(it["id"])
    return out


# ---- top-level collections ----
simple = ["/users/me", "/feed", "/stories", "/explore", "/clips",
          "/campaigns", "/charities", "/streams", "/notifications",
          "/me/donations", "/me/saved", "/notifications/unread-count"]
data = {}
for p in simple:
    data[p] = get(p)
    save(p, data[p])

# ---- detail pages (ids discovered from the collections) ----
feed = data.get("/feed")
feed_items = feed.get("items") if isinstance(feed, dict) else (feed if isinstance(feed, list) else [])
feed_items = feed_items or []

post_ids, author_ids = [], []
for it in feed_items + (data.get("/explore") or []) + (data.get("/clips") or []):
    if isinstance(it, dict):
        if it.get("id"):
            post_ids.append(it["id"])
        a = it.get("author")
        if isinstance(a, dict) and a.get("id"):
            author_ids.append(a["id"])

for cid in ids(data.get("/campaigns")):
    save("/campaigns/" + cid, get("/campaigns/" + cid))
for ch in ids(data.get("/charities")):
    save("/charities/" + ch, get("/charities/" + ch))
for sid in ids(data.get("/streams")):
    save("/streams/" + sid, get("/streams/" + sid))
for uid in sorted(set(author_ids + ["u_demo"])):
    save("/users/" + uid + "/profile", get("/users/" + uid + "/profile"))
    save("/users/" + uid + "/posts", get("/users/" + uid + "/posts"))
for pid in sorted(set(post_ids)):
    save("/posts/" + pid, get("/posts/" + pid))
    save("/posts/" + pid + "/comments", get("/posts/" + pid + "/comments"))

with open(os.path.join(OUT, "manifest.json"), "w") as f:
    json.dump(index, f, indent=0)
print("\nmanifest entries:", len(index))
print("files:", len(os.listdir(OUT)))
