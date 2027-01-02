/* Fate/Grand Index API: every /api/ address (functions/api/[[path]].js hands the request here).

   Settings in Cloudflare (Pages project → Settings): the D1 database bound as DB (required), an R2 bucket bound as PICS
   (optional; without it pictures are kept in D1), and the secrets PEPPER (16+ random characters; needed for email and
   password), DISCORD_CLIENT_ID + DISCORD_CLIENT_SECRET and GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET (each pair optional).
   PIC_QUOTA_MB changes the picture space per account (default 300 with R2, 25 without; 0.56.1), DOC_QUOTA_MB the roster's
   (default 20; 0.54.1), DB_MAX_MB the database's size limit on your Cloudflare plan (default 500, Workers Free; 10000 on
   Workers Paid; new things stop at 80% of it, 0.56.1), and OWNER names the site's owner by friend code or account id.
   docs/hosting.md has the steps. */
import {HttpError, json, fail} from "./util.js";
import {ensureSchema} from "./schema.js";
import * as auth from "./auth.js";
import * as sync from "./sync.js";
import * as fr from "./friends.js";
import * as up from "./upcoming.js";
import * as ga from "./gacha.js";
import * as rd from "./reading.js";
import * as bz from "./bazaar.js";

const ROUTES = [
  ["GET", /^me$/, async (c) => { const u = await auth.sessionUser(c); return json({user: u ? await auth.me(c, u) : null, providers: auth.providers(c.env)}); }],
  ["POST", /^auth\/signup$/, auth.signup],
  ["POST", /^auth\/login$/, auth.login],
  ["POST", /^auth\/logout$/, auth.logout],
  ["POST", /^auth\/recover$/, auth.recover],
  ["GET", /^auth\/(discord|google)$/, (c, m) => auth.oauthStart(c, m[1])],
  ["GET", /^auth\/(discord|google)\/callback$/, (c, m) => auth.oauthCallback(c, m[1])],
  ["POST", /^account$/, fr.saveAccount],
  ["PUT", /^account\/face$/, sync.putFace],
  ["POST", /^account\/password$/, auth.setPassword],
  ["POST", /^account\/recovery$/, auth.newRecoveryCode],
  ["GET", /^account\/sessions$/, auth.sessions],
  ["POST", /^account\/sessions\/end-others$/, auth.signOutOthers],
  ["POST", /^account\/unlink\/(discord|google)$/, (c, m) => auth.unlink(c, m[1])],
  ["POST", /^account\/delete$/, auth.deleteAccount],
  ["GET", /^sync$/, sync.pull],
  ["POST", /^sync$/, sync.push],
  ["GET", /^pics$/, sync.picList],
  ["PUT", /^pics\/(img_[a-z0-9]+)$/, (c, m) => sync.putPic(c, m[1])],
  ["DELETE", /^pics\/(img_[a-z0-9]+)$/, (c, m) => sync.delPic(c, m[1])],
  ["GET", /^pics\/([a-z0-9]{16})\/(img_[a-z0-9]+)$/, (c, m) => sync.getPic(c, m[1], m[2], fr.canSee)],
  ["GET", /^friends$/, fr.list],
  ["POST", /^friends$/, fr.request],
  ["POST", /^friends\/([a-z0-9]{16})\/accept$/, (c, m) => fr.accept(c, m[1])],
  ["POST", /^friends\/([a-z0-9]{16})\/remove$/, (c, m) => fr.remove(c, m[1])],
  ["GET", /^friends\/supports$/, fr.friendSupports],
  ["GET", /^feed$/, fr.feed],
  ["GET", /^u\/([a-z0-9]{16})$/, (c, m) => fr.profile(c, m[1])],
  ["GET", /^u\/([a-z0-9]{16})\/roster$/, (c, m) => fr.roster(c, m[1])],
  ["GET", /^share\/([A-Za-z0-9_-]{8,60})$/, (c, m) => fr.shared(c, m[1])],
  ["GET", /^upcoming$/, up.list],
  // Librorum's reading progress and race board (reading.js)
  ["GET", /^reading$/, rd.load],
  ["POST", /^reading$/, rd.save],
  ["GET", /^reading\/friends$/, rd.friends],
  // 0.99.2: JP's Angel's Bazaar (bazaar.js)
  ["GET", /^bazaar$/, bz.list],
  // 0.69.0: the Packs (gacha.js)
  ["GET", /^gacha$/, ga.home],
  ["POST", /^gacha\/open$/, ga.open],
  ["POST", /^gacha\/claim$/, ga.claim],
  ["POST", /^gacha\/reward$/, ga.reward],
  ["GET", /^gacha\/market$/, ga.market],
  ["POST", /^gacha\/market\/buy$/, ga.marketBuy],
  ["POST", /^gacha\/market\/sell$/, ga.marketSell],
  ["GET", /^gacha\/shop$/, ga.shop],
  ["POST", /^gacha\/shop$/, ga.shopPut],
  ["POST", /^gacha\/shop\/([a-z0-9]{16})\/(buy|cancel)$/, (c, m) => ga.shopAct(c, m[1], m[2])],
  ["POST", /^gacha\/break$/, ga.breakCards],
  ["POST", /^gacha\/craft$/, ga.craft],
  ["POST", /^gacha\/show$/, ga.show],
  ["GET", /^gacha\/board$/, ga.board],
  ["GET", /^gacha\/trades$/, ga.trades],
  ["POST", /^gacha\/trades$/, ga.offer],
  ["POST", /^gacha\/trades\/([a-z0-9]{16})\/(accept|decline|cancel)$/, (c, m) => ga.answer(c, m[1], m[2])],
  ["GET", /^gacha\/u\/([a-z0-9]{16}|bot\d\d)$/, (c, m) => ga.album(c, m[1])],
  ["PUT", /^gacha\/cfg$/, ga.saveCfg],
  ["POST", /^gacha\/reset$/, ga.resetAlbums],
  ["POST", /^gacha\/bots\/turn$/, ga.botsTurn],
  ["GET", /^gacha\/stats$/, ga.stats]
];

