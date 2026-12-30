/* Sync: every device keeps the whole roster in its own browser and works offline; signed in, it sends what changed and
   asks for what changed elsewhere.

   The roster is documents in four collections (servants, parties, guests, and extras for the progress log, NA matches,
   tiers and the like). Each saved change gets the account's next number (users.rev), so "what changed since I last
   looked" is one query. The last save of a document wins; a device's unsent changes are kept back from what it pulls.
   Pictures people upload go to R2 when a bucket is bound (PICS), else into the database itself (pics.data, the free
   D1-only setup, so up to 1.9 MB a picture). */
import {fail, json, now, body, clean, randomId} from "./util.js";
import {needUser, me, throttle, reading, readRows} from "./auth.js";
import {room, noteSize} from "./space.js";

// (0.63.0: and the JP Chaldea's, apart from the NA one's; friends' views and the activity feed read only the NA ones)
export const COLS = new Set(["servants", "parties", "guests", "extras", "jp:servants", "jp:parties", "jp:guests", "jp:extras"]);
const MAX_DOC = 300000, MAX_PUSH = 1200000, PAGE_BYTES = 1500000;
/* 0.54.1 (the daily security check, 25 Nov): every account shares one D1 database, and D1 has a size limit per
   database, so a roster gets its share of it, like pictures do, and a pace.
   - An entry counts as 64 for its row, plus its id and its text (in characters, as SQLite's LENGTH counts them). A deleted
     one keeps 64 + its id: the row stays, so the account's other devices learn it's gone. users.docs_bytes keeps the sum.
   - DOC_QUOTA_MB (Cloudflare variable) is the share; 20 MB by default. A full roster of every NA servant is far below it.
   - SYNC_PER_HOUR entries can be sent an hour. Editing all the time sends about one a second and a half. */
export const DOC_ROW = 64, SYNC_PER_HOUR = 6000;
/* 0.66.1 (the daily security log, 27 Nov): what friends see (activity) has limits of its own. A servant added, removed
   and added again, or levelled down and up, told friends every time, and nothing counted those rows. Now the same news
   (kind, servant, level or NP or Bond reached) is told once a day, an account keeps its newest ACT_KEEP, and the rows
   count toward the site's ceiling (space.js). */
export const ACT_KEEP = 200, ACT_ROW = 64;
const actKey = (kind, data) => { let d = null; try { d = typeof data === "string" ? JSON.parse(data) : data; } catch (e) {} return kind + "|" + (d && d.sid) + "|" + (d && d.to != null ? d.to : ""); };
export const docQuota = (env) => (Number(env.DOC_QUOTA_MB) || 20) * 1048576;
const SURROGATES = /[\uD800-\uDBFF][\uDC00-\uDFFF]/g;
const chars = (s) => s.length - ((s.match(SURROGATES) || []).length);
const docSize = (id, data) => DOC_ROW + chars(id) + (data ? chars(data) : 0);
const okId = (id) => typeof id === "string" && id.length > 0 && id.length <= 120 && !/[\u0000-\u001f]/.test(id);
const CAPS = {1: 60, 2: 65, 3: 70, 4: 80, 5: 90};

// GET /api/sync?since=N: the changes after N, oldest first, in pages of about 1.5 MB (documents are sent as stored)
export async function pull(ctx) {
  const u = await needUser(ctx), since = Math.max(0, Number(new URL(ctx.request.url).searchParams.get("since")) || 0);
  await reading(ctx, u.id);
  const rows = (await ctx.env.DB.prepare("SELECT col, id, rev, data FROM docs WHERE user_id = ? AND rev > ? ORDER BY rev LIMIT 400").bind(u.id, since).all()).results || [];
  await readRows(ctx, u.id, rows.length);
  let size = 0, out = [], last = since;
  for (const r of rows) {
    const d = r.data == null ? "null" : r.data;
    if (out.length && size + d.length > PAGE_BYTES) break;
    size += d.length; last = r.rev;
    out.push('{"col":' + JSON.stringify(r.col) + ',"id":' + JSON.stringify(r.id) + ',"rev":' + r.rev + ',"data":' + d + "}");
  }
  const more = out.length < rows.length || rows.length === 400;
  return new Response('{"rev":' + (more ? last : Math.max(last, u.rev)) + ',"more":' + more + ',"docs":[' + out.join(",") + "]}",
    {headers: {"content-type": "application/json; charset=utf-8", "cache-control": "no-store"}});
}

