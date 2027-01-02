/* The D1 database's tables. The first request after a deploy brings them up to date by itself (ensureSchema), so the
   database never needs SQL typed into Cloudflare's dashboard. A new version only ever adds; nothing is dropped.

   users     one row per account. pw: "v1$<salt>$<hmac>" of the key the browser derived from the password (see auth.js);
             recovery: hmac of the recovery code; code: the 9-digit friend code; vis: who sees the roster (private |
             friends | link); share: the link's token; feed: activity shown to friends; supports: servant ids lent to
             friends; rev: the account's sync counter; bytes: pictures stored; docs_bytes (0.54.1): the roster's share of
             the database (sync.js docSize); face (0.94.0): the profile picture
   idents    Discord / Google accounts linked to a user
   sessions  signed-in browsers; id is the sha-256 of the cookie's token
   docs      the roster: servants, parties, guests and extras, one JSON document each; data NULL = deleted. rev orders the
             changes, so a device asks only for what changed since it last looked
   pics      uploaded pictures; data holds the bytes only when no R2 bucket is bound (the free D1-only setup)
   friends   pairs (a < b); state pending | accepted; by = who asked
   activity  what friends see: summoned, grailed, NP up, skills maxed, Bond reached
   throttle  counters that slow down guessing passwords and making accounts
   gacha_*   0.69.0, the Packs (gacha.js): the owner's config (gacha_cfg); each player's packs, timer, daily bonus, gift,
             currency, packs since the pity tier (dry), album sizes for friends (score), showcase, version, (step 4)
             the daily streak and the rewards taken, and (step 5) today's missions (gacha_users); their cards (gacha_cards: one row a card, n copies; a Craft Essence is 100000 + its number);
             trades between friends (gacha_trades: a offers give for want, b answers) */
