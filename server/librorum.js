/* The door of Fate/Grand Librorum, F/GI's sister site at /librorum/ (its source is in librorum/).

   It's private: only the site's owner (OWNER, see isOwner) and the friends the owner has accepted on F/GI get in, with
   the same account and the same sign-in cookie. Everyone else gets a short page saying so, for every file, not just the
   page itself. What there is to read (data.js: the notes on every servant, the recaps) is part of this function and not a
   static file, because Cloudflare also serves static files under addresses that skip functions (/librorum//data.js).
   Official game scripts are fetched from Atlas Academy in the visitor's browser. Only our own stories (own/), our narration for the novels (novel/) and the
   owner-requested Gemini translations of JP-only chapters (tl/, written by tools/translate_jp.py) are served here
   behind this sign-in gate — do not remove them. */
import {ensureSchema} from "./schema.js";
import {sessionUser, isOwner} from "./auth.js";
import {DATA, TAG, TEXTS} from "./librorum_data.js";

const ATLAS = "https://static.atlasacademy.io";
const CSP = `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: ${ATLAS}; media-src 'self' ${ATLAS}; ` +
  `connect-src 'self' ${ATLAS} https://api.atlasacademy.io; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`;
const COMMON = {"strict-transport-security": "max-age=31536000; includeSubDomains", "x-content-type-options": "nosniff", "x-frame-options": "DENY",
  "referrer-policy": "no-referrer", "x-robots-tag": "noindex, nofollow", "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=()"};

// (28 Dec 2026: the visitor's friendship with an owner account is looked up by its key, instead of reading the
// visitor's whole friends list on every file: that was up to 150 rows a request, uncounted, for anyone signed in. OWNER
// is read as isOwner reads it: friend codes by their digits, account ids as written. The owner accounts' ids are kept
// in this isolate for 10 minutes once found.)
let owners = {key: null, ids: [], at: 0};
async function ownerIds(env) {
  const key = String(env.OWNER || "");
  if (owners.key === key && Date.now() - owners.at < 600000) return owners.ids;
  const list = key.split(/[\s;]+/).map((t) => t.trim().toLowerCase()).filter(Boolean);
  const codes = list.filter((t) => /^[\d,.]+$/.test(t)).map((t) => t.replace(/\D/g, "")).filter(Boolean), ids = list.filter((t) => !/^[\d,.]+$/.test(t));
  const rows = codes.length || ids.length ? (await env.DB.prepare("SELECT id FROM users WHERE code IN (SELECT value FROM json_each(?1)) OR id IN (SELECT value FROM json_each(?2))")
    .bind(JSON.stringify(codes), JSON.stringify(ids)).all()).results || [] : [];
  // (none found isn't kept: the owner may sign up a minute from now)
  const found = rows.map((r) => r.id); if (found.length) owners = {key: key, ids: found, at: Date.now()};
  return found;
}
export async function mayRead(ctx, u) {
  if (!u) return false;
  if (isOwner(ctx.env, u)) return true;
  const ids = await ownerIds(ctx.env); if (!ids.length) return false;
  const r = await ctx.env.DB.prepare("SELECT 1 FROM friends WHERE state = 'accepted' AND ((a = ?1 AND b IN (SELECT value FROM json_each(?2))) OR (b = ?1 AND a IN (SELECT value FROM json_each(?2)))) LIMIT 1")
    .bind(u.id, JSON.stringify(ids)).first();
  return !!r;
}

function door(status, title, text, link) {
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Fate/Grand Librorum</title><style>
:root{color-scheme:light dark}body{margin:0;min-height:100vh;display:grid;place-items:center;font:18px/1.6 Georgia,serif;background:light-dark(#e6eaf2,#0c1428);color:light-dark(#131c38,#e8ecf8)}
main{max-width:30em;padding:32px 24px}h1{font-size:30px;line-height:1.2;margin:0 0 12px}p{margin:0 0 22px}a{display:inline-block;padding:10px 18px;background:#b8321f;color:#fff;text-decoration:none}a:focus-visible{outline:3px solid currentColor;outline-offset:3px}
</style></head><body><main><h1>${title}</h1><p>${text}</p><a href="/#account">${link}</a></main></body></html>`;
  return new Response(html, {status, headers: {...COMMON, "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"}});
}

function data(ctx) {
  const etag = `W/"${TAG}"`, same = (ctx.request.headers.get("if-none-match") || "").includes(TAG);
  return new Response(same || ctx.request.method === "HEAD" ? null : DATA, {status: same ? 304 : 200, headers: {"content-type": "text/javascript; charset=utf-8", etag}});
}

// (1 Jan 2027: the stories' scripts, own/, tl/ and novel/, are here for the same reason as data.js: as static files they could be read
// without the check above, by another spelling of their address. Their pictures and sounds are still static files.)
function text(ctx, path) {
  const p = path.slice("/librorum/".length);
  if (!/^(own|tl|novel)\//.test(p) || !Object.prototype.hasOwnProperty.call(TEXTS, p)) return null;
  return new Response(ctx.request.method === "HEAD" ? null : TEXTS[p], {status: 200, headers: {"content-type": "text/plain; charset=utf-8"}});
}

export async function librorum(ctx) {
  const url = new URL(ctx.request.url);
  if (ctx.request.method !== "GET" && ctx.request.method !== "HEAD") return new Response(null, {status: 405, headers: {...COMMON, allow: "GET, HEAD"}});
  let u, ok;
  try {
    if (!ctx.env.DB) throw new Error("no D1 binding");
    await ensureSchema(ctx.env.DB); u = await sessionUser(ctx); ok = await mayRead(ctx, u);
  } catch (e) {
    console.error(e && e.stack || e); // when the check can't be made, the door stays shut
    return door(503, "The library is closed for a moment", "Your account couldn’t be checked just now. Try again in a minute.", "Go to Fate/Grand Index");
  }
  if (!u) return door(401, "This library is private", "Sign in with your Fate/Grand Index account first, then open this page again.", "Sign in on Fate/Grand Index");
  if (!ok) return door(403, "This library is for friends", "Only friends of this site’s owner can read here for now. Once they’ve accepted you as a friend on Fate/Grand Index, this page opens by itself.", "Go to your friends list");
  if (url.pathname === "/librorum") return new Response(null, {status: 302, headers: {...COMMON, location: "/librorum/", "cache-control": "no-store"}});
  const res = url.pathname === "/librorum/data.js" ? data(ctx) : text(ctx, url.pathname) || await ctx.next(), out = new Response(res.body, res);
  for (const k in COMMON) out.headers.set(k, COMMON[k]);
  out.headers.set("content-security-policy", CSP);
  // kept by the reader's own browser only; fonts and logos rarely change, the rest is asked again each time
  out.headers.set("cache-control", res.ok && /\.(woff2|webp)$/.test(url.pathname) ? "private, max-age=604800" : "private, no-cache");
  out.headers.append("vary", "Cookie");
  return out;
}