// POST /api/sync {changes: [{col, id, data | null}], first?}: saves them in order; returns the new numbers
export async function push(ctx) {
  const env = ctx.env, u = await needUser(ctx), b = await body(ctx.request, MAX_PUSH);
  const ch = Array.isArray(b.changes) ? b.changes : [];
  if (!ch.length) return json({rev: u.rev, revs: []});
  if (ch.length > 120) fail(413, "too_many", "Too many changes at once.");
  const rows = ch.map((c) => {
    if (!c || !COLS.has(c.col) || !okId(c.id)) fail(400, "bad_change", "A change didn't make sense.");
    const data = c.data == null ? null : JSON.stringify(c.data);
    if (data && data.length > MAX_DOC) fail(413, "doc_too_big", "One entry is too big to sync (" + c.col + "/" + c.id + ").");
    return {col: c.col, id: c.id, data};
  });
  await throttle(env, "sync:" + u.id, SYNC_PER_HOUR, 3600000, rows.length,
    (m) => "This account sent a great many changes in the last hour. Syncing picks up again in " + m + " minutes; until then your changes stay saved on this device.");
  // what the entries being replaced take up now, and the old servants, to tell friends what changed (summoned, grailed…)
  const sv = rows.filter((r) => r.col === "servants"), old = {}, had = {}, byCol = {};
  rows.forEach((r) => { (byCol[r.col] || (byCol[r.col] = new Set())).add(r.id); });
  for (const col of Object.keys(byCol)) {
    const ids = [...byCol[col]], withData = col === "servants" && !!u.feed;
    for (let i = 0; i < ids.length; i += 50) {
      const part = ids.slice(i, i + 50);
      const q = "SELECT id, LENGTH(id) + COALESCE(LENGTH(data), 0) AS n" + (withData ? ", data" : "") + " FROM docs WHERE user_id = ? AND col = ? AND id IN (" + part.map(() => "?").join(",") + ")";
      ((await env.DB.prepare(q).bind(u.id, col, ...part).all()).results || []).forEach((r) => { had[col + "/" + r.id] = DOC_ROW + r.n; if (withData) old[r.id] = r.data; });
    }
  }
  let grow = 0;
  rows.forEach((r) => { const k = r.col + "/" + r.id, n = docSize(r.id, r.data); grow += n - (had[k] || 0); had[k] = n; });
  // a push that makes the roster smaller always goes through, so the way out of a full share is always open
  if (grow > 0 && (u.docs_bytes || 0) + grow > docQuota(env)) {
    fail(507, "roster_full", "Your roster has used its space on the server (" + Math.round(docQuota(env) / 1048576) + " MB), so these changes stay on this device. Shorter notes, or removing entries you don't need, make room.");
  }
  let acts = u.feed && !b.first && sv.length <= 15 ? activityOf(sv, old).slice(0, 20) : [];
  if (acts.length) {
    const told = ((await env.DB.prepare("SELECT kind, data FROM activity WHERE user_id = ? AND at > ? ORDER BY at DESC LIMIT ?").bind(u.id, now() - 86400000, ACT_KEEP).all()).results || []);
    const seen = new Set(told.map((r) => actKey(r.kind, r.data)));
    acts = acts.filter((a) => { const k = actKey(a.kind, a.data); if (seen.has(k)) return false; seen.add(k); return true; });
  }
  const actBytes = acts.reduce((n, a) => n + ACT_ROW + JSON.stringify(a.data).length, 0);
  // 0.56.1: and the whole site's database has room for it (space.js); a push that shrinks the roster still goes through,
  // without telling friends if there's no room for that
  if (grow > 0) await room(env, grow + actBytes, "The server's storage is nearly full, so these changes stay on this device for now. Nothing is lost; they'll sync once there's room again.");
  else if (actBytes) { try { await room(env, actBytes); } catch (e) { acts = []; } }
  const top = await env.DB.prepare("UPDATE users SET rev = rev + ? WHERE id = ? RETURNING rev").bind(rows.length, u.id).first();
  const base = top.rev - rows.length, t = now();
  const stmts = rows.map((r, i) => env.DB.prepare("INSERT INTO docs (user_id, col, id, rev, data) VALUES (?, ?, ?, ?, ?) ON CONFLICT (user_id, col, id) DO UPDATE SET rev = excluded.rev, data = excluded.data")
    .bind(u.id, r.col, r.id, base + i + 1, r.data));
  acts.forEach((a) => stmts.push(env.DB.prepare("INSERT INTO activity (user_id, at, kind, data) VALUES (?, ?, ?, ?)").bind(u.id, t, a.kind, JSON.stringify(a.data))));
  if (acts.length) {
    stmts.push(env.DB.prepare("DELETE FROM activity WHERE user_id = ? AND at < ?").bind(u.id, t - 45 * 86400000));
    stmts.push(env.DB.prepare("DELETE FROM activity WHERE user_id = ?1 AND id NOT IN (SELECT id FROM activity WHERE user_id = ?1 ORDER BY at DESC, id DESC LIMIT ?2)").bind(u.id, ACT_KEEP));
  }
  if (grow) stmts.push(env.DB.prepare("UPDATE users SET docs_bytes = MAX(0, docs_bytes + ?) WHERE id = ?").bind(grow, u.id));
  noteSize(await env.DB.batch(stmts));
  return json({rev: top.rev, revs: rows.map((r, i) => base + i + 1)});
}

