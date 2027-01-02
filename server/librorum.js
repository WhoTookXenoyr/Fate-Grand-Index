/* The door of Fate/Grand Librorum, F/GI's sister site at /librorum/ (its source is in librorum/).

   Anyone signed in with an F/GI account gets in, with the same sign-in cookie (0.98.1; before that, only the site's owner
   and the owner's friends). Everyone else gets a short page saying so, for every file, not just the page itself. What there
   is to read (data.js: the notes on every servant, the recaps) is part of this function and not a static file, because Cloudflare also serves static files under addresses that skip functions (/librorum//data.js).
   Official game scripts are fetched from Atlas Academy in the visitor's browser. Only our own stories (own/), our narration for the novels (novel/) and the
   owner-requested Gemini translations of JP-only chapters (tl/, written by tools/translate_jp.py) are served here
   behind this sign-in gate — do not remove them. */
import {ensureSchema} from "./schema.js";
import {sessionUser} from "./auth.js";
import {DATA, TAG, TEXTS} from "./librorum_data.js";

const ATLAS = "https://static.atlasacademy.io";
const CSP = `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: ${ATLAS}; media-src 'self' ${ATLAS}; ` +
  `connect-src 'self' ${ATLAS} https://api.atlasacademy.io; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`;
const COMMON = {"strict-transport-security": "max-age=31536000; includeSubDomains", "x-content-type-options": "nosniff", "x-frame-options": "DENY",
  "referrer-policy": "no-referrer", "x-robots-tag": "noindex, nofollow", "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=()"};

// Noyr (30 Dec 2026): open to anyone with an F/GI account (until 0.98.1 it was the owner and the owner's friends). This is
// the one place that decides who gets in, so closing it again, or for some people, is a change here.
export const mayRead = (u) => !!u;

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
  let u;
  try {
    if (!ctx.env.DB) throw new Error("no D1 binding");
    await ensureSchema(ctx.env.DB); u = await sessionUser(ctx);
  } catch (e) {
    console.error(e && e.stack || e); // when the check can't be made, the door stays shut
    return door(503, "The library is closed for a moment", "Your account couldn’t be checked just now. Try again in a minute.", "Go to Fate/Grand Index");
  }
  if (!mayRead(u)) return door(401, "Sign in to read", "Fate/Grand Librorum is the library beside Fate/Grand Index, and the same free account opens both. Sign in or make an account there, then pick Librorum in its menu.", "Sign in on Fate/Grand Index");
  if (url.pathname === "/librorum") return new Response(null, {status: 302, headers: {...COMMON, location: "/librorum/", "cache-control": "no-store"}});
  const res = url.pathname === "/librorum/data.js" ? data(ctx) : text(ctx, url.pathname) || await ctx.next(), out = new Response(res.body, res);
  for (const k in COMMON) out.headers.set(k, COMMON[k]);
  out.headers.set("content-security-policy", CSP);
  // kept by the reader's own browser only; fonts and logos rarely change, the rest is asked again each time
  out.headers.set("cache-control", res.ok && /\.(woff2|webp)$/.test(url.pathname) ? "private, max-age=604800" : "private, no-cache");
  out.headers.append("vary", "Cookie");
  return out;
}