// 0.26.1: every answer says "https only from now on" (HSTS) and "don't guess content types", like the static files do
function secure(res) {
  const set = (r) => { r.headers.set("strict-transport-security", "max-age=31536000; includeSubDomains"); r.headers.set("x-content-type-options", "nosniff"); return r; };
  try { return set(res); } catch (e) { return set(new Response(res.body, res)); }
}
export async function handle(ctx) { return secure(await route(ctx)); }
async function route(ctx) {
  const req = ctx.request, url = new URL(req.url), path = url.pathname.replace(/^\/api\/?/, "").replace(/\/$/, "");
  try {
    if (!ctx.env.DB) fail(503, "no_db", "This server has no database bound yet (D1 binding DB).");
    // anything that changes something needs this header: a page on another site can't send it without asking first
    if (req.method !== "GET" && req.method !== "HEAD" && req.headers.get("x-fgi") !== "1") fail(403, "no_header", "Missing the X-FGI header.");
    await ensureSchema(ctx.env.DB);
    let methodOk = false;
    for (const [m, re, fn] of ROUTES) {
      const hit = re.exec(path); if (!hit) continue;
      if (m !== req.method && !(m === "GET" && req.method === "HEAD")) { methodOk = true; continue; }
      return await fn(ctx, hit);
    }
    fail(methodOk ? 405 : 404, methodOk ? "method" : "not_found", methodOk ? "Not like that." : "No such address.");
  } catch (e) {
    if (e instanceof HttpError) return json(Object.assign({error: e.code, message: e.message}, e.extra || {}), e.status);
    console.error(e && e.stack || e);
    return json({error: "server", message: "Something went wrong on the server. Try again in a moment."}, 500);
  }
}