function activityOf(rows, old) {
  const out = [];
  const parse = (s) => { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } };
  for (const r of rows) {
    const n = parse(r.data), o = parse(old[r.id]);
    if (!n || n.wish) continue;
    const who = {sid: r.id, name: clean(n.name, 80), cls: clean(n.cls, 20), rarity: Number(n.rarity) || 0, atlas: Number(n.atlas) || null};
    // a servant made in the Servant Workshop shows as Custom in friends' feeds
    if (n.custom) who.custom = true;
    const cap = CAPS[who.rarity] || 0, lv = Number(n.level) || 0, olv = o ? Number(o.level) || 0 : 0;
    if (!o || o.wish) { out.push({kind: "summoned", data: who}); continue; }
    if (lv > olv && cap && lv > cap) out.push({kind: "grail", data: Object.assign({to: lv}, who)});
    else if (lv > olv && cap && lv === cap) out.push({kind: "maxlevel", data: Object.assign({to: lv}, who)});
    const np = Number(n.npLevel) || 0, onp = Number(o.npLevel) || 0;
    if (np > onp && onp > 0) out.push({kind: "np", data: Object.assign({to: np}, who)});
    const max = (s) => Array.isArray(s && s.skills) && s.skills.length >= 3 && s.skills.slice(0, 3).every((v) => Number(v) >= 10);
    if (max(n) && !max(o)) out.push({kind: "skills", data: who});
    const bd = Number(n.bond) || 0, obd = Number(o.bond) || 0;
    if (bd > obd && [5, 10, 15].some((x) => bd >= x && obd < x)) out.push({kind: "bond", data: Object.assign({to: bd}, who)});
  }
  return out;
}

/* ---------- pictures ----------
   0.56.1 (the daily security check, 26 Nov): without R2, pictures are kept in the database itself, which every account
   shares, so each account's picture space there is 25 MB (it was 120; PIC_QUOTA_MB still changes it), and an account
   can send PIC_PER_HOUR pictures an hour. The whole site's ceiling is space.js. */
