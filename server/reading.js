/* Where you are in Fate/Grand Librorum, on your account (1.0 plan, items 35 and 36): librorum/src/sync.js is the other half.

   One row an account (reading): `data` is {key: [when, value]}, a key being one small thing ("read/100/1000001": that section is
   read, "spot/1000002": where you stopped in it), so two devices that were both used offline add up. For one key the newest
   wins, and null means it was taken back (starting a chapter over), which the other devices have to hear about too.
   A device says when something happened by its own clock and what that clock says now, so a wrong clock doesn't win.
   `far` is all that friends get to see: how many chapters are finished and how much of the one they're in. */
import {fail, json, now, body} from "./util.js";
import {needUser, throttle, reading, readRows} from "./auth.js";
import {ownFace} from "./sync.js";
import {room, noteSize} from "./space.js";

export const READING_MAX = 600000, SAVES_PER_HOUR = 1200;
const KEY = /^(read|done|parts|spot|novel|ways|open|met|got|mark|last|seen|name|female|hide)(\/[A-Za-z0-9_.-]{1,60}){0,4}$/, MAX_KEYS = 8000, MAX_VALUE = 4000;
const row = (env, id) => env.DB.prepare("SELECT rev, data, far FROM reading WHERE user_id = ?").bind(id).first();
const parse = (s) => { try { return JSON.parse(s) || null; } catch (e) { return null; } };
const int = (x, max) => Math.max(0, Math.min(max, Math.floor(Number(x) || 0)));
const okFar = (f) => f && typeof f === "object" ? {d: int(f.d, 500), w: int(f.w, 1e7), p: int(f.p, 99)} : null;
const reply = (o, data) => new Response(JSON.stringify(o).slice(0, -1) + (data ? ',"data":' + data : "") + "}", {headers: {"content-type": "application/json; charset=utf-8", "cache-control": "no-store"}});

// GET /api/reading?rev=N: everything, unless the device already has number N
export async function load(ctx) {
  const u = await needUser(ctx); await reading(ctx, u.id);
  const r = await row(ctx.env, u.id), rev = r ? r.rev : 0;
  return reply({user: u.id, name: u.name, rev, far: r ? parse(r.far) : null}, r && String(rev) !== new URL(ctx.request.url).searchParams.get("rev") ? r.data : "");
}

// POST /api/reading {user, rev, now, set: {key: [when, value]}, far, quiet}. `was` in the answer is the number before this
// save: if it isn't the device's own, another device saved in between, and everything comes along (not when quiet).
export async function save(ctx) {
  const env = ctx.env, u = await needUser(ctx), b = await body(ctx.request, READING_MAX);
  // a tab still open from before somebody else signed in: its progress isn't this account's
  if (b.user !== u.id) fail(409, "other_account", "Somebody else is signed in now.");
  const set = Object.entries(b.set && typeof b.set === "object" ? b.set : {}), t = now(), skew = t - (Number(b.now) || t);
  if (set.length > MAX_KEYS) fail(413, "too_many", "Too many changes at once.");
  for (const [k, c] of set) if (!KEY.test(k) || k.includes("__") || !Array.isArray(c) || c[1] === undefined || JSON.stringify(c[1]).length > MAX_VALUE) fail(400, "bad_change", "A change didn't make sense.");
  await throttle(env, "reading:" + u.id, SAVES_PER_HOUR, 3600000);
  const answer = (rev, was, far, lost, text) => reply({rev, was, lost, far: parse(far)}, !b.quiet && (lost || was !== b.rev) ? text : "");
  for (let i = 0; i < 5; i++) {
    const r = await row(env, u.id), was = r ? r.rev : 0, data = (r && parse(r.data)) || {}; let lost = false, news = false;
    for (const [k, [at, v]] of set) {
      const mine = Math.max(1, Math.min(t, Math.floor((Number(at) || 1) + skew))), old = data[k];
      if (old && old[0] > mine) { lost = true; continue; }
      if (!old || JSON.stringify(old[1]) !== JSON.stringify(v)) news = true;
      data[k] = [mine, v];
    }
    const hide = data.hide && data.hide[1], far = hide ? "" : JSON.stringify(okFar(b.far) || (r && parse(r.far)) || {d: 0, w: 0, p: 0}), text = JSON.stringify(data), rev = was + (news || !r ? 1 : 0);
    if (r && !news && far === r.far) return answer(rev, was, far, lost, text);
    const grow = text.length - (r ? r.data.length : -64);
    if (grow > 0 && text.length > READING_MAX) fail(507, "reading_full", "Your reading progress has used its space on the server, so it stays on this device.");
    await room(env, grow, "The server's storage is nearly full, so your reading progress stays on this device for now.");
    // only if no other device saved since it was read a moment ago; otherwise once more, on top of that
    const res = noteSize(await (r ? env.DB.prepare("UPDATE reading SET rev = ?, data = ?, far = ? WHERE user_id = ? AND rev = ?").bind(rev, text, far, u.id, was)
      : env.DB.prepare("INSERT INTO reading (user_id, rev, data, far) VALUES (?, ?, ?, ?) ON CONFLICT (user_id) DO NOTHING").bind(u.id, rev, text, far)).run());
    if (res.meta.changes) return answer(rev, was, far, lost, text);
  }
  fail(503, "busy", "Another device is saving at the same time. Try again in a moment.");
}

// GET /api/reading/friends: the race board. Friends whose roster is only for themselves aren't on it (as with F/GI's story
// position), nor those who switched it off in Librorum's settings.
export async function friends(ctx) {
  const env = ctx.env, u = await needUser(ctx); await reading(ctx, u.id);
  const rows = (await env.DB.prepare(`SELECT x.id, x.name, x.face, r.far FROM friends f JOIN users x ON x.id = (CASE WHEN f.a = ?1 THEN f.b ELSE f.a END) JOIN reading r ON r.user_id = x.id
     WHERE (f.a = ?1 OR f.b = ?1) AND f.state = 'accepted' AND x.vis <> 'private' AND r.far <> '' LIMIT 150`).bind(u.id).all()).results || [];
  await readRows(ctx, u.id, rows.length);
  const who = (x) => ({id: x.id, name: x.name, face: x.face || "", own: ownFace(x.face)});
  return json({me: {...who(u), private: u.vis === "private"}, friends: rows.map((r) => ({...who(r), far: parse(r.far)}))});
}