export const SCHEMA_VERSION = 7;
const V1 = [
  `CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)`,
  `CREATE TABLE IF NOT EXISTS users (
     id TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE, email TEXT UNIQUE, pw TEXT, recovery TEXT,
     code TEXT NOT NULL UNIQUE, vis TEXT NOT NULL DEFAULT 'friends', share TEXT UNIQUE, feed INTEGER NOT NULL DEFAULT 1,
     supports TEXT NOT NULL DEFAULT '[]', rev INTEGER NOT NULL DEFAULT 0, bytes INTEGER NOT NULL DEFAULT 0,
     created INTEGER NOT NULL, seen INTEGER)`,
  `CREATE TABLE IF NOT EXISTS idents (provider TEXT NOT NULL, sub TEXT NOT NULL, user_id TEXT NOT NULL, label TEXT, created INTEGER, PRIMARY KEY (provider, sub))`,
  `CREATE INDEX IF NOT EXISTS idents_user ON idents (user_id)`,
  `CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, created INTEGER, seen INTEGER, expires INTEGER, agent TEXT)`,
  `CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id)`,
  `CREATE TABLE IF NOT EXISTS docs (user_id TEXT NOT NULL, col TEXT NOT NULL, id TEXT NOT NULL, rev INTEGER NOT NULL, data TEXT, PRIMARY KEY (user_id, col, id))`,
  `CREATE INDEX IF NOT EXISTS docs_rev ON docs (user_id, rev)`,
  `CREATE TABLE IF NOT EXISTS pics (user_id TEXT NOT NULL, id TEXT NOT NULL, type TEXT, size INTEGER, created INTEGER, data BLOB, PRIMARY KEY (user_id, id))`,
  `CREATE TABLE IF NOT EXISTS friends (a TEXT NOT NULL, b TEXT NOT NULL, state TEXT NOT NULL, by TEXT NOT NULL, created INTEGER, PRIMARY KEY (a, b))`,
  `CREATE INDEX IF NOT EXISTS friends_b ON friends (b)`,
  `CREATE TABLE IF NOT EXISTS activity (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, at INTEGER NOT NULL, kind TEXT NOT NULL, data TEXT)`,
  `CREATE INDEX IF NOT EXISTS activity_user ON activity (user_id, at)`,
  `CREATE TABLE IF NOT EXISTS throttle (k TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL)`
];
// 0.54.1: each account's roster has a share of the database (the daily security check, 25 Nov), counted the way
// sync.js docSize counts an entry: 64 for the row, plus its id and its text
const V2 = [
  `ALTER TABLE users ADD COLUMN docs_bytes INTEGER NOT NULL DEFAULT 0`,
  `UPDATE users SET docs_bytes = (SELECT COALESCE(SUM(64 + LENGTH(id) + COALESCE(LENGTH(data), 0)), 0) FROM docs WHERE docs.user_id = users.id)`
];
// 0.69.0: the Packs. CHECKs keep packs, currency and cards from going below 0 even if two requests meet.
const V3 = [
  `CREATE TABLE IF NOT EXISTS gacha_cfg (k TEXT PRIMARY KEY, v TEXT NOT NULL, at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS gacha_users (id TEXT PRIMARY KEY, packs INTEGER NOT NULL CHECK (packs >= 0), tick INTEGER NOT NULL,
     daily INTEGER NOT NULL DEFAULT 0, gift TEXT NOT NULL DEFAULT '', dust INTEGER NOT NULL DEFAULT 0 CHECK (dust >= 0),
     opened INTEGER NOT NULL DEFAULT 0, dry INTEGER NOT NULL DEFAULT 0, score TEXT NOT NULL DEFAULT '{}', show TEXT NOT NULL DEFAULT '[]', ver TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS gacha_cards (user_id TEXT NOT NULL, sid INTEGER NOT NULL, n INTEGER NOT NULL CHECK (n >= 0), first INTEGER, PRIMARY KEY (user_id, sid))`,
  `CREATE TABLE IF NOT EXISTS gacha_trades (id TEXT PRIMARY KEY, a TEXT NOT NULL, b TEXT NOT NULL, give TEXT NOT NULL, want TEXT NOT NULL,
     state TEXT NOT NULL, created INTEGER NOT NULL, done INTEGER)`,
  `CREATE INDEX IF NOT EXISTS gacha_trades_a ON gacha_trades (a, state)`,
  `CREATE INDEX IF NOT EXISTS gacha_trades_b ON gacha_trades (b, state)`
];
// 4 (0.69.0, the Packs' rewards): the daily streak, and the rewards a player has taken. A step of its own, since the
// branch's preview may already have made step 3's tables.
const V4 = [
  `ALTER TABLE gacha_users ADD COLUMN streak INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE gacha_users ADD COLUMN got TEXT NOT NULL DEFAULT '[]'`
];
// 5 (0.69.0, the Packs' daily missions): today's counts and the missions taken (a step of its own, for the same reason)
const V5 = [
  `ALTER TABLE gacha_users ADD COLUMN mis TEXT NOT NULL DEFAULT '{}'`
];
// 6 (0.69.0, the Packs' market and shops): what the market has seen of each card (heat: buys less sells, fading; owners:
// how many players had it, counted now and then), everyone's shops (a card held while it's up), a player's market
// state (this stock's buys, today's sells), and cards by number for counting owners.
const V6 = [
  `CREATE TABLE IF NOT EXISTS gacha_market (
     sid INTEGER PRIMARY KEY, heat REAL NOT NULL DEFAULT 0, at INTEGER NOT NULL DEFAULT 0, buys INTEGER NOT NULL DEFAULT 0,
     sells INTEGER NOT NULL DEFAULT 0, owners INTEGER NOT NULL DEFAULT -1, owners_at INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS gacha_shop (
     id TEXT PRIMARY KEY, seller TEXT NOT NULL, sid INTEGER NOT NULL, price INTEGER NOT NULL DEFAULT 0 CHECK (price >= 0),
     want INTEGER NOT NULL DEFAULT 0, state TEXT NOT NULL DEFAULT 'open', buyer TEXT NOT NULL DEFAULT '', buyer_name TEXT NOT NULL DEFAULT '',
     tok TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS gacha_shop_open ON gacha_shop (state, created)`,
  `CREATE INDEX IF NOT EXISTS gacha_shop_sid ON gacha_shop (sid, state)`,
  `CREATE INDEX IF NOT EXISTS gacha_shop_seller ON gacha_shop (seller, state)`,
  `CREATE INDEX IF NOT EXISTS gacha_cards_sid ON gacha_cards (sid, n)`,
  `ALTER TABLE gacha_users ADD COLUMN mkt TEXT NOT NULL DEFAULT '{}'`
];
// 7 (0.94.0): the profile picture, the number of one of the game's faces (friends.js FACE; '' = the name's first letter)
const V7 = [
  `ALTER TABLE users ADD COLUMN face TEXT NOT NULL DEFAULT ''`
];
// 8 (2 Jan 2027, the 1.0 plan's 35 and 36): where everyone is in Librorum's story (reading.js)
const V8 = [
  `CREATE TABLE IF NOT EXISTS reading (user_id TEXT PRIMARY KEY, rev INTEGER NOT NULL, data TEXT NOT NULL, far TEXT NOT NULL DEFAULT '')`
];
const STEPS = [V1, V2, V3, V4, V5, V6, V7, V8];
let ready = false;
const schemaVersion = async (db) => { try { const r = await db.prepare("SELECT v FROM meta WHERE k = 'schema'").first(); return r ? Number(r.v) || 0 : 0; } catch (e) { return 0; } };
export async function ensureSchema(db) {
  if (ready) return;
  const v = await schemaVersion(db);
  for (let i = v; i < STEPS.length; i++) {
    try {
      await db.batch(STEPS[i].map((sql) => db.prepare(sql)).concat([db.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('schema', ?)").bind(String(i + 1))]));
    } catch (e) {
      // two first requests after a deploy can both start a step; the one that lost finds it done (a batch is all or nothing)
      if ((await schemaVersion(db)) > i) continue;
      throw e;
    }
  }
  ready = true;
}