const okPic = (id) => typeof id === "string" && /^img_[a-z0-9]{4,40}$/.test(id);
const quota = (env) => (Number(env.PIC_QUOTA_MB) || (env.PICS ? 300 : 25)) * 1048576;
export const PIC_PER_HOUR = 100;
export async function putPic(ctx, id) {
  const env = ctx.env, u = await needUser(ctx);
  if (!okPic(id)) fail(400, "bad_id", "That picture id isn't valid.");
  const type = clean(ctx.request.headers.get("content-type"), 60);
  if (!/^image\/(png|jpeg|webp|gif|avif)$/.test(type)) fail(415, "not_image", "Only pictures (PNG, JPEG, WebP, GIF, AVIF).");
  const buf = await ctx.request.arrayBuffer(), size = buf.byteLength, max = env.PICS ? 8000000 : 1900000;
  if (!size) fail(400, "empty", "That picture is empty.");
  if (size > max) fail(413, "pic_too_big", "That picture is too big to sync (" + Math.round(size / 1048576 * 10) / 10 + " MB).");
  const had = await env.DB.prepare("SELECT size FROM pics WHERE user_id = ? AND id = ?").bind(u.id, id).first();
  if (had) return json({ok: true, size: had.size});
  if ((u.bytes || 0) + size > quota(env)) fail(507, "full", "Your picture space on the server is full. Remove some uploaded pictures, or keep using them on this device only.");
  await throttle(env, "pic:" + u.id, PIC_PER_HOUR, 3600000, 1,
    (m) => "That's a lot of pictures for one hour. The rest go up in " + m + " minutes; until then they're on this device.");
  // (with R2 the picture goes there, and the database only keeps a row about it)
  await room(env, env.PICS ? 200 : size + 200, "The server's storage is nearly full, so this picture stays on this device for now.");
  if (env.PICS) await env.PICS.put("u/" + u.id + "/" + id, buf, {httpMetadata: {contentType: type}});
  noteSize(await env.DB.batch([env.DB.prepare("INSERT INTO pics (user_id, id, type, size, created, data) VALUES (?, ?, ?, ?, ?, ?)").bind(u.id, id, type, size, now(), env.PICS ? null : buf),
    env.DB.prepare("UPDATE users SET bytes = bytes + ? WHERE id = ?").bind(size, u.id)]));
  return json({ok: true, size});
}
// 0.95.0: PUT /api/account/face, a profile picture of your own (the page sends it cut to a small square). It's a picture like
// the uploaded ones, so only you, your friends and whoever has your roster's link can load it (friends.js canSee). The new
// one takes the old one's place, which is deleted.
export const FACE_MAX = 400000;
export async function putFace(ctx) {
  const env = ctx.env, u = await needUser(ctx), type = clean(ctx.request.headers.get("content-type"), 60);
  if (!/^image\/(png|jpeg|webp)$/.test(type)) fail(415, "not_image", "Only pictures (PNG, JPEG, WebP).");
  if (Number(ctx.request.headers.get("content-length")) > FACE_MAX) fail(413, "pic_too_big", "That picture is too big for a profile picture.");
  const buf = await ctx.request.arrayBuffer(), size = buf.byteLength;
  if (!size) fail(400, "empty", "That picture is empty.");
  if (size > FACE_MAX) fail(413, "pic_too_big", "That picture is too big for a profile picture.");
  if ((u.bytes || 0) + size > quota(env)) fail(507, "full", "Your picture space on the server is full. Remove some uploaded pictures first.");
  await throttle(env, "pic:" + u.id, PIC_PER_HOUR, 3600000, 1, (m) => "That's a lot of pictures for one hour. Try again in " + m + " minutes.");
  await room(env, env.PICS ? 200 : size + 200, "The server's storage is nearly full, so a new picture can't be kept right now.");
  const id = "img_pfp" + randomId();
  if (env.PICS) await env.PICS.put("u/" + u.id + "/" + id, buf, {httpMetadata: {contentType: type}});
  noteSize(await env.DB.batch([env.DB.prepare("INSERT INTO pics (user_id, id, type, size, created, data) VALUES (?, ?, ?, ?, ?, ?)").bind(u.id, id, type, size, now(), env.PICS ? null : buf),
    env.DB.prepare("UPDATE users SET bytes = bytes + ?, face = ? WHERE id = ?").bind(size, id, u.id)]));
  await dropFace(env, u);
  return json({user: await me(ctx, await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(u.id).first())});
}
// the picture of their own someone had until now (u: the account as it was)
export const ownFace = (f) => /^img_pfp[a-z0-9]+$/.test(f || "");
export const dropFace = (env, u) => ownFace(u.face) ? dropPic(env, u.id, u.face) : null;
async function dropPic(env, uid, id) {
  const had = await env.DB.prepare("SELECT size FROM pics WHERE user_id = ? AND id = ?").bind(uid, id).first();
  if (!had) return;
  if (env.PICS) await env.PICS.delete("u/" + uid + "/" + id);
  await env.DB.batch([env.DB.prepare("DELETE FROM pics WHERE user_id = ? AND id = ?").bind(uid, id),
    env.DB.prepare("UPDATE users SET bytes = MAX(0, bytes - ?) WHERE id = ?").bind(had.size || 0, uid)]);
}
export async function delPic(ctx, id) {
  const env = ctx.env, u = await needUser(ctx);
  if (!okPic(id)) fail(400, "bad_id", "That picture id isn't valid.");
  await dropPic(env, u.id, id);
  return json({ok: true});
}
export async function picList(ctx) {
  const u = await needUser(ctx);
  const rows = (await ctx.env.DB.prepare("SELECT id FROM pics WHERE user_id = ?").bind(u.id).all()).results || [];
  return json({ids: rows.map((r) => r.id), bytes: u.bytes || 0, quota: quota(ctx.env)});
}
// GET /api/pics/<owner>/<id>: yours, a friend's, or (with ?t=) one from a shared roster
export async function getPic(ctx, owner, id, canSee) {
  const env = ctx.env;
  if (!okPic(id) || !/^[a-z0-9]{16}$/.test(owner)) fail(404, "not_found", "No such picture.");
  if (!(await canSee(ctx, owner, "pics"))) fail(404, "not_found", "No such picture.");
  const head = {"cache-control": "private, max-age=31536000, immutable", "x-content-type-options": "nosniff"};
  if (env.PICS) {
    const o = await env.PICS.get("u/" + owner + "/" + id); if (!o) fail(404, "not_found", "No such picture.");
    return new Response(o.body, {headers: Object.assign({"content-type": (o.httpMetadata && o.httpMetadata.contentType) || "image/png"}, head)});
  }
  const r = await env.DB.prepare("SELECT type, data FROM pics WHERE user_id = ? AND id = ?").bind(owner, id).first();
  if (!r || !r.data) fail(404, "not_found", "No such picture.");
  return new Response(r.data instanceof ArrayBuffer ? r.data : new Uint8Array(r.data), {headers: Object.assign({"content-type": r.type || "image/png"}, head)});
}
