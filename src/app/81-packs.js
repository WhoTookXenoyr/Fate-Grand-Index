/* ================= 0.69.0: Packs =================
   Noyr (5 Dec 2026): "Can we do something for F/GI like demongacha.com where you can open packs and stuff and get
   servants where I as the owner can customize the drop rates, the rarity system and stuff?" Then, as it was built: both
   card looks (each player picks), covers the owner picks for each pack, a pity counter (30 packs), friends seeing your
   top pulls and a showcase (on Packs and the Friends page), Craft Essences too (their own pack, and a small chance in a
   servant pack; "worth much less"), a friends board, a full-screen moment for the top tier, "Spirit Origin Fragments".
   Then: banners (featured cards and dates for a pack type, with a countdown), rewards (class sets, milestones of
   different cards, a daily streak), soft sounds, off until you turn them on, NP levels from duplicate servants (NP1 to
   NP5 before anything breaks), three daily missions, a dot on the Packs tab, a score, and a card's own view (Noyr sent
   a card page to go by: the card big, to spin and turn over, beside its numbers).

   A card game on the hosted site, for signed-in Masters (server/gacha.js has the rules; the server draws every card).
   The roster isn't touched: the cards live on the server, in tables of their own. A Craft Essence's card id is
   PK_CE + its number.
   - Open: your packs (one every few hours, stacking up to a cap), the daily bonus, the owner's gift, your
     Fragments, the pity count, and each pack type (its cover, its chances). Opening plays in #pk-stage: the pack, a
     tear, the cards face down, each turned over (tap, or Turn them all), the top tier with the screen dimmed and light
     pouring from behind it, then what you got.
   - Rewards: today's missions (from 00:00 UTC), every servant of a class in a tier (a class set), so many different
     cards (milestones), each taken once (a mission once a day) for packs and Fragments; the daily streak is in the head
     (every `days`th day in a row brings bonus packs).
   - Album: servants or Craft Essences; yours in colour with how many, the rest dimmed; by tier, class, what you have,
     name. A card opens its view (#pk-cv): the card to drag round, Flip and Reset; its number, class, tier, score value
     and yours, its chance in each pack, your copies and NP, its Fragments, when you first pulled it; break extras,
     craft one, the showcase, a trade, and Past Chaldea. A turned card on the stage opens it too.
   - Friends: you and your friends who play: album sizes, top-tier cards, packs opened, showcases; a trade from there.
   - Trades: offers to and from friends, and a new offer: your cards for theirs.
   - Owner (only the site's owner): tiers, which card is in which (by ★, then one by one; servants and Craft
     Essences), pack types (cards, cost, Craft Essence chance, last card, classes, lists, own rates, cover), timer, cap,
     daily bonus, starting packs, pity, the currency (and what Craft Essences are worth), JP's cards, trading, the look
     new players see, a gift for everyone, and how it's going.
   Card looks (PK_LOOK, this browser): F/GI's Saint Graph frames (46-card-frames.js) or trading cards.
   Sound (PK_SOUND_KEY, this browser, off at first): made with Web Audio as it plays (a tear, a flip, a chime by tier,
   a swell for the top tiers), no files.
   Motion: transform and opacity only; none with reduced motion. */
const PK = {loaded: false, busy: false, err: "", cfg: null, me: null, owner: false, feed: false, at: 0, view: "open", odds: null,
  f: {kind: "sv", tier: "", cls: "", have: "all", q: ""}, sel: null, trades: null, tNew: null, board: null, boardAt: 0,
  draft: null, draftAt: null, oView: "tiers", oKind: "sv", oMsg: "", stats: null, o: {q: "", r: "", c: "", t: ""}, stage: null, timer: 0, uid: null, skew: 0, winKey: "", ticks: 0, cv: null};
const PK_STALE = "The Packs' settings were saved from somewhere else (another tab or device) since you started these changes, so saving them now would put back the older settings and won't go through. Press Undo changes to get the new settings, then make your change again.";
const PK_CE = 100000, PK_JP_IMG = "https://static.atlasacademy.io/JP/", PK_LOOK_KEY = "spirit-origin-list:v1:packs-look";
const PK_KIND_N = {N: "Summon", E: "Event summon", R: "Event reward", B: "Bond", V: "Valentine", C: "Campaign", X: "EXP", M: "Mana Prism shop", U: "Other"};
const pkNum = (n) => Number(n || 0).toLocaleString("en-US");
// the server's clock (its `now` against this computer's), for when a banner opens and ends
const pkNow = () => Date.now() + (PK.skew || 0);
const pkWin = (p, t) => { t = t || pkNow(); return p.from && t < p.from ? "soon" : p.to && t >= p.to ? "over" : ""; };
const pkWinKey = () => (PK.cfg ? PK.cfg.packs.map((p) => pkWin(p)).join() : "");
const pkLeft = (ms) => { const m = Math.max(1, Math.ceil(Math.max(0, ms) / 60000)), h = Math.floor(m / 60), d = Math.floor(h / 24); return d ? d + "d" + (h % 24 ? " " + (h % 24) + "h" : "") : h ? h + "h" + (m % 60 ? " " + (m % 60) + "m" : "") : m + "m"; };
const pkPrize = (packs, dust) => [packs ? packs + " pack" + (packs === 1 ? "" : "s") : "", dust ? pkNum(dust) + " " + PK.cfg.dust.name : ""].filter(Boolean).join(" and ");
const pkTiers = () => (PK.cfg ? PK.cfg.tiers : []);
const pkTierBy = (id) => pkTiers().find((t) => t.id === id) || null;
const pkTierIx = (id) => pkTiers().findIndex((t) => t.id === id);
const pkTierStyle = (t) => !t ? "" : t.color === "rainbow" ? "--tc:#e0b04e" : "--tc:" + t.color;
const pkTierAttr = (t) => (t && t.color === "rainbow" ? " data-rb" : "");
// 0.74.0: Super and Ultra cards (server/gacha.js SUP): the card's id plus PK_SUP (Ultra: plus 2 × PK_SUP), worth
// cfg.sup[level - 1].mult times the card; their first copy stays, they don't raise an NP and can't be crafted
const PK_SUP = 1000000;
const pkSupOf = (id) => Math.floor(id / PK_SUP), pkBase = (id) => id % PK_SUP;
const pkSupCfg = (l) => (l > 0 && PK.cfg && PK.cfg.sup && PK.cfg.sup[l - 1]) || null;
const pkSupName = (l) => (pkSupCfg(l) || {name: ["", "Super", "Ultra"][l] || ""}).name;
const pkMult = (id) => (pkSupCfg(pkSupOf(id)) || {mult: 1}).mult;
// (the class and badge a Super's card wears)
const pkSupCls = (id) => (pkSupOf(id) ? " sup sup-" + pkSupOf(id) : "");
const pkIsCe = (id) => pkBase(id) >= PK_CE;
let pkLookMem = null;
function pkLook() { if (pkLookMem) return pkLookMem; try { const v = localStorage.getItem(PK_LOOK_KEY); if (v === "frame" || v === "tcg") pkLookMem = v; } catch (e) {} return pkLookMem || (PK.cfg && PK.cfg.look) || "frame"; }
function pkLookSet(v) { pkLookMem = v; try { localStorage.setItem(PK_LOOK_KEY, v); } catch (e) {} }
// a card as the page shows it: this Chaldea's data, else (only JP has it) what the server sent
function pkInfo(id) {
  const l = pkSupOf(id);
  if (l) { const x = Object.assign({}, pkInfo(pkBase(id))); x.id = id; x.base = pkBase(id); x.sup = l; x.bn = x.n; x.n = pkSupName(l) + " " + x.n; return x; }
  if (pkIsCe(id)) {
    const no = id - PK_CE, a = typeof CE_BY_NO !== "undefined" ? CE_BY_NO.get(no) : null;
    if (a) return {id: id, no: no, ce: true, n: a.n, c: "Craft Essence", r: a.r, face: aimg(a.fc), art: aimg(a.im), atk: (a.atk || [])[1], hp: (a.hp || [])[1]};
  } else {
    const a = typeof ATLAS_BY_NO !== "undefined" ? ATLAS_BY_NO.get(id) : null;
    if (a) return {id: id, no: id, ce: false, n: a.n, c: a.c, r: a.r, face: aimg(a.f), art: a.im && a.im[0] ? aimg(a.im[0]) : "", atk: (a.atk || [])[1], hp: (a.hp || [])[1]};
  }
  const x = PK.cfg && PK.cfg.extra.find((e) => e[0] === id);
  return x ? {id: id, no: pkIsCe(id) ? id - PK_CE : id, ce: pkIsCe(id), n: x[3], c: pkIsCe(id) ? "Craft Essence" : x[2], r: x[1], face: x[4] ? PK_JP_IMG + x[4] : "", art: "", jp: true}
    : {id: id, no: id, ce: pkIsCe(id), n: (pkIsCe(id) ? "Craft Essence " + (id - PK_CE) : "Servant " + id), c: "", r: 0, face: "", art: ""};
}
let pkListMap = null, pkListOf = null;
const pkList = () => (PK.cfg ? PK.cfg.list : []);
function pkTierOfNo(id) { if (pkListOf !== PK.cfg) { pkListMap = new Map(pkList()); pkListOf = PK.cfg; } return pkListMap.get(pkBase(id)) || ""; }
const pkHave = () => new Map(PK.me && PK.me.cards ? PK.me.cards : []);
// the copies that stay: a servant's NP levels (cfg.np), a Craft Essence's first; a servant's NP from its copies
const pkKeep = (id) => (pkIsCe(id) || pkSupOf(id) ? 1 : (PK.cfg && PK.cfg.np) || 1);
const pkNp = (id, n) => (pkIsCe(id) || pkSupOf(id) || !n ? 0 : Math.min(n, (PK.cfg && PK.cfg.np) || 1));
// a card's score with n copies (server/gacha.js cardScore): its tier's points, each NP above 1 a quarter more; a
// Craft Essence's ce.worth%, once
function pkScore(id, n) {
  const t = pkTierOfNo(id), p = (PK.cfg && PK.cfg.points && PK.cfg.points[t]) || 0;
  if (!(n > 0) || !t || !p) return 0;
  if (pkSupOf(id)) return Math.round((pkIsCe(id) ? p * PK.cfg.ce.worth / 100 : p) * pkMult(id) * 100) / 100;
  return Math.round((pkIsCe(id) ? p * PK.cfg.ce.worth / 100 : p * (3 + Math.min(n, PK.cfg.np || 1)) / 4) * 100) / 100;
}
const pkScoreAll = () => { let s = 0; for (const [id, n] of pkHave()) s += pkScore(id, n); return Math.round(s * 100) / 100; };
const pkWorth = (id, v) => (pkIsCe(id) ? (v > 0 ? Math.max(1, Math.round(v * PK.cfg.ce.worth / 100)) : 0) : v) * pkMult(id);
const pkBreakVal = (id) => pkWorth(id, PK.cfg.dust.get[pkTierOfNo(id)] || 0);
const pkCraftCost = (id) => (pkSupOf(id) ? 0 : pkWorth(id, PK.cfg.dust.cost[pkTierOfNo(id)] || 0));
// what a Super is worth in the same terms as crafting the card (its value, for a shop's suggested price)
const pkValue = (id) => pkWorth(id, PK.cfg.dust.cost[pkTierOfNo(id)] || 0);

/* ---------- the page in the sidebar, after Summoning ---------- */
if (HOSTED) TABS.push("packs");
UI_IC.packs = '<path d="M7 3.5h10a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5z"/><path d="M5.5 7.5h13M9.5 12l2.5-2 2.5 2-2.5 3z"/>';
if (HOSTED) (function () {
  const nav = document.querySelector("nav.tabs"), sum = document.getElementById("tab-summon");
  const b = document.createElement("button");
  b.className = "tab"; b.setAttribute("role", "tab"); b.id = "tab-packs"; b.dataset.action = "tab"; b.dataset.tab = "packs"; b.setAttribute("aria-selected", "false"); b.hidden = true;
  b.innerHTML = `<i class="tab-ic">${uiIcon("packs")}</i><span class="tab-t">Packs</span><i class="pk-tdot" hidden><span class="sr">: something's waiting</span></i>`; b.title = "Packs";
  if (nav) nav.insertBefore(b, sum && sum.parentNode === nav ? sum.nextSibling : null);
  const sec = document.createElement("section");
  sec.id = "view-packs"; sec.setAttribute("aria-labelledby", "tab-packs"); sec.hidden = true; sec.innerHTML = `<div id="packs" class="pk"></div>`;
  const after = document.getElementById("view-summon"); if (after) after.after(sec); else document.querySelector(".shell").appendChild(sec);
  if ((location.hash || "").slice(1) === "packs") S.tab = "packs";
})();

/* ---------- talking to the server ---------- */
async function pkLoad() {
  if (!API.user || PK.busy) return;
  PK.busy = true;
  // (0.73.0: an untouched draft is dropped, so it never holds an older config than the one just loaded. 0.73.1: a draft
  // with changes keeps the cfgAt it was made from (PK.draftAt), which is what its save sends as base; PK.cfgAt is only
  // the newest one loaded. When the two differ, the owner is told before pressing Save.)
  try { const j = await api("GET", "gacha"); if (PK.draft && !pkDirty()) PK.draft = null; PK.cfg = j.cfg; PK.cfgAt = j.cfgAt;
    if (PK.draft && PK.draftAt != null && j.cfgAt != null && j.cfgAt !== PK.draftAt) PK.oMsg = PK_STALE; PK.me = j.me; PK.owner = !!j.owner; PK.feed = !!j.feed; PK.at = Date.now(); PK.loaded = true; PK.err = ""; if (j.me && j.me.now) PK.skew = j.me.now - Date.now(); }
  catch (e) { PK.err = e.message || "The Packs couldn't load. Try again in a moment."; }
  PK.busy = false; pkRender(); pkDot();
}
async function pkCall(method, path, data) {
  try { return await api(method, path, data); }
  catch (e) { toast(e.message || "That didn't work. Try again in a moment."); if (e.error === "changed") pkLoad(); return null; }
}
const pkSetMe = (me) => { if (me) { PK.me = Object.assign({}, PK.me, me, {trades: PK.me ? PK.me.trades : me.trades}); PK.at = Date.now(); if (me.now) PK.skew = me.now - Date.now(); } };

/* ---------- the dot on the Packs tab (Noyr: "A dot on the Packs tab"): something's waiting, until you look ----------
   From what the server last said (kept in this browser, so it works on other pages without asking the server): a new
   day's packs not taken, the timer full again, a reward or mission ready, a gift. Each is a key; looking at Packs marks
   the keys seen, and the dot comes back for a new one. */
const PK_LAST_KEY = "spirit-origin-list:v1:packs-last", PK_SEEN_KEY = "spirit-origin-list:v1:packs-seen";
const pkLs = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || "null"); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } };
function pkRemember() {
  const m = PK.me, c = PK.cfg; if (!m || !c || !API.user) return;
  pkLs(PK_LAST_KEY, {u: API.user.id, daily: c.daily, taken: m.daily ? -1 : Math.floor((m.dayEnds - 1) / 86400000), packs: m.packs, cap: m.cap, next: m.next, hours: c.timer.hours, opened: m.opened,
    ready: pkReady().map((r) => r[0].startsWith("d:") ? r[0] + "@" + Math.floor((m.dayEnds - 1) / 86400000) : r[0]), gift: m.gift ? PK.cfg.gift.id : ""});
}
function pkWaitingKeys() {
  const l = pkLs(PK_LAST_KEY); if (!API.user) return [];
  // (never opened here: the new player's packs are waiting)
  if (!l || l.u !== API.user.id) return ["new"];
  const now = Date.now(), day = Math.floor(now / 86400000), k = [];
  if (l.daily > 0 && l.taken !== day) k.push("day" + day);
  // (full: when the timer has caught up with the cap since; the same until packs are opened again)
  const full = l.packs >= l.cap || (l.next && now >= l.next + (l.cap - l.packs - 1) * l.hours * 3600000);
  if (full) k.push("full" + l.opened);
  // (a mission from an earlier day isn't waiting any more)
  (l.ready || []).forEach((r) => { if (!/@\d+$/.test(r) || r.endsWith("@" + day)) k.push(r); });
  if (l.gift) k.push("gift" + l.gift);
  return k;
}
function pkDot() {
  const d = document.querySelector("#tab-packs .pk-tdot"); if (!d) return;
  if (S.tab === "packs" && PK.me) { pkRemember(); pkLs(PK_SEEN_KEY, pkWaitingKeys()); d.hidden = true; return; }
  const seen = new Set(pkLs(PK_SEEN_KEY) || []);
  d.hidden = !API.on || !API.user || !pkWaitingKeys().some((x) => !seen.has(x));
}

/* ---------- the timer: packs keep coming while the page is open ---------- */
function pkSettle() {
  const m = PK.me, c = PK.cfg; if (!m || !c) return false;
  let moved = false;
  while (m.next && Date.now() >= m.next && m.packs < m.cap) { m.packs++; moved = true; m.next = m.packs >= m.cap ? null : m.next + c.timer.hours * 3600000; }
  if (Date.now() >= m.dayEnds) {
    if (c.daily) { if (m.daily) m.streak = 0; m.daily = c.daily; const k = c.streak || {}; m.streakBonus = k.days > 0 && ((m.streak || 0) + 1) % k.days === 0 ? k.packs : 0; }
    if (m.missions) m.missions = m.missions.map((r) => [r[0], 0, r[2], r[3], r[4], false]);
    m.dayEnds += 86400000; moved = true;
  }
  return moved;
}
const pkClock = (ms) => { ms = Math.max(0, ms); const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s % 60).padStart(2, "0"); };
function pkTick() {
  if (++PK.ticks % 60 === 0) pkDot();
  if (S.tab !== "packs" || document.hidden || !PK.me) return;
  if (pkSettle() || PK.winKey !== pkWinKey()) { if (!PK.stage) pkRender(); return; }
  document.querySelectorAll("#packs [data-pk-left]").forEach((el) => { el.textContent = pkLeft(Number(el.dataset.pkLeft) - pkNow()); });
  const n = document.getElementById("pk-next"); if (n && PK.me.next) n.textContent = pkClock(PK.me.next - Date.now());
  const d = document.getElementById("pk-day"); if (d) d.textContent = pkClock(PK.me.dayEnds - Date.now());
  const md = document.getElementById("pk-mis-day"); if (md) md.textContent = pkClock(PK.me.dayEnds - Date.now());
}

/* ---------- cards: the two looks ---------- */
function pkCardHTML(id, t, opts) {
  opts = opts || {};
  const x = pkInfo(id), tier = pkTierBy(t) || {name: "", color: "#888"}, ix = pkTierIx(t), n = pkTiers().length;
  const rank = ix === n - 1 ? " top" : ix === n - 2 && n > 2 ? " hi" : "";
  const badge = `<span class="pk-tier">${esc(tier.name)}</span>`, isNew = opts.isNew ? `<i class="pk-new">New</i>` : opts.np ? `<i class="pk-new np">NP${opts.np}</i>` : "";
  const pity = (opts.pity ? `<i class="pk-pity">Pity</i>` : "") + (opts.feat ? `<i class="pk-feat">Featured</i>` : "")
    + (x.sup ? `<i class="pk-foil" aria-hidden="true"></i>` : "");
  // (on a trading card the badge sits on its bottom edge; under a Saint Graph frame, beside the tier, off its numbers)
  const supb = x.sup ? `<i class="pk-supb">${esc(pkSupName(x.sup))} ×${pkMult(id)}</i>` : "";
  const name = x.sup ? x.bn : x.n;
  // F/GI's frames (servants and Craft Essences with art): the game's Saint Graph card, with the tier around it
  if (pkLook() === "frame" && x.art && typeof cfFrame === "function") {
    const fr = x.ce ? cfFrameCe(x.r) : cfFrame(x.r, null);
    return `<div class="pk-card sg${rank}${pkSupCls(id)}"${pkTierAttr(tier)} style="${pkTierStyle(tier)}"><div class="pk-sg cf cf-${fr.st} cf-${fr.metal}"><img class="pk-art" src="${esc(x.art)}" alt="" loading="lazy" draggable="false">${cfLayerHTML(fr, x.c, x.atk, x.hp)}</div>
      <div class="pk-cap">${supb ? `<span class="pk-cap-b">${supb}${badge}</span>` : badge}<b>${esc(name)}</b></div>${isNew}${pity}</div>`;
  }
  const art = x.art || x.face;
  return `<div class="pk-card tcg${rank}${x.art ? "" : " face"}${x.ce ? " ce" : ""}${pkSupCls(id)}"${pkTierAttr(tier)} style="${pkTierStyle(tier)}">
    <div class="pk-front">${art ? `<img class="pk-art" src="${esc(art)}" alt="" loading="lazy" draggable="false">` : ""}${!x.art && x.face ? `<img class="pk-blur" src="${esc(x.face)}" alt="" draggable="false">` : ""}
      <div class="pk-plate">${badge}<b>${esc(name)}</b><small>${esc(x.c)}${x.r ? " · " + "★".repeat(x.r) : ""}</small></div></div>${isNew}${pity}${supb}</div>`;
}
const pkLookHTML = () => `<div class="seg pk-look" role="group" aria-label="Card look"><button type="button" data-action="pk-look" data-v="frame" aria-pressed="${pkLook() === "frame"}">Saint Graph</button><button type="button" data-action="pk-look" data-v="tcg" aria-pressed="${pkLook() === "tcg"}">Trading card</button></div>`;
const pkThumb = (id, extra) => { const x = pkInfo(id), t = pkTierBy(pkTierOfNo(id)); return `<span class="pk-th${pkSupCls(id)}"${pkTierAttr(t)} style="${pkTierStyle(t)}" title="${esc(x.n)}">${x.face ? `<img src="${esc(x.face)}" alt="${esc(x.n)}" loading="lazy">` : esc(x.n.slice(0, 1))}${extra || ""}</span>`; };

/* ---------- sound: Noyr, "Soft, off by default". Made with Web Audio as it plays; no files ---------- */
const PK_SOUND_KEY = "spirit-origin-list:v1:packs-sound";
let pkSoundMem = null, pkAudio = null, pkMaster = null;
function pkSoundOn() { if (pkSoundMem == null) { try { pkSoundMem = localStorage.getItem(PK_SOUND_KEY) === "1"; } catch (e) { pkSoundMem = false; } } return pkSoundMem; }
function pkSoundSet(v) { pkSoundMem = !!v; try { localStorage.setItem(PK_SOUND_KEY, v ? "1" : "0"); } catch (e) {} }
const pkSoundBtn = (stage) => `<button type="button" class="pk-snd${stage ? " on-stage" : ""}" data-action="pk-sound" aria-pressed="${pkSoundOn()}" aria-label="Sound" title="Sound"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path class="w" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/><path class="x" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>${stage ? "" : "<span>Sound</span>"}</button>`;
// (only once turned on, and only after a press: browsers start sound with one)
function pkAc() {
  if (!pkSoundOn()) return null;
  try {
    if (!pkAudio) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; pkAudio = new C(); pkMaster = pkAudio.createGain(); pkMaster.gain.value = 0.5; pkMaster.connect(pkAudio.destination); }
    if (pkAudio.state === "suspended") pkAudio.resume();
    return pkAudio;
  } catch (e) { return null; }
}
// a soft note: a quick rise and a long fade
function pkTone(ac, f, at, len, vol, type) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type || "sine"; o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g); g.connect(pkMaster); o.start(at); o.stop(at + len + 0.05);
}
// a breath of noise through a band that slides from f0 to f1 (paper tearing, a card turning)
function pkHiss(ac, at, len, f0, f1, vol) {
  const n = Math.max(1, Math.floor(ac.sampleRate * len)), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = buf; bp.type = "bandpass"; bp.Q.value = 1.1; bp.frequency.setValueAtTime(f0, at); bp.frequency.exponentialRampToValueAtTime(f1, at + len);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + len * 0.15); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  src.connect(bp); bp.connect(g); g.connect(pkMaster); src.start(at); src.stop(at + len + 0.02);
}
const PK_NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98];
// tear (and a rip a piece while tearing by hand), flip (lvl: 0 for the low tiers, up to 3 for the top: a chime that
// climbs), moment (lvl 2: the top tier), claim; the fake-outs' crack, ignite and glitch
function pkSound(kind, lvl) {
  const ac = pkAc(); if (!ac) return;
  const t = ac.currentTime + 0.01;
  try {
    if (kind === "tear") { pkHiss(ac, t, 0.32, 3200, 900, 0.22); pkHiss(ac, t + 0.12, 0.22, 1800, 600, 0.12); }
    else if (kind === "flip") { pkHiss(ac, t, 0.09, 2600, 5200, 0.08); if (lvl > 0) pkTone(ac, PK_NOTES[Math.min(PK_NOTES.length - 1, lvl * 2)], t + 0.05, 0.45, 0.04 + 0.015 * lvl); }
    else if (kind === "moment") {
      const top = lvl >= 2;
      [261.63, 329.63, 392, top ? 523.25 : 0].filter(Boolean).forEach((f, i) => pkTone(ac, f, t + i * 0.06, top ? 2.2 : 1.4, 0.06, "triangle"));
      (top ? [1046.5, 1318.51, 1567.98, 2093] : [1046.5, 1318.51]).forEach((f, i) => pkTone(ac, f, t + 0.25 + i * 0.11, 0.6, 0.035));
    } else if (kind === "claim") { pkTone(ac, 659.25, t, 0.3, 0.05); pkTone(ac, 987.77, t + 0.09, 0.45, 0.05); }
    else if (kind === "on") pkTone(ac, 880, t, 0.25, 0.05);
    else if (kind === "rip") pkHiss(ac, t, 0.05, 2600, 1800, 0.05);
    else if (kind === "crack") { pkHiss(ac, t, 0.06, 4200, 2000, 0.2); pkHiss(ac, t + 0.18, 0.08, 3600, 1400, 0.16); pkTone(ac, 98, t, 0.5, 0.08, "triangle"); pkHiss(ac, t + 0.5, 0.05, 5000, 3000, 0.12); }
    else if (kind === "ignite") { pkHiss(ac, t, 1.2, 400, 2400, 0.16); pkTone(ac, 73.4, t, 1.3, 0.07, "triangle"); pkTone(ac, 110, t + 0.3, 1, 0.05, "triangle"); }
    else if (kind === "glitch") { [0, 0.11, 0.19, 0.34, 0.41, 0.6].forEach((d, i) => pkTone(ac, [1760, 440, 2637, 220, 1318, 3520][i], t + d, 0.06, 0.035, "square")); pkHiss(ac, t + 0.7, 0.5, 6000, 900, 0.1); }
  } catch (e) { /* no sound, nothing else changes */ }
}

/* ---------- drawing the page ---------- */
const pkTab = (v, label, n) => `<button type="button" role="tab" data-action="pk-view" data-v="${v}" aria-selected="${PK.view === v}">${label}${n ? `<small>${n}</small>` : ""}</button>`;
function pkHeadHTML() {
  const m = PK.me, c = PK.cfg, full = m.packs >= m.cap, py = c.pity && c.pity.packs ? pkTierBy(c.pity.tier) : null;
  const sk = c.streak || {}, skOn = sk.days > 0 && c.daily > 0, day = (n) => ((n - 1) % sk.days) + 1, today = m.daily + (m.streakBonus || 0);
  return `<header class="pk-head">
    <div class="pk-count"><b>${pkNum(m.packs)}</b><span>pack${m.packs === 1 ? "" : "s"}</span></div>
    <div class="pk-meta">
      <p class="pk-timer">${full ? `Full: the timer stops at ${m.cap}. Open some and it starts again.` : `Next pack in <b id="pk-next">${pkClock(m.next - Date.now())}</b> <span class="muted">· one every ${c.timer.hours} h, up to ${m.cap}</span>`}</p>
      <p class="pk-dust"><b>${pkNum(m.dust)}</b> ${esc(c.dust.name)} <span class="muted">·</span> score <b>${pkNum(pkScoreAll())}</b>${py ? ` <span class="muted">· a ${esc(py.name)} within <b>${Math.max(1, c.pity.packs - (m.dry || 0))}</b> pack${c.pity.packs - (m.dry || 0) === 1 ? "" : "s"}</span>` : ""}</p>
    </div>
    <div class="pk-claims">
      ${m.daily ? `<button type="button" class="btn primary pk-today" data-action="pk-claim" data-v="daily">Take today's ${today} pack${today === 1 ? "" : "s"}${skOn ? `<small>Day ${day((m.streak || 0) + 1)} of ${sk.days} in a row${m.streakBonus ? ` · ${m.streakBonus} of them for the streak` : ""}</small>` : ""}</button>`
        : c.daily ? `<span class="pk-later">Today's packs are yours${skOn && m.streak ? ` · day ${day(m.streak)} of ${sk.days} in a row` : ""}. More in <b id="pk-day">${pkClock(m.dayEnds - Date.now())}</b></span>` : ""}
      ${m.gift ? `<button type="button" class="btn pk-gift" data-action="pk-claim" data-v="gift">A gift: ${m.gift.packs} pack${m.gift.packs === 1 ? "" : "s"}${m.gift.note ? `<small>${esc(m.gift.note)}</small>` : ""}</button>` : ""}
    </div>
  </header>`;
}
function pkHTML() {
  if (!API.on) return "";
  if (!API.user) return `<div class="pk-empty"><h2>Packs</h2><p>Open packs of servants and Craft Essences, fill an album and trade with friends. Packs are kept on the server, so you need an account.</p><button type="button" class="btn primary" data-action="acct">Sign in or make an account</button></div>`;
  if (!PK.loaded) return `<div class="pk-empty"><h2>Packs</h2><p>${PK.err ? esc(PK.err) + ` <button type="button" class="btn ghost sm" data-action="pk-reload">Try again</button>` : "Loading…"}</p></div>`;
  const tr = PK.me.trades || {};
  const body = PK.view === "album" ? pkAlbumHTML() : PK.view === "rewards" ? pkRewardsHTML() : PK.view === "friends" ? pkFriendsHTML() : PK.view === "trades" && PK.cfg.trades ? pkTradesHTML() : PK.view === "market" ? pkMarketHTML() : PK.view === "owner" && PK.owner ? pkOwnerHTML() : pkShelfHTML();
  const ready = pkReady().length;
  return `${pkHeadHTML()}
    <div class="pk-bar"><nav class="seg pk-tabs" role="tablist" aria-label="Packs">${pkTab("open", "Open")}${pkTab("album", "Album", pkAlbumCount("sv"))}${pkTab("rewards", "Rewards", ready ? ready + " ready" : "")}${pkTab("friends", "Friends")}${PK.cfg.trades ? pkTab("trades", "Trades", tr.inbox ? tr.inbox + " new" : "") : ""}${(PK.cfg.market && PK.cfg.market.on) || (PK.cfg.shop && PK.cfg.shop.on) ? pkTab("market", "Market") : ""}${PK.owner ? pkTab("owner", "Owner") : ""}</nav>${pkSoundBtn()}</div>
    <div class="pk-body">${body}</div>`;
}
function pkRender() {
  const box = document.getElementById("packs"); if (!box || S.tab !== "packs") return;
  const a = document.activeElement, keep = a && box.contains(a) ? pkFocusKey(a) : null, y = window.scrollY;
  box.innerHTML = pkHTML(); PK.winKey = pkWinKey(); pkDot();
  if (keep) { const el = box.querySelector(keep); if (el) { el.focus({preventScroll: true}); if (el.tagName === "INPUT" && /^(text|search)$/.test(el.type)) { const n = el.value.length; try { el.setSelectionRange(n, n); } catch (e) {} } } }
  if (Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y);
}
function pkFocusKey(a) {
  if (a.dataset.pkIn) return `[data-pk-in="${CSS.escape(a.dataset.pkIn)}"]`;
  if (a.dataset.action) return `[data-action="${a.dataset.action}"]` + ["v", "no", "id", "k"].map((k) => a.dataset[k] != null ? `[data-${k}="${CSS.escape(a.dataset[k])}"]` : "").join("");
  return null;
}

/* ---------- Open ---------- */
function pkOddsHTML(p) {
  const o = PK.cfg.odds.find((x) => x.id === p.id); if (!o) return "";
  return o.kinds.map((k) => {
    const row = (t) => `<tr${pkTierAttr(t)} style="${pkTierStyle(t)}"><th><i class="pk-dot"></i>${esc(t.name)}</th><td>${k.card[t.id] != null ? k.card[t.id] + "%" : "–"}</td>${k.last ? `<td>${k.last[t.id] != null ? k.last[t.id] + "%" : "–"}</td>` : ""}</tr>`;
    const feat = (k.feat || []).map(([id, c, l]) => `<li>${pkThumb(id)}<span><b>${esc(pkInfo(id).n)}</b><small>${c}% each card${l != null ? ` · ${l}% the last card` : ""}</small></span></li>`).join("");
    return `<table class="pk-odds"><caption>${k.ce ? "Craft Essences" : "Servants"}${o.kinds.length > 1 ? ` (${k.share}% of cards)` : ""}</caption><thead><tr><th>Tier</th><td>Each card</td>${k.last ? "<td>Last card</td>" : ""}</tr></thead><tbody>${pkTiers().slice().reverse().filter((t) => k.card[t.id] != null || (k.last && k.last[t.id] != null)).map(row).join("")}</tbody></table>${feat ? `<ul class="pk-odds-feat" aria-label="Featured">${feat}</ul>` : ""}`;
  }).join("") + pkPityHTML() + pkSupOddsHTML() + (PK.cfg.god && PK.cfg.god.odds > 0 && (!PK.cfg.god.packs.length || PK.cfg.god.packs.includes(p.id)) ? `<p class="muted">${esc(PK.cfg.god.name || "God pack")}: 1 in ${pkNum(PK.cfg.god.odds)} packs, every card by its own chances.</p>` : "");
}
// Super and Ultra cards: their odds a card and what they're worth (only when on)
function pkSupOddsHTML() {
  const on = (PK.cfg.sup || []).map((x, i) => [x, i + 1]).filter(([x]) => x.odds > 0).reverse();
  return on.length ? `<p class="pk-sup-odds">${on.map(([x, l]) => `<span class="pk-supw sup-${l}">${esc(x.name)}</span> 1 in ${pkNum(x.odds)} cards, worth ×${x.mult}`).join(" · ")}. Any card can come out as one.</p>` : "";
}
// pity, said as it works: the Nth pack in a row without the tier has one
function pkPityHTML() {
  const py = PK.cfg.pity; if (!py || !py.packs) return "";
  const t = esc((pkTierBy(py.tier) || {}).name || ""), k = py.packs - 1;
  return `<p class="muted">Pity: ${k < 1 ? `every pack's last card is a ${t} or better.` : `when ${k} pack${k === 1 ? "" : "s"} in a row ${k === 1 ? "has" : "have"} had no ${t} or better, the next one's last card is one.`}</p>`;
}
// a pack's cover: a servant's art or a class emblem the owner picked, over its colour
function pkCoverHTML(p) {
  const cv = p.cover || {}, f = (p.feat && p.feat.cards) || [], no = cv.no || f.find((id) => !pkIsCe(id)) || f[0] || 0, a = no ? pkInfo(no) : null, art = a && (a.art || a.face);
  return (art ? `<img class="pk-box-art" src="${esc(art)}" alt="" loading="lazy" draggable="false">` : "") + (cv.cls && CLASS_LOGO[cv.cls] ? `<img class="pk-box-cls" src="${CLASS_LOGO[cv.cls]}" alt="" draggable="false">` : "");
}
const pkBoxHTML = (p, k) => `<i class="pk-box-foil"></i>${pkCoverHTML(p)}<span class="pk-box-n">${esc(p.name)}</span><span class="pk-box-k">${k}</span>`;
function pkShelfHTML() {
  const m = PK.me, t = pkNow(), packs = PK.cfg.packs.filter((p) => p.on && pkWin(p, t) !== "over");
  const card = (p) => {
    const soon = pkWin(p, t) === "soon", can = soon ? 0 : Math.floor(m.packs / p.cost), many = Math.min(10, can), last = p.last ? pkTierBy(p.last) : null;
    const f = (p.feat && p.feat.cards) || [];
    const when = soon ? `<p class="pk-when">Opens in <b data-pk-left="${p.from}">${pkLeft(p.from - t)}</b></p>` : p.to ? `<p class="pk-when">Ends in <b data-pk-left="${p.to}">${pkLeft(p.to - t)}</b></p>` : "";
    const feat = f.length ? `<p class="pk-feat-l"><span>Featured</span>${f.slice(0, 6).map((id) => pkThumb(id)).join("")}${f.length > 6 ? `<small>+${f.length - 6}</small>` : ""}</p>` : "";
    const what = [p.ce >= 100 ? "Craft Essences" : p.ce > 0 ? p.ce + "% Craft Essences" : "", p.classes.length ? p.classes.join(", ") + " only" : "", p.only.length ? p.only.length + (p.only.length === 1 ? " servant" : " servants") : "", p.onlyCe.length ? p.onlyCe.length + (p.onlyCe.length === 1 ? " Craft Essence" : " Craft Essences") : ""].filter(Boolean).join(" · ");
    return `<li class="pk-pack${soon ? " soon" : ""}${f.length || p.to ? " banner" : ""}" style="--pc:${p.color}">
      <div class="pk-box" aria-hidden="true">${pkBoxHTML(p, p.size)}</div>
      <div class="pk-pack-t"><h3>${esc(p.name)}</h3>${when}${feat}
        <p>${p.size} card${p.size === 1 ? "" : "s"} · ${p.cost === 1 ? "1 pack" : p.cost + " packs"}${last ? ` · the last is ${esc(last.name)} or better` : ""}${what ? " · " + esc(what) : ""}</p>
        <div class="pk-pack-go"><button type="button" class="btn primary" data-action="pk-open" data-id="${esc(p.id)}" data-n="1"${can < 1 ? " disabled" : ""}>Open</button>${many > 1 ? `<button type="button" class="btn ghost" data-action="pk-open" data-id="${esc(p.id)}" data-n="${many}">Open ${many}</button>` : ""}
        <button type="button" class="btn ghost sm" data-action="pk-odds" data-id="${esc(p.id)}" aria-expanded="${PK.odds === p.id}">Chances</button></div>
        ${PK.odds === p.id ? pkOddsHTML(p) : ""}</div>
    </li>`;
  };
  return `<ul class="pk-shelf">${packs.map(card).join("")}</ul>
    <p class="pk-note muted">The server draws every card, by the chances shown. A card's first copy goes in your album; more of it can be broken into ${esc(PK.cfg.dust.name)}, which craft the card you want (Craft Essences are worth ${PK.cfg.ce.worth}% of a servant).${m.opened ? ` You've opened ${pkNum(m.opened)} pack${m.opened === 1 ? "" : "s"}.` : ""}</p>`;
}

/* ---------- Rewards: class sets and milestones (the streak is in the head) ---------- */
const pkReady = () => { const m = PK.me, got = new Set((m && m.got) || []); return ((m && m.rewards) || []).filter((r) => r[1] >= r[2] && !got.has(r[0])).concat(((m && m.missions) || []).filter((r) => r[1] >= r[2] && !r[5])); };
// a mission in words
function pkMisText(x) {
  const n = x.n, s = (w) => n === 1 ? w : w + "s", t = pkTierBy(x.tier);
  return x.kind === "open" ? `Open ${n} ${s("pack")}` : x.kind === "tier" ? `Turn up ${n === 1 ? (/^[aeiou]/i.test(t ? t.name : "top") ? "an" : "a") : n} ${t ? esc(t.name) : "top"} ${s("card")} or better` : x.kind === "new" ? `Add ${n === 1 ? "a" : n} new ${s("card")} to your album`
    : x.kind === "break" ? `Break ${n} ${s("card")} into ${esc(PK.cfg.dust.name)}` : x.kind === "craft" ? `Craft ${n === 1 ? "a" : n} ${s("card")}` : `Make ${n === 1 ? "a" : n} ${s("trade")} with a friend`;
}
const PK_CLASS_ORDER = ["Saber", "Archer", "Lancer", "Rider", "Caster", "Assassin", "Berserker", "Shielder", "Ruler", "Avenger", "Moon Cancer", "Alter Ego", "Foreigner", "Pretender", "Beast", "UnBeast"];
function pkRewardsHTML() {
  const m = PK.me, c = PK.cfg, rw = m.rewards || [], got = new Set(m.got || []), ready = pkReady();
  const act = (r) => got.has(r[0]) || r[5] ? `<span class="pk-rw-got">Taken</span>` : r[1] >= r[2] ? `<button type="button" class="btn primary sm" data-action="pk-reward" data-v="${esc(r[0])}">Take ${esc(pkPrize(r[3], r[4]))}</button>` : `<span class="pk-rw-p">${esc(pkPrize(r[3], r[4]))}</span>`;
  const bar = (r) => `<span class="pk-rw-bar"><i style="--p:${r[2] ? Math.min(1, r[1] / r[2]) : 0}"></i></span>`;
  const h = pkHave(); let n = 0; for (const [id, k] of h) if (k > 0 && pkTierOfNo(id)) n++;
  const miles = rw.filter((r) => r[0].startsWith("m:"));
  const sets = new Map();
  rw.filter((r) => r[0].startsWith("s:")).forEach((r) => { const [, cls, t] = r[0].split(":"); if (!sets.has(cls)) sets.set(cls, []); sets.get(cls).push(Object.assign(r.slice(), {t: t})); });
  const order = (cls) => { const i = PK_CLASS_ORDER.indexOf(cls); return i < 0 ? 99 : i; };
  const clsCard = ([cls, list]) => {
    list.sort((a, b) => pkTierIx(b.t) - pkTierIx(a.t));
    const done = list.filter((r) => r[1] >= r[2]).length;
    return `<li class="pk-set"><h4>${CLASS_LOGO[cls] ? `<img src="${CLASS_LOGO[cls]}" alt="" loading="lazy">` : ""}${esc(cls)}<small>${done} of ${list.length} done</small></h4>
      <ul>${list.map((r) => { const t = pkTierBy(r.t) || {name: r.t}; return `<li class="${got.has(r[0]) ? "got" : r[1] >= r[2] ? "ready" : ""}"${pkTierAttr(t)} style="${pkTierStyle(t)}">
        <button type="button" class="pk-rw-go" data-action="pk-set-go" data-v="${esc(cls)}" data-k="${esc(r.t)}" aria-label="${esc(cls)}, ${esc(t.name)}: ${r[1]} of ${r[2]}. Show them in the album"><i class="pk-dot"></i>${esc(t.name)}<small>${r[1]}/${r[2]}</small></button>${bar(r)}${act(r)}</li>`; }).join("")}</ul></li>`;
  };
  const sk = c.streak || {}, mis = m.missions || [];
  const misRow = (r) => { const x = c.missions.find((y) => "d:" + y.id === r[0]); return x ? `<li class="${r[5] ? "got" : r[1] >= r[2] ? "ready" : ""}"><span class="pk-mis-t">${pkMisText(x)}<small>${r[1]}/${r[2]}</small></span>${bar(r)}${act(r)}</li>` : ""; };
  return `<div class="pk-rw">
    <div class="pk-rw-top"><p>${ready.length ? `<b>${ready.length} reward${ready.length === 1 ? "" : "s"} ready.</b>` : "Finish a class's servants in a tier, or collect more different cards, and take what it brings here."}${sk.days > 0 && c.daily > 0 ? ` <span class="muted">Taking today's packs ${sk.days} days in a row brings ${sk.packs} more on the ${sk.days}th.</span>` : ""}</p>
      ${ready.length > 1 ? `<button type="button" class="btn primary" data-action="pk-reward-all">Take them all: ${esc(pkPrize(ready.reduce((a, r) => a + r[3], 0), ready.reduce((a, r) => a + r[4], 0)))}</button>` : ""}</div>
    ${mis.length ? `<section class="pk-rw-s"><h3>Today <small>new missions in <b id="pk-mis-day">${pkClock(m.dayEnds - Date.now())}</b></small></h3><ul class="pk-mis">${mis.map(misRow).join("")}</ul></section>` : ""}
    ${miles.length ? `<section class="pk-rw-s"><h3>Different cards <small>you have ${pkNum(n)}</small></h3>
      <ol class="pk-miles">${miles.map((r) => `<li class="${got.has(r[0]) ? "got" : r[1] >= r[2] ? "ready" : ""}"><b>${pkNum(r[2])}</b>${bar(r)}${act(r)}</li>`).join("")}</ol></section>` : ""}
    ${sets.size ? `<section class="pk-rw-s"><h3>Class sets <small>every servant of a class in a tier</small></h3>
      <ul class="pk-sets">${[...sets].sort((a, b) => order(a[0]) - order(b[0]) || a[0].localeCompare(b[0])).map(clsCard).join("")}</ul></section>` : ""}
    ${!miles.length && !sets.size && !mis.length ? `<p class="muted">There are no rewards right now.</p>` : ""}
  </div>`;
}

/* ---------- Album ---------- */
const pkKindList = (kind) => pkList().filter((l) => pkIsCe(l[0]) === (kind === "ce"));
function pkAlbumCount(kind) { const h = pkHave(), l = pkKindList(kind); return l.filter((x) => h.get(x[0]) > 0).length + "/" + l.length; }
function pkAlbumRows() {
  const h = pkHave(), f = PK.f, q = f.q.trim().toLowerCase();
  // (Super and Ultra: your own, as cards of their own)
  const from = f.have === "sup" ? [...h].filter(([id, n]) => n > 0 && pkSupOf(id) && pkIsCe(id) === (f.kind === "ce") && pkTierOfNo(id)).map(([id]) => [id, pkTierOfNo(id)]) : pkKindList(f.kind);
  return from.map((l) => Object.assign(pkInfo(l[0]), {t: l[1], have: h.get(l[0]) || 0}))
    .filter((x) => (!f.tier || x.t === f.tier) && (!f.cls || x.c === f.cls) && (f.have === "all" || f.have === "sup" || (f.have === "have" ? x.have > 0 : f.have === "missing" ? !x.have : x.have > 1)) && (!q || x.n.toLowerCase().includes(q)))
    .sort((a, b) => (b.sup || 0) - (a.sup || 0) || pkTierIx(b.t) - pkTierIx(a.t) || a.no - b.no);
}
// the Super levels you have of a card: [level, copies]
const pkSupsOf = (id, h) => { h = h || pkHave(); const out = []; for (let l = 1; l <= 2; l++) { const n = h.get(id + l * PK_SUP) || 0; if (n > 0) out.push([l, n]); } return out; };
function pkAlbumHTML() {
  const f = PK.f, h = pkHave(), list = pkKindList(f.kind), have = list.filter((l) => h.get(l[0]) > 0).length, rows = pkAlbumRows();
  const extras = list.reduce((s, l) => s + Math.max(0, (h.get(l[0]) || 0) - pkKeep(l[0])) * pkBreakVal(l[0]), 0);
  const tierBtn = (t) => { const all = list.filter((l) => l[1] === t.id).length, got = list.filter((l) => l[1] === t.id && h.get(l[0]) > 0).length;
    return all ? `<button type="button" class="pk-chip"${pkTierAttr(t)} style="${pkTierStyle(t)}" data-action="pk-f-tier" data-v="${esc(t.id)}" aria-pressed="${f.tier === t.id}"><i class="pk-dot"></i>${esc(t.name)} <small>${got}/${all}</small></button>` : ""; };
  const classes = f.kind === "sv" ? Array.from(new Set(list.map((l) => pkInfo(l[0]).c).filter(Boolean))).sort() : [];
  const show = new Set(PK.me.show || []);
  const cell = (x) => `<li><button type="button" class="pk-c${x.have ? "" : " none"}${pkSupCls(x.id)}"${pkTierAttr(pkTierBy(x.t))} style="${pkTierStyle(pkTierBy(x.t))}" data-action="pk-card" data-no="${x.id}" aria-label="${esc(x.n)}, ${esc((pkTierBy(x.t) || {}).name || "")}${x.have ? ", " + x.have + " card" + (x.have === 1 ? "" : "s") + (pkNp(x.id, x.have) ? ", NP" + pkNp(x.id, x.have) : "") : ", not yet"}">${x.face ? `<img src="${esc(x.face)}" alt="" loading="lazy">` : `<span>${esc(x.n.slice(0, 2))}</span>`}${x.have > 1 ? `<b>${pkNp(x.id, x.have) > 1 ? "NP" + pkNp(x.id, x.have) + (x.have > pkKeep(x.id) ? " +" + (x.have - pkKeep(x.id)) : "") : "×" + x.have}</b>` : ""}${show.has(x.id) ? `<i class="pk-star" aria-hidden="true">★</i>` : ""}${!x.sup ? pkSupsOf(x.id, h).map(([l]) => `<i class="pk-supm sup-${l}" title="You have its ${esc(pkSupName(l))} card">${esc(pkSupName(l).slice(0, 1))}</i>`).join("") : ""}</button></li>`;
  return `<div class="pk-album">
    <div class="pk-album-top"><div class="seg" role="group" aria-label="Which album"><button type="button" data-action="pk-f-kind" data-v="sv" aria-pressed="${f.kind === "sv"}">Servants <small>${pkAlbumCount("sv")}</small></button><button type="button" data-action="pk-f-kind" data-v="ce" aria-pressed="${f.kind === "ce"}">Craft Essences <small>${pkAlbumCount("ce")}</small></button></div>${pkLookHTML()}</div>
    <div class="pk-prog"><p><b>${have}</b> of ${list.length} ${f.kind === "ce" ? "Craft Essences" : "servants"} <span class="muted">(${list.length ? Math.floor(have / list.length * 100) : 0}%)</span></p><i style="--p:${list.length ? have / list.length : 0}"></i>
      ${extras ? `<button type="button" class="btn ghost sm" data-action="pk-break-all" data-v="${f.kind}">Break every extra: +${pkNum(extras)} ${esc(PK.cfg.dust.name)}</button>` : ""}</div>
    <div class="pk-filt">
      <div class="pk-chips"><button type="button" class="pk-chip" data-action="pk-f-tier" data-v="" aria-pressed="${!f.tier}">Every tier</button>${pkTiers().slice().reverse().map(tierBtn).join("")}</div>
      ${classes.length ? `<label class="pk-fl"><span class="sr">Class</span><select data-pk-in="cls"><option value="">Every class</option>${classes.map((c) => `<option${f.cls === c ? " selected" : ""}>${esc(c)}</option>`).join("")}</select></label>` : ""}
      <label class="pk-fl"><span class="sr">Show</span><select data-pk-in="have">${[["all", "Everything"], ["have", "Yours"], ["missing", "Not yet"], ["extra", "With extras"]].concat([...h].some(([id, n]) => n > 0 && pkSupOf(id)) || f.have === "sup" ? [["sup", "Your " + pkSupName(1) + " and " + pkSupName(2) + " cards"]] : []).map((o) => `<option value="${o[0]}"${f.have === o[0] ? " selected" : ""}>${o[1]}</option>`).join("")}</select></label>
      <label class="pk-fl pk-q"><span class="sr">Find</span><input type="search" data-pk-in="q" placeholder="${f.kind === "ce" ? "Find a Craft Essence" : "Find a servant"}" value="${esc(f.q)}"></label>
    </div>
    ${rows.length ? `<ul class="pk-grid">${rows.map(cell).join("")}</ul>` : `<p class="muted">Nothing fits that.</p>`}
  </div>`;
}

/* ---------- Friends ---------- */
async function pkBoardLoad(force) {
  if (!API.user || (!force && PK.board && Date.now() - PK.boardAt < 120000)) return PK.board;
  try { const j = await api("GET", "gacha/board"); PK.board = j.board; PK.boardAt = Date.now(); } catch (e) { PK.board = PK.board || []; }
  return PK.board;
}
function pkFriendsHTML() {
  if (!PK.board) { pkBoardLoad(true).then(pkRender); return `<p class="muted">Loading…</p>`; }
  const sv = pkKindList("sv").length, ce = pkKindList("ce").length, top = pkTiers()[pkTiers().length - 1] || {name: ""};
  // (by score: Noyr, "Rank by score"; then album size)
  const rows = PK.board.slice().sort((a, b) => (b.pts || 0) - (a.pts || 0) || ((b.sv || 0) + (b.ce || 0)) - ((a.sv || 0) + (a.ce || 0)) || (b.top || 0) - (a.top || 0));
  const mine = PK.me.show || [];
  const row = (r, i) => `<li class="pk-bd${r.me ? " me" : ""}"><span class="pk-bd-n">${i + 1}</span><span class="pk-bd-who"><b>${pkWho(r.name, r.bot)}${r.me ? " (you)" : ""}</b><small>${pkNum(r.opened || 0)} packs opened</small></span>
    <span class="pk-bd-s pk-bd-pts"><b>${pkNum(r.pts || 0)}</b><small>score</small></span><span class="pk-bd-s"><b>${r.sv || 0}</b><small>of ${sv} servants</small></span><span class="pk-bd-s"><b>${r.ce || 0}</b><small>of ${ce} Craft Essences</small></span><span class="pk-bd-s"${pkTierAttr(top)} style="${pkTierStyle(top)}"><b>${r.top || 0}</b><small>${esc(top.name)}</small></span>
    <span class="pk-bd-show">${(r.show || []).map((id) => pkThumb(id)).join("") || `<span class="muted">No showcase</span>`}</span>
    ${!r.me && PK.cfg.trades ? `<button type="button" class="btn ghost sm" data-action="pk-t-with" data-id="${esc(r.id)}">Trade</button>` : ""}</li>`;
  return `<div class="pk-friends">
    <section class="pk-myshow"><h3>Your showcase</h3><p class="muted">Up to three cards your friends see here and on the Friends page. Pick them from a card in your Album.</p>
      <div class="pk-show-row">${[0, 1, 2].map((k) => mine[k] ? `<button type="button" class="pk-show-slot" data-action="pk-card-go" data-no="${mine[k]}">${pkCardHTML(mine[k], pkTierOfNo(mine[k]))}</button>` : `<span class="pk-show-slot empty">Empty</span>`).join("")}</div></section>
    <h3>${pkBots().length ? "Players" : "You and your friends"}</h3>
    <ol class="pk-board">${rows.map(row).join("")}</ol>${rows.length > 1 ? "" : `<p class="muted">None of your friends has opened a pack yet. Friends are added on the Friends page.</p>`}
    ${PK.feed ? "" : `<p class="muted">Your activity is off, so friends don't hear about your best pulls. Turn it on in your account.</p>`}
  </div>`;
}
// the Friends page: each friend's showcase next to their name
const renderFriends81 = renderFriends;
renderFriends = function () {
  const r = renderFriends81.apply(this, arguments);
  try {
    if (!API.user || S.tab !== "friends") return r;
    if ((!PK.board || Date.now() - PK.boardAt > 120000) && !PK.boardBusy) { PK.boardBusy = true; pkBoardLoad(true).then(() => { PK.boardBusy = false; renderFriends(); }); }
    if (!PK.board || !PK.board.some((b) => !b.me && (b.show || []).length)) return r;
    if (!PK.cfg) { if (!PK.busy) pkLoad().then(() => { if (PK.cfg) renderFriends(); }); return r; }
    const by = new Map(PK.board.map((b) => [b.id, b]));
    document.querySelectorAll("#friends .fr-card").forEach((li) => {
      const k = li.querySelector("[data-id]"), b = k && by.get(k.dataset.id); if (!b || b.me || !(b.show || []).length || li.querySelector(".pk-fshow")) return;
      const who = li.querySelector(".fr-who"); if (who) who.insertAdjacentHTML("beforeend", `<span class="pk-fshow" title="${esc(b.name)}'s pack showcase">${b.show.map((x) => pkThumb(x)).join("")}</span>`);
    });
  } catch (e) { console.error(e); }
  return r;
};
// what friends hear: a top-tier servant pulled from a pack
const feedLine81 = feedLine;
feedLine = function (it) {
  if (it.kind !== "pulled") return feedLine81.apply(this, arguments);
  const d = it.data || {}, no = Number(d.sid), base = pkBase(no), a = pkIsCe(no) ? null : typeof ATLAS_BY_NO !== "undefined" ? ATLAS_BY_NO.get(base) : null;
  const ce = pkIsCe(no) && typeof CE_BY_NO !== "undefined" ? CE_BY_NO.get(base - PK_CE) : null, nm = a ? a.n : ce ? ce.n : pkIsCe(no) ? "a Craft Essence" : "a servant";
  // (0.74.0: a Super or Ultra says so, first)
  return `<b>${pkWho(it.user.name, it.user.bot)}</b> pulled ${d.sup ? `a <b class="pk-supw sup-${pkSupOf(no) || 1}">${esc(d.sup)}</b> ` : ""}<b>${esc(nm)}</b> from a pack${d.tier ? ` (${esc(d.tier)})` : ""}`;
};

/* ---------- opening: the stage ---------- */
function pkStageHTML(st) {
  const p = st.pack, many = st.cards.length > 10;
  if (st.phase === "pack") {
    const best = st.cards.reduce((b, c) => Math.max(b, pkTierIx(c.t)), -1), bt = pkTiers()[best];
    const seg = Array.from({length: 12}, (_, j) => `<i style="--j:${j};--jr:${11 - j}"></i>`).join("");
    const cracks = `<svg class="pk-crack" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true"><path style="--d:0" d="M52 22 L46 44 L57 61 L47 83"/><path style="--d:1" d="M47 83 L55 104 L44 126 L50 140"/><path style="--d:1" d="M57 61 L74 70 L88 66"/><path style="--d:2" d="M46 44 L28 52 L14 47"/><path style="--d:2" d="M55 104 L70 114 L83 129"/><path style="--d:3" d="M44 126 L28 131"/></svg>`;
    return `<div class="pk-stage-in pack" style="--pc:${p.color}">${pkSoundBtn(true)}
    <div class="pk-seal-w"${bt ? pkTierAttr(bt) + ` style="${pkTierStyle(bt)}"` : ""}>
      <button type="button" class="pk-sealed" data-action="pk-tear" aria-label="Open the ${esc(p.name)}${st.n > 1 ? " (" + st.n + ")" : ""}"${st.busy ? ` aria-busy="true"` : ""}>${pkBoxHTML(p, st.n > 1 ? "×" + st.n : p.size)}
        <span class="pk-strip" aria-hidden="true">${seg}</span><span class="pk-rip" aria-hidden="true"><i></i></span>
        <span class="pk-fx" aria-hidden="true">${cracks}<i class="pk-leak"></i><i class="pk-heat"></i><i class="pk-gl a"></i><i class="pk-gl b"></i><i class="pk-gl c"></i><i class="pk-rb"></i></span></button>
      <span class="pk-embers" aria-hidden="true">${Array.from({length: 10}, (_, j) => `<i style="--e:${j}"></i>`).join("")}</span>
      ${st.god ? `<span class="pk-godtag" aria-hidden="true">${esc(PK.cfg.god.name || "God pack")}</span>` : ""}
    </div>
    <p class="pk-hint">${st.busy ? "Drawing your cards…" : "Drag across the top to tear it open, or tap it"}</p></div>`;
  }
  const all = st.flipped.size >= st.cards.length, n = pkTiers().length;
  const cards = st.cards.map((c, i) => {
    const on = st.flipped.has(i), ix = pkTierIx(c.t), lab = on ? esc(pkInfo(c.no).n) + ", " + esc((pkTierBy(c.t) || {}).name || "") + ": open its page" : "Card " + (i + 1) + ", face down: turn it over";
    const tb = pkTierBy(c.t);
    return `<li style="--i:${i}"><button type="button" class="pk-flip${on ? " on" : ""}${ix === n - 1 ? " is-top" : ix === n - 2 && n > 2 ? " is-hi" : ""}${c.sup ? " is-sup sup-" + c.sup : ""}${st.rise === i ? " rise" : ""}" data-action="pk-flip" data-k="${i}" aria-label="${lab}">
      <span class="pk-back" aria-hidden="true"><i></i>${on ? "" : `<span class="pk-peel"${tb ? pkTierAttr(tb) + ` style="${pkTierStyle(tb)}"` : ""}><i class="u"></i><i class="f"></i></span>`}</span><span class="pk-face">${pkCardHTML(c.no, c.t, c)}</span></button></li>`;
  }).join("");
  const sum = () => {
    const by = new Map(); st.cards.forEach((c) => by.set(c.t, (by.get(c.t) || 0) + 1));
    const nw = st.cards.filter((c) => c.isNew).length, can = Math.floor(PK.me.packs / p.cost);
    const sups = [2, 1].map((l) => [l, st.cards.filter((c) => c.sup === l).length]).filter((e) => e[1]);
    return `<div class="pk-sum"><p>${sups.map(([l, k]) => `<b class="pk-supw sup-${l}">${k > 1 ? k + " × " : ""}${esc(pkSupName(l))}!</b> · `).join("")}${st.god ? `<b class="pk-godline">${esc(PK.cfg.god.name || "God pack")}!</b> · ` : ""}${nw ? `<b>${nw} new</b> · ` : ""}${pkTiers().slice().reverse().filter((t) => by.get(t.id)).map((t) => `<span${pkTierAttr(t)} style="${pkTierStyle(t)}"><i class="pk-dot"></i>${by.get(t.id)} ${esc(t.name)}</span>`).join(" ")}</p>
      <div>${can >= 1 ? `<button type="button" class="btn primary" data-action="pk-again">Open another</button>` : ""}<button type="button" class="btn ghost" data-action="pk-done">Done</button></div></div>`;
  };
  const bt = st.burst != null ? pkTierBy(st.cards[st.burst].t) : null, bs = st.burst != null ? st.cards[st.burst].sup || 0 : 0;
  const burst = bt ? `<div class="pk-burst${st.burstTop ? " top" : ""}${bs ? " sup sup-" + bs : ""}"${pkTierAttr(bt)} style="${pkTierStyle(bt)}" aria-hidden="true"><i></i><i></i></div>${bs ? `<b class="pk-sup-call sup-${bs}" aria-hidden="true">${esc(pkSupName(bs))}!</b>` : ""}` : "";
  return `<div class="pk-stage-in cards${many ? " many" : ""}${bt ? " bursting" : ""}" style="--pc:${p.color}">${burst}${pkSoundBtn(true)}
    <ul class="pk-row">${cards}</ul>
    ${all ? sum() : `<div class="pk-sum"><button type="button" class="btn primary" data-action="pk-flip-all">Turn them all over</button></div>`}</div>`;
}
function pkStageDraw(focusKey) {
  let el = document.getElementById("pk-stage");
  if (!PK.stage) { if (el) { el.remove(); if (!PK.cv) document.documentElement.classList.remove("pk-staged"); } return; }
  if (!el) {
    el = document.createElement("div"); el.id = "pk-stage"; el.className = "pk-stage"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Opening packs");
    document.body.appendChild(el); document.documentElement.classList.add("pk-staged");
  }
  el.innerHTML = pkStageHTML(PK.stage);
  const f = (focusKey && el.querySelector(focusKey)) || el.querySelector(".pk-flip:not(.on), [data-action='pk-tear'], [data-action='pk-again'], [data-action='pk-done']");
  if (f) f.focus({preventScroll: true});
}
async function pkOpen(id, n) {
  if (PK.stage && PK.stage.busy) return;
  const p = PK.cfg.packs.find((x) => x.id === id); if (!p) return;
  const from = PK.stage ? PK.stage.from : document.activeElement;
  PK.stage = {pack: p, n: n, cards: [], flipped: new Set(), phase: "pack", busy: true, from: from, burst: null, rise: null};
  pkStageDraw();
  const j = await pkCall("POST", "gacha/open", {pack: id, n: n});
  if (!j) { PK.stage = null; pkStageDraw(); pkRender(); return; }
  if (!PK.stage) return;
  PK.stage.cards = j.cards; PK.stage.busy = false; pkSetMe(j.me);
  PK.stage.god = j.cards.some((c) => c.god);
  PK.stage.fake = pkFakeOf(j.cards, PK.stage.god);
  // (with reduced motion, the cards come out turned over)
  if (REDUCED()) { PK.stage.phase = "cards"; PK.stage.cards.forEach((c, i) => PK.stage.flipped.add(i)); }
  pkStageDraw();
}
// a fake-out (Noyr: "Only when something big is inside"): the plain-looking pack cracks for an Epic or better, ignites
// for a Legendary, glitches for a god pack; for the owner's share of those packs (cfg.fake, %)
function pkFakeOf(cards, god) {
  if (god) return "glitch";
  // (a Super or Ultra inside: the pack always does something)
  if (cards.some((c) => c.sup)) return cards.some((c) => c.sup === 2) ? "glitch" : "fire";
  const n = pkTiers().length, best = cards.reduce((b, c) => Math.max(b, pkTierIx(c.t)), -1);
  if (n < 3 || best < n - 2 || Math.random() * 100 >= (PK.cfg.fake == null ? 100 : PK.cfg.fake)) return "";
  return best === n - 1 ? "fire" : "crack";
}
function pkTear() {
  const st = PK.stage; if (!st || st.busy || st.tearing || st.phase !== "pack") return;
  st.tearing = true;
  const el = document.querySelector("#pk-stage .pk-stage-in.pack");
  pkSound("tear");
  if (!el || REDUCED()) { st.phase = "cards"; pkStageDraw(); return; }
  const go = (ms) => setTimeout(() => { if (PK.stage === st) { st.phase = "cards"; pkStageDraw(); } }, ms);
  el.classList.add("ripped");
  if (!st.fake) { setTimeout(() => el.classList.add("torn"), 160); go(680); return; }
  // (the strip comes away, then the pack does what's in it, then it opens)
  const hold = st.fake === "glitch" ? 1700 : 1350;
  setTimeout(() => { if (PK.stage !== st) return; el.classList.add("fake", "fake-" + st.fake); pkSound(st.fake === "fire" ? "ignite" : st.fake); }, 280);
  setTimeout(() => { if (PK.stage === st) el.classList.add("torn"); }, 280 + hold);
  go(280 + hold + 520);
}
// the top tier's moment: the screen dims, light pours from behind the card, the card rises (lighter for the tier below)
// (a Super or Ultra: the card shakes face down for a moment first, then the top tier's moment, longer, whatever its tier)
function pkMoment(st, i) {
  const c = st.cards[i], ix = pkTierIx(c.t), n = pkTiers().length, sup = c.sup || 0;
  if (REDUCED() || (!sup && (n < 3 || ix < n - 2))) return false;
  const go = () => {
    if (PK.stage !== st) return;
    st.burst = i; st.burstTop = sup > 0 || ix === n - 1; st.rise = st.burstTop ? i : null; st.flipped.add(i); st.hold = null;
    pkSound("moment", st.burstTop ? 2 : 1);
    pkStageDraw(`.pk-flip[data-k="${i}"]`);
    setTimeout(() => { if (PK.stage === st && st.burst === i) { st.burst = null; st.rise = null; pkStageDraw(); } }, sup ? 1900 + 900 * sup : st.burstTop ? 1900 : 1100);
  };
  if (!sup) { go(); return true; }
  if (st.hold === i) return true;
  st.hold = i;
  const b = document.querySelector(`#pk-stage .pk-flip[data-k="${i}"]`); if (b) b.classList.add("sup-hold");
  pkSound("moment", 1);
  setTimeout(go, 900);
  return true;
}
function pkFlip(i) {
  const st = PK.stage; if (!st || st.flipped.has(i)) return;
  if (pkMoment(st, i)) return;
  st.flipped.add(i);
  pkSound("flip", Math.max(0, pkTierIx(st.cards[i].t) - (pkTiers().length - 4)));
  const b = document.querySelector(`#pk-stage .pk-flip[data-k="${i}"]`);
  if (b && st.flipped.size < st.cards.length) {
    b.classList.add("on"); b.setAttribute("aria-label", pkInfo(st.cards[i].no).n + ", " + ((pkTierBy(st.cards[i].t) || {}).name || "") + ": open its page");
    const nx = document.querySelector("#pk-stage .pk-flip:not(.on)"); if (nx) nx.focus({preventScroll: true});
  } else pkStageDraw();
}
function pkFlipAll() {
  const st = PK.stage; if (!st) return;
  const left = st.cards.map((c, i) => i).filter((i) => !st.flipped.has(i));
  if (REDUCED() || left.length > 15) {
    // (many at once: they all turn, and the best of them gets its moment)
    left.forEach((i) => st.flipped.add(i)); pkSound("flip", 0);
    const rank = (i) => (st.cards[i].sup || 0) * 100 + pkTierIx(st.cards[i].t), best = left.reduce((b, i) => (rank(i) > rank(b) ? i : b), left[0]);
    if (left.length && !REDUCED()) { st.flipped.delete(best); if (!pkMoment(st, best)) { st.flipped.add(best); pkStageDraw(); } } else pkStageDraw();
    return;
  }
  let k = 0;
  const next = () => {
    if (PK.stage !== st) return;
    const i = left[k++]; if (i == null) return;
    const big = pkTierIx(st.cards[i].t) >= pkTiers().length - 2, sup = st.cards[i].sup || 0;
    pkFlip(i); setTimeout(next, sup ? 1900 + 900 * sup : big ? 1500 : 160);
  };
  next();
}
function pkStageClose() {
  const st = PK.stage; PK.stage = null; pkStageDraw(); pkRender();
  const back = st && st.from && document.contains(st.from) ? st.from : document.querySelector('#packs [data-action="pk-open"]');
  if (back) back.focus({preventScroll: true});
}

/* ---------- tearing and peeking, by hand (Noyr: "drag our cursor across the top edge of a foil pack"; "slowly drag
   back the corner of a face-down high rarity card to glimpse the border color or the holographic foil pattern").
   - Tearing: a press near the pack's top edge and a drag across it tears the strip from the side you started on (12
     pieces lift one by one, --tp 0 to 1); most of the way across, it comes away. Let go sooner and it settles back.
     A tap or Enter still opens it at once.
   - Peeking: a face-down card's bottom-right corner drags back along its diagonal (--s, 0 to 1), showing its tier's
     colour, and the foil for the top two; let go and it falls back; drag on well past it and the card turns over.
   Transform only, a frame at a time. A tap after a drag doesn't count as a press (PK.dragged). */
(function () {
  let tr = null, pe = null, raf = 0, todo = null;
  const frame = (f) => { todo = f; if (!raf) raf = requestAnimationFrame(() => { raf = 0; const g = todo; todo = null; if (g) g(); }); };
  document.addEventListener("pointerdown", (e) => {
    if (e.button > 0 || !PK.stage) return;
    PK.dragged = false;
    // (the pack floats and tilts: a press just off its edge still counts)
    const w = e.target.closest && e.target.closest("#pk-stage .pk-seal-w"), sb = w && w.querySelector(".pk-sealed"), st = PK.stage;
    if (sb && !st.busy && !st.tearing && st.phase === "pack" && !REDUCED()) {
      const r = sb.getBoundingClientRect(); if (e.clientY - r.top > r.height * 0.34) return;
      // (no text selection or picture drag, which would cancel the pointer halfway)
      e.preventDefault();
      const dir = e.clientX < r.left + r.width / 2 ? 1 : -1, strip = sb.querySelector(".pk-strip");
      tr = {b: sb, r: r, x0: e.clientX, dir: dir, id: e.pointerId, moved: false, seg: -1};
      if (strip) strip.dataset.dir = dir > 0 ? "r" : "l";
      sb.setPointerCapture(e.pointerId); return;
    }
    const pz = e.target.closest && e.target.closest("#pk-stage .pk-flip:not(.on) .pk-peel"), fb = pz && pz.closest(".pk-flip");
    if (fb && !REDUCED() && PK.stage.burst == null) {
      const r = fb.getBoundingClientRect();
      pe = {b: fb, x0: e.clientX, y0: e.clientY, id: e.pointerId, max: r.width * 0.5, moved: false};
      fb.setPointerCapture(e.pointerId); fb.classList.add("peeling"); e.preventDefault();
    }
  });
  document.addEventListener("pointermove", (e) => {
    if (tr && e.pointerId === tr.id) {
      if (Math.abs(e.clientX - tr.x0) > 6) tr.moved = true;
      if (!tr.moved) return;
      const t = tr, p = Math.max(0, Math.min(1, t.dir > 0 ? (e.clientX - t.r.left) / t.r.width : (t.r.right - e.clientX) / t.r.width));
      t.b.classList.add("ripping");
      frame(() => t.b.style.setProperty("--tp", p.toFixed(3)));
      const seg = Math.floor(p * 12); if (seg > t.seg) { t.seg = seg; pkSound("rip"); }
      if (p >= 0.9) { tr = null; PK.dragged = true; t.b.classList.remove("ripping"); t.b.style.setProperty("--tp", "1"); pkTear(); }
      return;
    }
    if (pe && e.pointerId === pe.id) {
      const d = ((pe.x0 - e.clientX) + (pe.y0 - e.clientY)) / Math.SQRT2, raw = d / pe.max, k = pe;
      if (d > 5) pe.moved = true;
      frame(() => k.b.style.setProperty("--s", Math.max(0, Math.min(1, raw)).toFixed(3)));
      if (raw >= 1.7) {
        pe = null; PK.dragged = true; k.b.classList.remove("peeling"); k.b.style.setProperty("--s", "0");
        pkFlip(Number(k.b.dataset.k));
      }
    }
  });
  const up = (e) => {
    if (tr && e.pointerId === tr.id) { const t = tr; tr = null; if (t.moved) { PK.dragged = true; t.b.classList.remove("ripping"); t.b.style.setProperty("--tp", "0"); } }
    if (pe && e.pointerId === pe.id) { const k = pe; pe = null; k.b.classList.remove("peeling"); k.b.style.setProperty("--s", "0"); if (k.moved) PK.dragged = true; }
  };
  document.addEventListener("pointerup", up); document.addEventListener("pointercancel", up);
})();

/* ---------- a card's own view (Noyr sent a card page to go by: "where we can see the servant ID, craft essence ID,
   Score value, drop chance, how much we own"). A dialog over the page (#pk-cv): the card to drag round (transform
   only), Flip to its back, Reset; beside it, its numbers and what you can do with it. */
const pkPct = (x) => { const v = x * 100; return (v >= 99.995 ? "100" : v >= 10 ? v.toFixed(1).replace(/\.0$/, "") : v >= 1 ? v.toFixed(2) : v >= 0.001 ? v.toPrecision(3) : v.toExponential(1)) + "%"; };
const pkOneIn = (x) => x > 0 && x <= 0.5 ? " <small>(1 in " + pkNum(Math.max(2, Math.round(1 / x))) + ")</small>" : "";
// a card's chance in a pack type: each card, the last card, and at least one in a pack (pity not counted)
function pkChance(id, p) {
  // (a Super or Ultra: the card's own chance, times its level's roll; Ultra is rolled first)
  const l = pkSupOf(id);
  if (l) {
    const b = pkChance(pkBase(id), p), s = PK.cfg.sup || [], q = (k) => (s[k - 1] && s[k - 1].odds > 0 ? 1 / s[k - 1].odds : 0);
    const f = l === 2 ? q(2) : (1 - q(2)) * q(1); if (!b || !f) return null;
    const card = b.card * f, last = b.last * f;
    return {card: card, last: last, pack: 1 - Math.pow(1 - card, p.size - 1) * (1 - last), feat: b.feat};
  }
  const o = PK.cfg.odds.find((x) => x.id === p.id), t = pkTierOfNo(id); if (!o || !t) return null;
  const ce = pkIsCe(id), feat = (p.feat && p.feat.cards) || [];
  const fits = feat.includes(id) || (ce ? !p.onlyCe.length || p.onlyCe.includes(id - PK_CE)
    : (!p.classes.length || p.classes.includes(PK.cfg.classes[(PK.cfg.svClass || {})[id]])) && (!p.only.length || p.only.includes(id)));
  const k = fits && o.kinds.find((x) => x.ce === ce), n = k && k.count ? k.count[t] || 0 : 0; if (!n) return null;
  const fl = feat.filter((x) => pkIsCe(x) === ce && pkTierOfNo(x) === t), rest = n - fl.length, share = (p.feat && p.feat.share || 0) / 100;
  const within = !fl.length ? 1 / n : fl.includes(id) ? (rest ? share : 1) / fl.length : (1 - share) / rest;
  const one = (pct) => (pct || 0) / 100 * within * k.share / 100;
  const card = one(k.card[t]), last = k.last ? one(k.last[t]) : card;
  return {card: card, last: last, pack: 1 - Math.pow(1 - card, p.size - 1) * (1 - last), feat: fl.includes(id)};
}
function pkViewHTML(id) {
  const x = pkInfo(id), t = pkTierOfNo(id), tier = pkTierBy(t), n = pkHave().get(id) || 0, np = pkNp(id, n), keep = pkKeep(id), c = PK.cfg, cv = PK.cv || {};
  const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`, NPMAX = c.np || 1;
  const mine = (PK.me.cards || []).find((y) => y[0] === id), shown = (PK.me.show || []).includes(id), full = (PK.me.show || []).length >= 3;
  const cost = pkCraftCost(id), val = pkBreakVal(id), now = pkNow();
  const packs = c.packs.filter((p) => p.on && pkWin(p, now) !== "over").map((p) => [p, pkChance(id, p)]).filter((e) => e[1] && e[1].card > 0);
  const chance = packs.length ? `<ul class="pk-cv-odds">${packs.map(([p, ch]) => `<li><b>${esc(p.name)}</b>${ch.feat ? ` <i class="pk-cv-f">Featured</i>` : ""}${pkWin(p, now) === "soon" ? ` <small>(opens in ${pkLeft(p.from - now)})</small>` : ""}<br>${pkPct(ch.card)} each card${pkOneIn(ch.card)}${p.last && Math.abs(ch.last - ch.card) > 1e-12 ? ` · ${pkPct(ch.last)} the last card` : ""} · <b>${pkPct(ch.pack)}</b> a pack${pkOneIn(ch.pack)}</li>`).join("")}</ul><small class="muted">Pity isn't counted: it can only add to these.</small>`
    : `<span class="muted">${x.sup && !(sv && sv.odds) ? "Not in packs right now." : `In no pack right now${cost ? ": craft it" : ""}.`}</span>`;
  const sups = x.sup ? [] : pkSupsOf(id), sv = x.sup ? pkSupCfg(x.sup) : null;
  const sc1 = pkScore(id, 1), scMax = pkScore(id, NPMAX), stars = x.r ? "★".repeat(Math.min(5, x.r)) : "★0";
  const facts = [
    row(x.ce ? "Craft Essence No." : "Servant No.", `<b>${x.no}</b>${x.jp ? ` <small class="muted">(JP)</small>` : ""}`),
    row(x.ce ? "Kind" : "Class", `${esc(x.ce ? PK_KIND_N[(c.ceRarity[x.no] || [])[1]] || "Craft Essence" : x.c)} · ${stars}`),
    row("Tier", tier ? `<span class="pk-cv-tier"${pkTierAttr(tier)} style="${pkTierStyle(tier)}"><i class="pk-dot"></i>${esc(tier.name)}</span>` : "Not in the Packs"),
    x.sup ? row(esc(pkSupName(x.sup)), `<b class="pk-supw sup-${x.sup}">×${pkMult(id)}</b> the card's worth${sv && sv.odds ? ` · 1 in ${pkNum(sv.odds)} cards` : ""} · <button type="button" class="pk-link" data-action="pk-card" data-no="${x.base}">the usual card</button>`) : "",
    sups.length ? row("Your rare ones", sups.map(([l, k]) => `<button type="button" class="pk-link pk-supw sup-${l}" data-action="pk-card" data-no="${id + l * PK_SUP}">${esc(pkSupName(l))}${k > 1 ? " ×" + k : ""}</button>`).join(" · ")) : "",
    row("Score value", sc1 ? (x.ce || x.sup || NPMAX < 2 ? pkNum(sc1) : `${pkNum(sc1)} at NP1 · ${pkNum(scMax)} at NP${NPMAX}`) : "–"),
    row("Your score from it", n && sc1 ? `<b>${pkNum(pkScore(id, n))}</b>${np ? ` <small>(NP${np}${n > keep ? `, the other ${n - keep} add nothing` : ""})</small>` : ""}` : "–"),
    row("Drop chance", chance),
    row("You own", n ? `<b>${n}</b> ${n === 1 ? "copy" : "copies"}${np ? ` · <b>NP${np}</b>` : ""}${n > keep ? ` · ${n - keep} to spare` : ""}` : "None yet"),
    row(esc(c.dust.name), val || cost ? [val ? `a spare copy breaks into <b>${pkNum(val)}</b>` : "", cost ? `crafting one costs <b>${pkNum(cost)}</b>` : ""].filter(Boolean).join(" · ") + (cost && PK.me.dust < cost ? ` <small class="muted">(you have ${pkNum(PK.me.dust)})</small>` : "") : "–"),
    mine && mine[2] ? row("First pulled", esc(new Date(mine[2]).toLocaleString([], {dateStyle: "medium", timeStyle: "short"}))) : ""
  ].join("");
  const acts = [
    n > keep && val ? `<button type="button" class="btn ghost" data-action="pk-break" data-no="${id}">Break ${n - keep} spare: +${pkNum((n - keep) * val)}</button>` : "",
    cost ? `<button type="button" class="btn primary" data-action="pk-craft" data-no="${id}"${PK.me.dust < cost ? " disabled" : ""}>Craft one: ${pkNum(cost)}</button>` : "",
    n ? `<button type="button" class="btn ghost" data-action="pk-show" data-no="${id}"${!shown && full ? " disabled" : ""}>${shown ? "★ In your showcase" : full ? "Showcase full (3)" : "☆ Showcase"}</button>` : "",
    c.trades && typeof FR !== "undefined" && FR.friends.length ? `<button type="button" class="btn ghost" data-action="pk-ask" data-no="${id}">${n ? "Offer to a friend" : "Ask a friend"}</button>` : "",
    n && c.shop && c.shop.on && !(cv.shop) ? `<button type="button" class="btn ghost" data-action="pk-sh-form" data-no="${id}">Put it in your shop</button>` : "",
    `<button type="button" class="btn ghost" data-action="pk-cv-pc" data-no="${id}">Past Chaldea ↗</button>`
  ].filter(Boolean).join("");
  return `<div class="pk-cv-in"${pkTierAttr(tier)} style="${pkTierStyle(tier)}">
    <button type="button" class="pk-cv-x" data-action="pk-cv-x" aria-label="Close">×</button>
    <div class="pk-cv-l">
      <div class="pk-cv-stage" tabindex="0" role="img" aria-label="${esc(x.n)}'s card${cv.flip ? ", turned over" : ""}. Drag or use the arrow keys to turn it" aria-roledescription="card">
        <div class="pk-cv-card${cv.flip ? " flipped" : ""}" style="--rx:${cv.rx || 0}deg;--ry:${cv.ry || 0}deg">
          <div class="pk-cv-face">${pkCardHTML(id, t, {})}<i class="pk-cv-glare" aria-hidden="true"></i></div>
          <div class="pk-cv-back" aria-hidden="true"><span class="pk-back"><i></i></span></div>
        </div></div>
      <div class="pk-cv-ctl"><button type="button" class="btn ghost sm" data-action="pk-cv-flip">Flip</button><button type="button" class="btn ghost sm" data-action="pk-cv-reset">Reset</button><span>Drag to spin</span></div>
    </div>
    <div class="pk-cv-r">
      <h2 id="pk-cv-h"><small>${x.ce ? "CE" : "#"}${x.no}</small> ${esc(x.n)}</h2>
      <p class="pk-cv-badges">${x.sup ? `<span class="pk-cv-sup pk-supw sup-${x.sup}">${esc(pkSupName(x.sup))} ×${pkMult(id)}</span>` : ""}${tier ? `<span class="pk-cv-tb">${esc(tier.name)}</span>` : ""}${np ? `<span class="pk-cv-np">NP${np}</span>` : ""}${shown ? `<span class="pk-cv-sh">★ Showcase</span>` : ""}</p>
      <dl class="pk-cv-facts">${facts}</dl>
      <div class="pk-cv-acts">${acts}</div>
      ${cv.shop ? pkShopFormHTML(id) : ""}
    </div></div>`;
}
function pkViewDraw(focusKey) {
  let el = document.getElementById("pk-cv");
  if (!PK.cv) { if (el) el.remove(); if (!PK.stage) document.documentElement.classList.remove("pk-staged"); return; }
  if (!el) {
    el = document.createElement("div"); el.id = "pk-cv"; el.className = "pk-cv"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "pk-cv-h");
    document.body.appendChild(el); document.documentElement.classList.add("pk-staged");
  }
  el.innerHTML = pkViewHTML(PK.cv.id);
  const f = (focusKey && el.querySelector(focusKey)) || el.querySelector(".pk-cv-x"); if (f) f.focus({preventScroll: true});
}
function pkViewOpen(id) { PK.cv = {id: id, rx: -4, ry: -14, flip: false, from: document.activeElement}; PK.sel = id; pkViewDraw(); }
function pkViewClose() {
  const from = PK.cv && PK.cv.from; PK.cv = null; PK.sel = null; pkViewDraw();
  if (from && document.contains(from)) from.focus({preventScroll: true});
}
// turning it: the angles live in --rx and --ry (a frame at a time while dragging; Flip and Reset ease)
function pkViewTurn(rx, ry, ease) {
  const cv = PK.cv, card = document.querySelector("#pk-cv .pk-cv-card"); if (!cv || !card) return;
  cv.rx = Math.max(-60, Math.min(60, rx)); cv.ry = ry;
  card.classList.toggle("ease", !!ease && !REDUCED());
  card.style.setProperty("--rx", cv.rx + "deg"); card.style.setProperty("--ry", cv.ry + "deg");
  // (the light across the card follows the turn)
  card.style.setProperty("--gx", (Math.sin(cv.ry * Math.PI / 180) * 60).toFixed(1) + "%");
}
(function () {
  let drag = null, raf = 0;
  document.addEventListener("pointerdown", (e) => {
    const st = e.target.closest && e.target.closest("#pk-cv .pk-cv-stage"); if (!st || !PK.cv || e.button > 0) return;
    drag = {x: e.clientX, y: e.clientY, rx: PK.cv.rx, ry: PK.cv.ry, id: e.pointerId}; st.setPointerCapture(e.pointerId); st.classList.add("grab"); e.preventDefault();
  });
  document.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const rx = drag.rx - (e.clientY - drag.y) * 0.4, ry = drag.ry + (e.clientX - drag.x) * 0.5;
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; pkViewTurn(rx, ry, false); });
  });
  const up = (e) => { if (!drag || e.pointerId !== drag.id) return; drag = null; const st = document.querySelector("#pk-cv .pk-cv-stage"); if (st) st.classList.remove("grab"); };
  document.addEventListener("pointerup", up); document.addEventListener("pointercancel", up);
})();

/* ---------- Market (Noyr: "A simulated player market"; "Card shops where players can buy/sell/trade cards") ----------
   - The market (Noyr: "A shop with moving prices"): it sells a few cards at a time (new stock every few hours) and buys
     your spare cards. A card's price is its crafting cost, moved by how many players have it, how much it's been bought
     and sold lately, and a drift that changes daily; selling earns a share of it, so buying and selling back loses.
   - The shops (Noyr: "Everyone, with names"): anyone's cards up for Fragments or for a card of yours; the seller's name
     shows. A card in your shop is held until it sells or you take it back.
   GET gacha/market, POST gacha/market/buy and /sell; GET gacha/shop, POST gacha/shop, gacha/shop/<id>/buy and /cancel. */
async function pkMarketLoad() {
  if (PK.mkBusy) return; PK.mkBusy = true;
  try {
    if (PK.mView === "shops") {
      const q = (PK.mq || "").trim().toLowerCase(), ids = q ? pkList().filter((x) => x.n.toLowerCase().includes(q) || String(x.no) === q).slice(0, 300).map((x) => x.id) : [];
      PK.shop = q && !ids.length ? {list: [], mine: (PK.shop && PK.shop.mine) || []} : await api("GET", "gacha/shop" + (q ? "?ids=" + ids.join(",") : ""));
    } else PK.mk = await api("GET", "gacha/market");
  } catch (e) { toast(e.message || "The market didn't answer. Try again in a moment."); if (PK.mView === "shops") PK.shop = {list: [], mine: []}; else PK.mk = {stock: [], sell: [], left: 0, ends: 0}; }
  PK.mkBusy = false; pkRender();
}
// a price, and how far it is from the card's crafting cost (the market's middle)
const pkTrend = (p, base) => { if (!base) return ""; const d = Math.round((p / base - 1) * 100); return d ? `<small class="pk-tr ${d > 0 ? "up" : "dn"}">${d > 0 ? "▲" : "▼"} ${Math.abs(d)}%</small>` : `<small class="pk-tr">±0%</small>`; };
function pkMarketHTML() {
  const seg = `<nav class="seg pk-msub" role="tablist" aria-label="Market">${[["market", "The market"], ["shops", "Shops"]].map(([v, l]) => `<button type="button" role="tab" data-action="pk-mview" data-v="${v}" aria-selected="${(PK.mView || "market") === v}">${l}</button>`).join("")}</nav>`;
  return seg + (PK.mView === "shops" ? pkShopsHTML() : pkStockHTML());
}
function pkStockHTML() {
  const c = PK.cfg, m = PK.mk, dn = esc(c.dust.name);
  if (!c.market || !c.market.on) return `<p class="muted">The market is closed.</p>`;
  if (!m) { pkMarketLoad(); return `<p class="muted">Opening the market…</p>`; }
  const card = (r) => { const [id, price, base, bought] = r, x = pkInfo(id), t = pkTierBy(pkTierOfNo(id)), have = pkHave().get(id) || 0;
    return `<li class="pk-mk-c${bought ? " bought" : ""}"${pkTierAttr(t)} style="${pkTierStyle(t)}"><button type="button" class="pk-mk-art" data-action="pk-card" data-no="${id}" aria-label="${esc(x.n)}: open its page">${pkCardHTML(id, pkTierOfNo(id), {})}</button>
      <p class="pk-mk-p"><b>${pkNum(price)}</b> ${dn} ${pkTrend(price, base)}</p><p class="pk-mk-h">${have ? `You have ${have}` : "Not in your album"}</p>
      ${bought ? `<span class="pk-rw-got">Bought</span>` : `<button type="button" class="btn primary sm" data-action="pk-mk-buy" data-no="${id}" data-p="${price}"${PK.me.dust < price ? " disabled" : ""}>Buy</button>`}</li>`; };
  const sell = (r) => { const [id, price, base, k] = r, x = pkInfo(id), t = pkTierBy(pkTierOfNo(id));
    return `<li${pkTierAttr(t)} style="${pkTierStyle(t)}">${pkThumb(id)}<span class="pk-mk-n"><b>${esc(x.n)}</b><small>${k} spare · ${pkNum(price)} each ${pkTrend(price, base)}</small></span>
      <button type="button" class="btn ghost sm" data-action="pk-mk-sell" data-no="${id}" data-k="1" data-p="${price}"${m.left < 1 ? " disabled" : ""}>Sell 1: +${pkNum(price)}</button>${k > 1 ? `<button type="button" class="btn ghost sm" data-action="pk-mk-sell" data-no="${id}" data-k="${Math.min(k, m.left)}" data-p="${price}"${m.left < 2 ? " disabled" : ""}>Sell ${Math.min(k, m.left)}: +${pkNum(price * Math.min(k, m.left))}</button>` : ""}</li>`; };
  return `<div class="pk-mk">
    <p class="pk-mk-top">New stock in <b data-pk-left="${m.ends}">${pkLeft(m.ends - pkNow())}</b>. Each card once a stock. Prices move with what players buy and sell, how many have the card, and the day.</p>
    ${m.stock.length ? `<ul class="pk-mk-stock">${m.stock.map(card).join("")}</ul>` : `<p class="muted">Nothing in stock right now.</p>`}
    <section class="pk-rw-s"><h3>Sell to the market <small>${m.left} more today · ${c.market.sell}% of its price</small></h3>
      ${m.sell.length ? `<ul class="pk-mk-sell">${m.sell.map(sell).join("")}</ul>` : `<p class="muted">You've no spare cards: only copies past a servant's NP${c.np > 1 ? c.np : ""} (a Craft Essence's first) can be sold.</p>`}</section></div>`;
}
function pkShopsHTML() {
  const c = PK.cfg, dn = esc(c.dust.name);
  if (!c.shop || !c.shop.on) return `<p class="muted">The shops are closed.</p>`;
  if (!PK.shop) { pkMarketLoad(); return `<p class="muted">Looking through the shops…</p>`; }
  const h = pkHave();
  // (the server says whether a listing is yours, not whose account it is)
  const row = (l) => { const [lid, id, price, want, name, yours, created, bot] = l, x = pkInfo(id), t = pkTierBy(pkTierOfNo(id)), mine = yours === true;
    const can = mine ? false : want ? (h.get(want) || 0) > 0 : PK.me.dust >= price;
    return `<li class="pk-shop-l"${pkTierAttr(t)} style="${pkTierStyle(t)}">${pkThumb(id)}<span class="pk-mk-n"><button type="button" class="pk-link" data-action="pk-card" data-no="${id}"><b>${esc(x.n)}</b></button><small><i class="pk-dot"></i>${esc((t || {}).name || "")} · ${mine ? "your shop" : "from <b>" + pkWho(name, bot) + "</b>"} · ${frAgo(created)}</small></span>
      <span class="pk-shop-p">${want ? `for ${pkThumb(want)} <small>${esc(pkInfo(want).n)}</small>` : `<b>${pkNum(price)}</b> ${dn}`}</span>
      ${mine ? `<button type="button" class="btn ghost sm" data-action="pk-sh-cancel" data-id="${esc(lid)}">Take it back</button>` : `<button type="button" class="btn primary sm" data-action="pk-sh-buy" data-id="${esc(lid)}"${can ? "" : ` disabled title="${want ? "You need that card" : "Not enough " + dn}"`}>${want ? "Swap" : "Buy"}</button>`}</li>`; };
  const st = {sold: "Sold", cancelled: "Taken back"};
  const mineRow = (l) => { const [lid, id, price, want, state, buyer, done] = l;
    return `<li class="pk-shop-l ${state}">${pkThumb(id)}<span class="pk-mk-n"><b>${esc(pkInfo(id).n)}</b><small>${state === "open" ? "Up for " + (want ? esc(pkInfo(want).n) : pkNum(price) + " " + dn) : (st[state] || esc(state)) + (state === "sold" ? " to <b>" + esc(buyer || "someone") + "</b>" + (want ? " for " + esc(pkInfo(want).n) : " for " + pkNum(price) + " " + dn) : "") + " · " + frAgo(done)}</small></span>
      ${state === "open" ? `<button type="button" class="btn ghost sm" data-action="pk-sh-cancel" data-id="${esc(lid)}">Take it back</button>` : ""}</li>`; };
  const mine = PK.shop.mine || [], open = mine.filter((l) => l[4] === "open");
  return `<div class="pk-shops">
    <div class="pk-shop-top"><label class="pk-al-q"><span class="sr">Find a card</span><input type="search" data-pk-in="mq" value="${esc(PK.mq || "")}" placeholder="Find a card in the shops"></label>
      <p class="muted">Everyone's shops, newest first. Put a card in yours from its page. ${c.shop.fee ? `A sale for ${dn} keeps ${100 - c.shop.fee}% for the seller.` : ""}</p></div>
    ${PK.shop.list.length ? `<ul class="pk-shop">${PK.shop.list.map(row).join("")}</ul>` : `<p class="muted">${PK.mq ? "No one has that up right now." : "The shops are empty. Be the first: open a card's page and put it in your shop."}</p>`}
    <section class="pk-rw-s"><h3>Your shop <small>${open.length} of ${c.shop.max} up</small></h3>${mine.length ? `<ul class="pk-shop">${mine.map(mineRow).join("")}</ul>` : `<p class="muted">Nothing yet.</p>`}</section></div>`;
}
// putting a card in your shop, from its page: for Fragments, or for a card
function pkShopFormHTML(id) {
  const c = PK.cfg, f = PK.cv.shop || {}, dn = esc(c.dust.name), suggest = Math.max(1, Math.round((pkCraftCost(id) || (pkSupOf(id) && pkValue(id)) || pkBreakVal(id) * 4 || 10) * 0.8));
  return `<form class="pk-cv-shop" data-pk-shop="${id}">
    <fieldset><legend>Put it in your shop</legend>
      <label><input type="radio" name="pk-sh-k" value="price"${f.want ? "" : " checked"} data-pk-in="shk"> For <input type="number" min="1" max="1000000000" data-pk-in="shp" value="${f.price || suggest}" aria-label="Price in ${dn}"> ${dn}</label>
      <label><input type="radio" name="pk-sh-k" value="want"${f.want ? " checked" : ""} data-pk-in="shk"> For a card: <input data-pk-in="shw" value="${esc(f.wantQ || "")}" placeholder="a servant's number, or ce48" aria-label="The card you want for it"></label>
      <p class="muted">Everyone who opens the shops sees it, with your name. It leaves your album while it's up, and comes back if you take it back.</p>
      <div class="pk-cv-acts"><button type="button" class="btn primary" data-action="pk-sh-put" data-no="${id}">Put it up</button><button type="button" class="btn ghost" data-action="pk-sh-x">Not now</button></div></fieldset></form>`;
}

/* ---------- Trades ---------- */
async function pkTradesLoad() {
  const j = await pkCall("GET", "gacha/trades"); if (!j) { PK.trades = []; pkRender(); return; }
  PK.trades = j.trades;
  if (PK.me) PK.me.trades = {inbox: j.trades.filter((t) => !t.mine && t.state === "open").length, outbox: j.trades.filter((t) => t.mine && t.state === "open").length};
  pkRender();
}
const pkLine = (l) => { const x = pkInfo(l[0]), t = pkTierBy(pkTierOfNo(l[0])); return `<span class="pk-line${pkSupCls(l[0])}"${pkTierAttr(t)} style="${pkTierStyle(t)}">${x.face ? `<img src="${esc(x.face)}" alt="">` : ""}${esc(x.n)}${l[1] > 1 ? ` ×${l[1]}` : ""}</span>`; };
const pkLines = (ls) => ls.length ? ls.map(pkLine).join("") : `<span class="muted">nothing</span>`;
function pkTradesHTML() {
  if (PK.tNew) return pkTradeNewHTML();
  if (!PK.trades) { pkTradesLoad(); return `<p class="muted">Loading…</p>`; }
  const st = {done: "Done", declined: "Declined", cancelled: "Cancelled", expired: "Expired", open: "Waiting"};
  const row = (t) => `<li class="pk-trade ${t.state}">
    <p class="pk-trade-h">${t.mine ? `To <b>${pkWho(t.name || "a friend", t.bot)}</b>` : `From <b>${pkWho(t.name || "a friend", t.bot)}</b>`} <small>${frAgo(t.created)} · ${st[t.state] || esc(t.state)}</small></p>
    <div class="pk-trade-b"><div><small>${t.mine ? "You give" : "They give"}</small>${pkLines(t.give)}</div><div><small>${t.mine ? "You get" : "You give"}</small>${pkLines(t.want)}</div></div>
    ${t.state === "open" ? (t.mine ? `<button type="button" class="btn ghost sm" data-action="pk-t-cancel" data-id="${esc(t.id)}">Cancel</button>`
      : `<div class="pk-trade-go"><button type="button" class="btn primary sm" data-action="pk-t-accept" data-id="${esc(t.id)}">Accept</button><button type="button" class="btn ghost sm" data-action="pk-t-decline" data-id="${esc(t.id)}">Decline</button></div>`) : ""}</li>`;
  const open = PK.trades.filter((t) => t.state === "open"), old = PK.trades.filter((t) => t.state !== "open");
  const fr = typeof FR !== "undefined" ? FR.friends : [];
  return `<div class="pk-trades">
    <div class="pk-trades-top"><button type="button" class="btn primary" data-action="pk-t-new"${fr.length || pkBots().length ? "" : " disabled"}>Make an offer</button>${fr.length || pkBots().length ? "" : `<span class="muted">Trading is between friends: add some on the Friends page.</span>`}</div>
    <h3>Waiting</h3>${open.length ? `<ul>${open.map(row).join("")}</ul>` : `<p class="muted">No offers waiting.</p>`}
    ${old.length ? `<h3>The last month</h3><ul>${old.map(row).join("")}</ul>` : ""}</div>`;
}
function pkTradeNewHTML() {
  const T = PK.tNew, fr = typeof FR !== "undefined" ? FR.friends : [], h = pkHave();
  const side = (who, cards, chosen) => {
    const q = (T.q[who] || "").toLowerCase(), list = [...cards].filter(([no, n]) => n > 0).map(([no, n]) => Object.assign(pkInfo(no), {have: n, t: pkTierOfNo(no)}))
      .filter((x) => !q || x.n.toLowerCase().includes(q)).sort((a, b) => pkTierIx(b.t) - pkTierIx(a.t) || (a.ce - b.ce) || a.no - b.no).slice(0, 150);
    return `<div class="pk-side"><h3>${who === "give" ? "You give" : "You get"}</h3>
      <div class="pk-tray">${chosen.length ? chosen.map((l) => `<span class="pk-tl">${pkLine(l)}<button type="button" data-action="pk-t-rm" data-v="${who}" data-no="${l[0]}" aria-label="Take one ${esc(pkInfo(l[0]).n)} off">−</button></span>`).join("") : `<span class="muted">Pick cards below.</span>`}</div>
      <label class="pk-fl pk-q"><span class="sr">Find</span><input type="search" data-pk-in="tq-${who}" placeholder="Find" value="${esc(T.q[who] || "")}"></label>
      <ul class="pk-grid sm">${list.map((x) => `<li><button type="button" class="pk-c"${pkTierAttr(pkTierBy(x.t))} style="${pkTierStyle(pkTierBy(x.t))}" data-action="pk-t-add" data-v="${who}" data-no="${x.id}" aria-label="Add ${esc(x.n)} (${x.have})">${x.face ? `<img src="${esc(x.face)}" alt="" loading="lazy">` : `<span>${esc(x.n.slice(0, 2))}</span>`}<b>×${x.have}</b></button></li>`).join("") || `<li class="muted">${who === "get" && !T.to ? "Pick someone first." : who === "get" && !T.theirs ? "Loading…" : "No cards."}</li>`}</ul></div>`;
  };
  return `<div class="pk-tnew">
    <p><button type="button" class="btn ghost sm" data-action="pk-t-back">Back to trades</button></p>
    <label class="pk-fl">Trade with <select data-pk-in="t-to"><option value="">Pick someone</option>${fr.length ? `<optgroup label="Friends">${fr.map((f) => `<option value="${esc(f.id)}"${T.to === f.id ? " selected" : ""}>${esc(f.name)}</option>`).join("")}</optgroup>` : ""}${pkBots().length ? `<optgroup label="Other players">${pkBots().map((b) => `<option value="${esc(b.id)}"${T.to === b.id ? " selected" : ""}>${esc(b.name)}</option>`).join("")}</optgroup>` : ""}</select></label>
    ${T.err ? `<p class="pk-err" role="alert">${esc(T.err)}</p>` : ""}
    <div class="pk-sides">${side("give", h, T.give)}${side("get", T.theirs || new Map(), T.want)}</div>
    <p class="pk-send"><button type="button" class="btn primary" data-action="pk-t-send"${T.to && (T.give.length || T.want.length) ? "" : " disabled"}>Send the offer</button> <span class="muted">Up to 10 kinds of card on each side. It goes through when they accept, if you both still have the cards.</span></p></div>`;
}
async function pkTradeTo(id) {
  const T = PK.tNew; T.to = id; T.theirs = null; T.err = ""; T.want = T.wantNo ? [[T.wantNo, 1]] : []; pkRender();
  if (!id) return;
  const j = await pkCall("GET", "gacha/u/" + id);
  if (PK.tNew === T && T.to === id) {
    T.theirs = j ? new Map(j.cards) : new Map();
    T.want = T.want.filter(([no]) => (T.theirs.get(no) || 0) > 0);
    if (T.wantNo && !T.want.length) T.err = "They don't have " + pkInfo(T.wantNo).n + ".";
    pkRender();
  }
}
function pkTrayAdd(who, no) {
  const T = PK.tNew, list = who === "give" ? T.give : T.want, have = who === "give" ? pkHave().get(no) || 0 : (T.theirs && T.theirs.get(no)) || 0;
  const l = list.find((x) => x[0] === no);
  if (l) { if (l[1] < have) l[1]++; else toast("That's every one " + (who === "give" ? "you have" : "they have") + "."); }
  else if (list.length >= 10) toast("Up to 10 kinds of card on each side.");
  else list.push([no, 1]);
  pkRender();
}
function pkTradeStart(to, give, want) {
  PK.view = "trades"; PK.sel = null; PK.tNew = {to: "", give: give || [], want: [], theirs: null, q: {}, err: "", wantNo: want || 0};
  if (typeof frLoad === "function" && !FR.loaded) frLoad(true);
  pkRender(); if (to) pkTradeTo(to);
}

/* ---------- Owner ---------- */
const PK_PUB = ["odds", "classes", "ceKinds", "extra", "list", "rarity", "ceRarity", "svClass"];
const pkCopy = (o) => JSON.parse(JSON.stringify(o));
function pkDraft() { if (!PK.draft) { const c = pkCopy(PK.cfg); PK_PUB.forEach((k) => delete c[k]); PK.draft = c; PK.draftAt = PK.cfgAt; } return PK.draft; }
const pkDirty = () => PK.draft && JSON.stringify(PK.draft) !== JSON.stringify(Object.fromEntries(Object.entries(PK.cfg).filter(([k]) => !PK_PUB.includes(k))));
// every card of a kind (left out ones too) with the draft's tier: by ★ (and a Craft Essence's kind), else one by one
function pkOwnerRows(kind) {
  const d = pkDraft();
  if (kind === "ce") return Object.entries(PK.cfg.ceRarity).map(([no, v]) => {
    no = Number(no); const [r, k, jp] = v; if (jp && !d.jp) return null;
    const by = d.ce.kinds.includes(k) ? d.ce.byRarity[String(Math.min(5, Math.max(1, r)))] : "x", own = d.ce.assign[no];
    return Object.assign(pkInfo(PK_CE + no), {r: r, kind: k, t: own !== undefined ? own : by, own: own !== undefined, by: by});
  }).filter(Boolean);
  return Object.entries(PK.cfg.rarity).map(([no, r]) => {
    no = Number(no); const jp = PK.cfg.extra.some((e) => e[0] === no); if (jp && !d.jp) return null;
    const by = d.byRarity[String(Math.min(5, Math.max(0, r)))], own = d.assign[no];
    return Object.assign(pkInfo(no), {r: r, t: own !== undefined ? own : by, own: own !== undefined, by: by});
  }).filter(Boolean);
}
const pkTierOpts = (d, sel, extra) => (extra || "") + d.tiers.map((t) => `<option value="${esc(t.id)}"${sel === t.id ? " selected" : ""}>${esc(t.name)}</option>`).join("") + `<option value="x"${sel === "x" ? " selected" : ""}>Left out</option>`;
function pkOwnerHTML() {
  const d = pkDraft(), v = PK.oView, dirty = pkDirty();
  const tabs = [["tiers", "Tiers and chances"], ["cards", "Which card where"], ["packs", "Pack types"], ["rules", "Timer and Fragments"], ["rewards", "Rewards"], ["bots", "Bots"], ["gift", "Gift"], ["stats", "How it's going"]];
  const body = v === "cards" ? pkOwnCardsHTML(d) : v === "packs" ? pkOwnPacksHTML(d) : v === "rules" ? pkOwnRulesHTML(d) : v === "rewards" ? pkOwnRewardsHTML(d) : v === "bots" ? pkOwnBotsHTML(d) : v === "gift" ? pkOwnGiftHTML(d) : v === "stats" ? pkOwnStatsHTML() : pkOwnTiersHTML(d);
  return `<div class="pk-own">
    <p class="muted">Only you see this. Changes reach everyone once you save; the chances on Open are worked out from these.</p>
    <nav class="pk-own-tabs" aria-label="Owner settings">${tabs.map(([k, l]) => `<button type="button" data-action="pk-o-view" data-v="${k}" aria-pressed="${v === k}">${l}</button>`).join("")}</nav>
    <div class="pk-own-b">${body}</div>
    <div class="pk-own-save${dirty ? " on" : ""}">${PK.oMsg ? `<p class="pk-err" role="alert">${esc(PK.oMsg)}</p>` : ""}<button type="button" class="btn primary" data-action="pk-o-save"${dirty ? "" : " disabled"}>Save for everyone</button><button type="button" class="btn ghost" data-action="pk-o-undo"${dirty ? "" : " disabled"}>Undo changes</button></div>
  </div>`;
}
// (chances as percentages, editable: a share to 4 decimals, so a 1 in 3,000 tier still shows; the rates become the
// percentages themselves once one is typed)
const pkPctR = (x) => Math.round(x * 10000) / 10000;
const pkPctIn = (k, v, label) => `<span class="pk-o-pct"><input type="number" min="0" max="100" step="any" data-pk-in="${k}" value="${v}" aria-label="${esc(label)}, in %">%</span>`;
// a tier's chance set to p%: the tiers with cards (of that kind) become percentages adding up to 100, this one p, the
// others keeping their proportions (all of them evenly when the rest were 0). Craft Essences: every counted tier gets a
// CE rate of its own.
function pkPctSpread(on, me, p, get, put) {
  if (!on.includes(me) || !Number.isFinite(p)) return;
  p = Math.min(100, Math.max(0, p));
  const rest = on.filter((t) => t !== me), was = rest.reduce((s, t) => s + get(t), 0);
  // (the others at 0: they stay 0, and this one is all of it)
  rest.forEach((t) => put(t, was > 0 ? pkPctR(get(t) / was * (100 - p)) : 0));
  put(me, was > 0 ? pkPctR(p) : 100);
}
// the tiers that count for a kind of card (servants, or Craft Essences): the ones with cards in them
const pkPctOn = (d, ce) => { const rows = pkOwnerRows(ce ? "ce" : "sv"); return d.tiers.filter((t) => rows.some((x) => x.t === t.id)); };
function pkSetPct(d, i, p, ce) {
  pkPctSpread(pkPctOn(d, ce), d.tiers[i], p, (t) => (ce ? (t.ceRate != null ? t.ceRate : t.rate) : t.rate), (t, v) => { if (ce) t.ceRate = v; else t.rate = v; });
}
// a pack type's own rates (its kind: Craft Essences for a Craft Essence pack, else servants), and the god pack's
const pkPackGet = (P) => (t) => (P.rates && P.rates[t.id] != null ? P.rates[t.id] : t.rate);
const pkGodGet = (d) => (t) => ((d.god && d.god.rates[t.id]) || 0);
const pkGodPut = (d) => (t, v) => { if (v > 0) d.god.rates[t.id] = v; else delete d.god.rates[t.id]; };
const pkPctOf = (on, get, t) => { const s = on.reduce((a, x) => a + get(x), 0); return on.includes(t) ? (s ? pkPctR(get(t) / s * 100) : 0) : null; };
// (after a chance is typed: the other tiers' rates and chances in place, without drawing the page again, which would
// swallow a press on Save or the next box's focus)
function pkPctSync() {
  const d = pkDraft(), sv = pkOwnerRows("sv"), ce = pkOwnerRows("ce"), cr = (t) => (t.ceRate != null ? t.ceRate : t.rate);
  const sum = d.tiers.reduce((s, t) => s + (sv.some((x) => x.t === t.id) ? t.rate : 0), 0), csum = d.tiers.reduce((s, t) => s + (ce.some((x) => x.t === t.id) ? cr(t) : 0), 0);
  const set = (k, v) => { const el = document.querySelector(`#packs input[data-pk-in="${k}"]`); if (el && el !== document.activeElement) el.value = v; };
  d.tiers.forEach((t, i) => {
    set("tr-" + i, t.rate); set("tcr-" + i, t.ceRate != null ? t.ceRate : "");
    if (sum) set("tpc-" + i, pkPctR(t.rate / sum * 100));
    if (csum) set("tcpc-" + i, pkPctR(cr(t) / csum * 100));
  });
  d.packs.forEach((P, i) => { if (!P.rates) return; const on = pkPctOn(d, P.ce >= 100), g = pkPackGet(P); d.tiers.forEach((t) => { set("prt-" + i + "-" + t.id, g(t)); const v = pkPctOf(on, g, t); if (v != null) set("ppc-" + i + "-" + t.id, v); }); });
  if (d.god) { const on = pkPctOn(d, false), g = pkGodGet(d); d.tiers.forEach((t) => { set("gdr-" + t.id, g(t)); const v = pkPctOf(on, g, t); if (v != null) set("gpc-" + t.id, v); }); }
}
function pkOwnTiersHTML(d) {
  // (0.73.0: Craft Essences can have their own rate in each tier; empty: the same as servants)
  const cr = (t) => (t.ceRate != null ? t.ceRate : t.rate);
  const sv = pkOwnerRows("sv"), ce = pkOwnerRows("ce"), sum = d.tiers.reduce((s, t) => s + (sv.some((x) => x.t === t.id) ? t.rate : 0), 0);
  const csum = d.tiers.reduce((s, t) => s + (ce.some((x) => x.t === t.id) ? cr(t) : 0), 0);
  const tr = (t, i) => {
    const n = sv.filter((x) => x.t === t.id).length, nc = ce.filter((x) => x.t === t.id).length, pct = n && sum ? pkPctR(t.rate / sum * 100) : 0;
    const cpct = nc && csum ? pkPctR(cr(t) / csum * 100) : 0;
    return `<tr${pkTierAttr(t)} style="${pkTierStyle(t)}">
      <td class="pk-o-mv"><button type="button" data-action="pk-o-tmove" data-k="${i}" data-v="-1" aria-label="Lower ${esc(t.name)}" ${i ? "" : "disabled"}>↓</button><button type="button" data-action="pk-o-tmove" data-k="${i}" data-v="1" aria-label="Raise ${esc(t.name)}" ${i < d.tiers.length - 1 ? "" : "disabled"}>↑</button></td>
      <td><input data-pk-in="tn-${i}" value="${esc(t.name)}" maxlength="24" aria-label="Tier ${i + 1}'s name"></td>
      <td><span class="pk-o-col"><input type="color" data-pk-in="tc-${i}" value="${t.color === "rainbow" ? "#e0b04e" : esc(t.color)}" aria-label="${esc(t.name)}'s colour"${t.color === "rainbow" ? " disabled" : ""}><label><input type="checkbox" data-pk-in="trb-${i}"${t.color === "rainbow" ? " checked" : ""}> Rainbow</label></span></td>
      <td><input type="number" min="0" step="any" data-pk-in="tr-${i}" value="${t.rate}" aria-label="${esc(t.name)}'s rate"></td>
      <td class="pk-o-n">${n ? pkPctIn("tpc-" + i, pct, t.name + "'s chance for servants") : "–"}</td>
      <td><input type="number" min="0" step="any" data-pk-in="tcr-${i}" value="${t.ceRate != null ? t.ceRate : ""}" placeholder="${t.rate}" aria-label="${esc(t.name)}'s rate for Craft Essences (empty: the same as servants)"></td>
      <td class="pk-o-n">${nc ? pkPctIn("tcpc-" + i, cpct, t.name + "'s chance for Craft Essences") : "–"}</td><td><input type="number" min="0" data-pk-in="tp-${i}" value="${(d.points || {})[t.id] || 0}" aria-label="${esc(t.name)}'s points"></td><td class="pk-o-n">${n}</td><td class="pk-o-n">${nc}</td>
      <td><button type="button" class="btn ghost sm" data-action="pk-o-tdel" data-k="${i}"${d.tiers.length > 1 ? "" : " disabled"}>Remove</button></td></tr>`;
  };
  return `<p class="muted">Highest first. Type a rate, or a chance in % (Noyr: "a way to edit the rates in packs using percentages"): a chance sets that tier's share and keeps the others in proportion, so the chances still add up to 100%. A card's tier is drawn by these rates (only tiers with cards in them count), then a card of that tier at random. Craft Essences use their own rates (CE rate) in every pack, the CE slot of servant packs too; leave one empty for the same rate as servants. A pack type with its own rates uses those for both. The top tier gets the full-screen moment and the friends' feed. Points are a card's score: each NP above 1 adds a quarter (NP5 counts twice), and a Craft Essence counts what it's worth (Timer and Fragments).</p>
    <div class="pk-o-scroll"><table class="pk-o-t"><thead><tr><th></th><th>Name</th><th>Colour</th><th>Rate</th><th>Chance</th><th>CE rate</th><th>CE chance</th><th>Points</th><th>Servants</th><th>CEs</th><th></th></tr></thead><tbody>${d.tiers.map(tr).reverse().join("")}</tbody></table></div>
    <p><button type="button" class="btn ghost sm" data-action="pk-o-tadd"${d.tiers.length < 10 ? "" : " disabled"}>Add a tier</button></p>
    <h3>FGO's rarity to your tiers</h3><p class="muted">Every card goes in the tier of its ★, unless you set it on its own under Which card where.</p>
    <div class="pk-o-by"><b>Servants</b>${["5", "4", "3", "2", "1", "0"].map((r) => `<label>${r}★<select data-pk-in="by-${r}">${pkTierOpts(d, d.byRarity[r])}</select></label>`).join("")}</div>
    <div class="pk-o-by"><b>Craft Essences</b>${["5", "4", "3", "2", "1"].map((r) => `<label>${r}★<select data-pk-in="cby-${r}">${pkTierOpts(d, d.ce.byRarity[r])}</select></label>`).join("")}</div>
    <h3>Pity</h3><div class="pk-o-by"><label>Within <input type="number" min="0" max="1000" data-pk-in="py" value="${d.pity.packs}"> packs (0: off)</label><label>in a row without a <select data-pk-in="pyt">${d.tiers.map((t) => `<option value="${esc(t.id)}"${d.pity.tier === t.id ? " selected" : ""}>${esc(t.name)}</option>`).join("")}</select> or better, the last of them has one for its last card.</label></div>`;
}
function pkOwnCardsHTML(d) {
  const o = PK.o, kind = PK.oKind, q = o.q.trim().toLowerCase(), all = pkOwnerRows(kind);
  const rows = all.filter((x) => (!q || x.n.toLowerCase().includes(q) || String(x.no) === q) && (o.r === "" || String(x.r) === o.r) && (!o.c || (kind === "ce" ? x.kind === o.c : x.c === o.c)) && (!o.t || x.t === o.t)).sort((a, b) => a.no - b.no);
  const groups = kind === "ce" ? Array.from(new Set(all.map((x) => x.kind))).sort().map((k) => [k, PK_KIND_N[k] || k]) : Array.from(new Set(all.map((x) => x.c).filter(Boolean))).sort().map((c) => [c, c]);
  const shown = rows.slice(0, 200), prefix = kind === "ce" ? "cv-" : "sv-";
  return `<div class="seg" role="group" aria-label="Servants or Craft Essences"><button type="button" data-action="pk-o-kind" data-v="sv" aria-pressed="${kind === "sv"}">Servants</button><button type="button" data-action="pk-o-kind" data-v="ce" aria-pressed="${kind === "ce"}">Craft Essences</button></div>
    ${kind === "ce" ? `<fieldset class="pk-o-kinds"><legend>Which Craft Essences are in, by kind</legend>${PK.cfg.ceKinds.map((k) => `<label><input type="checkbox" data-pk-in="ck-${k}"${d.ce.kinds.includes(k) ? " checked" : ""}> ${esc(PK_KIND_N[k] || k)} <small>${Object.values(PK.cfg.ceRarity).filter((v) => v[1] === k && (d.jp || !v[2])).length}</small></label>`).join("")}</fieldset>` : ""}
    <div class="pk-filt">
      <label class="pk-fl pk-q"><span class="sr">Find</span><input type="search" data-pk-in="oq" placeholder="Find by name or number" value="${esc(o.q)}"></label>
      <label class="pk-fl"><span class="sr">Rarity</span><select data-pk-in="or"><option value="">Every ★</option>${[5, 4, 3, 2, 1, 0].map((r) => `<option value="${r}"${o.r === String(r) ? " selected" : ""}>${r}★</option>`).join("")}</select></label>
      <label class="pk-fl"><span class="sr">${kind === "ce" ? "Kind" : "Class"}</span><select data-pk-in="oc"><option value="">${kind === "ce" ? "Every kind" : "Every class"}</option>${groups.map(([v, l]) => `<option value="${esc(v)}"${o.c === v ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
      <label class="pk-fl"><span class="sr">Tier</span><select data-pk-in="ot"><option value="">Every tier</option>${pkTierOpts(d, o.t)}</select></label>
    </div>
    <p class="pk-o-bulk">${rows.length} ${kind === "ce" ? "Craft Essence" : "servant"}${rows.length === 1 ? "" : "s"}. Put them all in <select data-pk-in="obulk" aria-label="Put them all in">${pkTierOpts(d, "", `<option value="">…</option><option value="by">their ★'s tier</option>`)}</select></p>
    <ul class="pk-o-sv">${shown.map((x) => { const t = pkTierBy(x.t); return `<li${pkTierAttr(t)} style="${pkTierStyle(t)}">${x.face ? `<img src="${esc(x.face)}" alt="" loading="lazy">` : "<i></i>"}<span><b>${esc(x.n)}</b><small>No. ${x.no} · ${kind === "ce" ? esc(PK_KIND_N[x.kind] || x.kind) : esc(x.c)} · ${x.r}★${x.jp ? " · JP" : ""}</small></span>
      <select data-pk-in="${prefix}${x.no}" aria-label="${esc(x.n)}'s tier">${pkTierOpts(d, x.own ? x.t : "", `<option value="">By ★: ${esc((pkTierBy(x.by) || {name: "left out"}).name)}</option>`)}</select></li>`; }).join("")}</ul>
    ${rows.length > shown.length ? `<p class="muted">Showing 200 of ${rows.length}: narrow it down to see the rest.</p>` : ""}
    ${pkOwnListHTML(d, kind, all.length)}`;
}
// 0.71.0: a whole list at once (Noyr: "Paste box + copy button"). Copy gives every card of the kind shown with its tier,
// one a line (number, name, class or kind, ★, tier: tabs between, so it pastes into a spreadsheet); Paste takes lines
// with a card's number first (CE in front for a Craft Essence) and a tier's name last, checks them, shows what would
// change, and puts them in the draft (saved with Save for everyone). Cards not in the list stay where they are.
function pkOwnListHTML(d, kind, n) {
  const p = PK.oPrev, word = kind === "ce" ? "Craft Essences" : "servants";
  const prev = !p ? "" : `<div class="pk-o-prev" role="status">${p.change.length
    ? `<p><b>${pkN(p.sv, "servant", "servants")} and ${pkN(p.ce, "Craft Essence", "Craft Essences")} change tier</b>${p.same ? `; ${pkN(p.same, "is", "are")} already there` : ""}.</p><p><button type="button" class="btn primary sm" data-action="pk-o-apply">Put them in</button> <span class="muted">then Save for everyone.</span></p>`
    : `<p><b>Nothing to change</b>${p.same ? `: ${pkN(p.same, "card is", "cards are")} already in ${p.same === 1 ? "its tier" : "their tiers"}` : ""}.</p>`}
    ${p.bad.length ? `<p class="pk-err">${pkN(p.bad.length, "line isn't", "lines aren't")} understood (a card's number first, a tier's name last):</p><ul class="pk-o-bad">${p.bad.slice(0, 8).map(([i, l]) => `<li>Line ${i}: <code>${esc(l.slice(0, 80))}</code></li>`).join("")}${p.bad.length > 8 ? `<li>and ${p.bad.length - 8} more</li>` : ""}</ul>` : ""}</div>`;
  return `<details class="pk-o-list"${PK.oListOpen ? " open" : ""} data-pk-det="list"><summary>Copy or paste a list</summary>
    <p>A line is a card's number, then its tier's name at the end: <code>2 Altria Pendragon Saber 5★ Legendary</code>. Craft Essences start with CE: <code>CE 48 … Epic</code>. Lines starting with # are skipped, and cards the list leaves out stay where they are.</p>
    <p><button type="button" class="btn ghost sm" data-action="pk-o-copy">Copy the ${pkNum(n)} ${word} as a list</button></p>
    ${PK.oCopy ? `<label class="pk-o-paste"><span>Your list (copying wasn't allowed here: select it and copy)</span><textarea readonly rows="6" data-pk-copy>${esc(PK.oCopy)}</textarea></label>` : ""}
    <label class="pk-o-paste"><span>Paste a list</span><textarea data-pk-in="opaste" rows="8" spellcheck="false" placeholder="2&#9;Altria Pendragon&#9;Saber&#9;5★&#9;Legendary">${esc(PK.oPaste || "")}</textarea></label>
    <p><button type="button" class="btn ghost sm" data-action="pk-o-check"${String(PK.oPaste || "").trim() ? "" : " disabled"}>Check the list</button></p>
    ${prev}</details>`;
}
const pkListText = (d, kind) => {
  const tn = (id) => id === "x" ? "Left out" : (d.tiers.find((t) => t.id === id) || {name: "Left out"}).name;
  const rows = pkOwnerRows(kind).sort((a, b) => a.no - b.no);
  const head = kind === "ce" ? "# Craft Essences: CE number, name, kind, rarity, tier" : "# Servants: number, name, class, rarity, tier";
  return ["# Fate/Grand Index Packs: which card where (" + new Date().toISOString().slice(0, 10) + ")", head]
    .concat(rows.map((x) => [(kind === "ce" ? "CE " : "") + x.no, x.n, kind === "ce" ? (PK_KIND_N[x.kind] || x.kind) : x.c, x.r + "★", tn(x.t)].join("\t"))).join("\n") + "\n";
};
// each line: [CE] number … tier name (the longest name that ends the line, after a space, tab or mark)
function pkParseList(text, d) {
  const names = d.tiers.map((t) => [t.name.trim().toLowerCase(), t.id]).concat([["left out", "x"]]).filter((x) => x[0]).sort((a, b) => b[0].length - a[0].length);
  const out = {sv: new Map(), ce: new Map(), bad: []};
  String(text || "").split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim(); if (!line || line[0] === "#") return;
    const m = /^(ce\s*)?(?:no\.?\s*)?(\d+)(?!\d)/i.exec(line), low = line.toLowerCase().replace(/[\s.,;:]+$/, "");
    const hit = names.find(([nm]) => low.endsWith(nm) && (low.length === nm.length || !/[\p{L}\p{N}]/u.test(low[low.length - nm.length - 1])));
    const no = m ? Number(m[2]) : 0, ce = !!(m && m[1]);
    if (!m || !hit || (ce ? PK.cfg.ceRarity : PK.cfg.rarity)[no] == null) { out.bad.push([i + 1, line]); return; }
    (ce ? out.ce : out.sv).set(no, hit[1]);
  });
  return out;
}
// what the list would change, against the draft
function pkListPreview(d, parsed) {
  const change = [], cl = (r, lo) => String(Math.min(5, Math.max(lo, r))); let same = 0, sv = 0, ce = 0;
  parsed.sv.forEach((t, no) => { const by = d.byRarity[cl(PK.cfg.rarity[no], 0)], cur = d.assign[no] !== undefined ? d.assign[no] : by; if (cur === t) same++; else { change.push(["sv", no, t, by]); sv++; } });
  parsed.ce.forEach((t, no) => { const [r, k] = PK.cfg.ceRarity[no], by = d.ce.kinds.includes(k) ? d.ce.byRarity[cl(r, 1)] : "x", cur = d.ce.assign[no] !== undefined ? d.ce.assign[no] : by; if (cur === t) same++; else { change.push(["ce", no, t, by]); ce++; } });
  return {change: change, same: same, sv: sv, ce: ce, bad: parsed.bad};
}
function pkListApply(d, p) {
  p.change.forEach(([k, no, t, by]) => { const map = k === "ce" ? d.ce.assign : d.assign; if (t === by) delete map[no]; else map[no] = t; });
}
// (a config from before 0.74.0 has none: the server's defaults, both off)
function pkSupDraft(d) { if (!Array.isArray(d.sup) || d.sup.length < 2) d.sup = [{name: "Super", odds: 0, mult: 10}, {name: "Ultra", odds: 0, mult: 50}]; return d.sup; }
function pkOwnPacksHTML(d) {
  const classes = PK.cfg.classes;
  const pack = (p, i) => `<li class="pk-o-pack" style="--pc:${p.color}">
    <div class="pk-o-prev" aria-hidden="true"><div class="pk-box">${pkBoxHTML(p, p.size)}</div></div>
    <div class="pk-o-pf">
    <div class="pk-o-row"><label>Name <input data-pk-in="pn-${i}" value="${esc(p.name)}" maxlength="32"></label><label>Colour <input type="color" data-pk-in="pc-${i}" value="${esc(p.color)}"></label>
      <label><input type="checkbox" data-pk-in="pon-${i}"${p.on ? " checked" : ""}> On</label><button type="button" class="btn ghost sm" data-action="pk-o-pdel" data-k="${i}"${d.packs.length > 1 ? "" : " disabled"}>Remove</button></div>
    <div class="pk-o-row"><label>Cards <input type="number" min="1" max="10" data-pk-in="ps-${i}" value="${p.size}"></label><label>Costs <input type="number" min="1" max="10" data-pk-in="pk-${i}" value="${p.cost}"> pack${p.cost === 1 ? "" : "s"}</label>
      <label>Craft Essences <input type="number" min="0" max="100" data-pk-in="pe-${i}" value="${p.ce}">% of cards</label>
      <label>The last card is <select data-pk-in="pl-${i}"><option value="">any tier</option>${d.tiers.map((t) => `<option value="${esc(t.id)}"${p.last === t.id ? " selected" : ""}>${esc(t.name)} or better</option>`).join("")}</select></label></div>
    <div class="pk-o-row"><label>Cover: a servant's number <input type="number" min="0" data-pk-in="pvn-${i}" value="${p.cover && p.cover.no || ""}" placeholder="none"></label>
      <label>and a class emblem <select data-pk-in="pvc-${i}"><option value="">none</option>${Object.keys(CLASS_LOGO).map((c) => `<option${p.cover && p.cover.cls === c ? " selected" : ""}>${esc(c)}</option>`).join("")}</select></label></div>
    <details${p.classes.length ? " open" : ""}><summary>Only some classes${p.classes.length ? ": " + esc(p.classes.join(", ")) : ""}</summary><div class="pk-o-cls">${classes.map((c) => `<label><input type="checkbox" data-pk-in="pcl-${i}-${esc(c)}"${p.classes.includes(c) ? " checked" : ""}> ${esc(c)}</label>`).join("")}</div></details>
    <details${p.only.length || p.onlyCe.length ? " open" : ""}><summary>Only some cards${p.only.length || p.onlyCe.length ? ": " + (p.only.length + p.onlyCe.length) : ""}</summary>
      <label class="pk-fl">Servants' numbers, separated by commas <input data-pk-in="po-${i}" value="${esc(p.only.join(", "))}" placeholder="e.g. 2, 8, 274"></label>
      <label class="pk-fl">Craft Essences' numbers <input data-pk-in="poc-${i}" value="${esc(p.onlyCe.join(", "))}" placeholder="e.g. 48, 75"></label></details>
    ${pkOwnBannerHTML(p, i)}
    <details${p.rates ? " open" : ""}><summary>Chances of its own${p.rates ? "" : " (it uses the tiers' rates)"}</summary><label><input type="checkbox" data-pk-in="pr-${i}"${p.rates ? " checked" : ""}> Use its own rates</label>
      ${p.rates ? `<div class="pk-o-by">${d.tiers.map((t) => `<label${pkTierAttr(t)} style="${pkTierStyle(t)}"><i class="pk-dot"></i>${esc(t.name)}<input type="number" min="0" step="any" data-pk-in="prt-${i}-${esc(t.id)}" value="${p.rates[t.id] != null ? p.rates[t.id] : t.rate}" aria-label="${esc(t.name)}'s rate in ${esc(p.name)}">${(() => { const on = pkPctOn(d, p.ce >= 100), v = pkPctOf(on, pkPackGet(p), t); return v != null ? pkPctIn("ppc-" + i + "-" + t.id, v, t.name + "'s chance in " + p.name) : ""; })()}</label>`).join("")}</div>` : ""}</details>
    </div></li>`;
  const g = d.god || {odds: 0, rates: {}, only: [], onlyCe: [], ce: 0, packs: [], name: "God pack"};
  const god = `<fieldset class="pk-o-god"><legend>God pack</legend>
    <p class="muted">Off until you give it a chance. When a pack turns into it, every card comes from its own rates (and its own cards, if you list them) instead of the pack's. Players see the chance on each pack it can turn up in, and it glitches before it opens.</p>
    <div class="pk-o-row"><label>1 in <input type="number" min="0" max="1000000" data-pk-in="gdo" value="${g.odds}"> packs (0: off)</label><label>Name <input data-pk-in="gdn" value="${esc(g.name)}" maxlength="40"></label><label>Craft Essences <input type="number" min="0" max="100" data-pk-in="gdc" value="${g.ce}">%</label></div>
    <div class="pk-o-row pk-o-cls"><span>In</span>${d.packs.map((p) => `<label><input type="checkbox" data-pk-in="gdp-${esc(p.id)}"${!g.packs.length || g.packs.includes(p.id) ? " checked" : ""}> ${esc(p.name)}</label>`).join("")}<small class="muted">(all ticked: every pack type)</small></div>
    <div class="pk-o-scroll"><table class="pk-o-t"><thead><tr><th>Tier</th><th>Rate in the god pack</th><th>Chance</th></tr></thead><tbody>${d.tiers.slice().reverse().map((t) => `<tr${pkTierAttr(t)} style="${pkTierStyle(t)}"><th><i class="pk-dot"></i>${esc(t.name)}</th><td><input type="number" min="0" step="any" data-pk-in="gdr-${esc(t.id)}" value="${g.rates[t.id] || 0}" aria-label="${esc(t.name)} in the god pack"></td><td>${(() => { const v = pkPctOf(pkPctOn(d, false), pkGodGet(d), t); return v != null ? pkPctIn("gpc-" + t.id, v, t.name + "'s chance in the god pack") : "–"; })()}</td></tr>`).join("")}</tbody></table></div>
    <label class="pk-fl">Only these servants' numbers <input data-pk-in="gds" value="${esc(g.only.join(", "))}" placeholder="empty: the pack's own"></label>
    <label class="pk-fl">Only these Craft Essences' numbers <input data-pk-in="gdce" value="${esc(g.onlyCe.join(", "))}" placeholder="empty: the pack's own"></label></fieldset>`;
  // 0.74.0: Super and Ultra cards (Noyr: "Super 10x plus Ultra 50x"; 1 in 10,000 and 1 in 100,000 to start)
  const su = pkSupDraft(d), hint = [10000, 100000];
  const sup = `<fieldset class="pk-o-sup"><legend>Super and Ultra cards</legend>
    <p class="muted">Off until you give them a chance. Every card pulled from any pack gets its own roll: Ultra first, then Super. A Super or Ultra is a card of its own, worth its multiplier times the card in score, ${esc(d.dust.name)} when it breaks, the market and the shops. It can't be crafted. Players see the chance on every pack.</p>
    ${su.map((x, i) => `<div class="pk-o-row"><label>Name <input data-pk-in="su${i}n" value="${esc(x.name)}" maxlength="16"></label><label>1 in <input type="number" min="0" max="10000000" data-pk-in="su${i}o" value="${x.odds}" placeholder="${hint[i]}"> cards (0: off)</label><label>Worth ×<input type="number" min="1" max="1000" data-pk-in="su${i}m" value="${x.mult}"></label>${x.odds > 0 ? `<small class="muted">about 1 in ${pkNum(Math.round(x.odds / 5))} five-card packs</small>` : `<small class="muted">suggested: 1 in ${pkNum(hint[i])}</small>`}</div>`).join("")}</fieldset>`;
  return `<ul class="pk-o-packs">${d.packs.map(pack).join("")}</ul><p><button type="button" class="btn ghost sm" data-action="pk-o-padd"${d.packs.length < 12 ? "" : " disabled"}>Add a pack type</button></p>${god}${sup}`;
}
// a datetime-local value in this computer's time, and back
const pkLocalIn = (ms) => { if (!ms) return ""; const d = new Date(ms), z = (n) => String(n).padStart(2, "0"); return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()) + "T" + z(d.getHours()) + ":" + z(d.getMinutes()); };
const pkLocalMs = (v) => { const t = v ? new Date(v).getTime() : 0; return Number.isFinite(t) && t > 0 ? t : 0; };
function pkOwnBannerHTML(p, i) {
  const f = (p.feat && p.feat.cards) || [], sv = f.filter((id) => !pkIsCe(id)), ce = f.filter(pkIsCe).map((id) => id - PK_CE), on = f.length || p.from || p.to;
  const day = (ms) => new Date(ms).toLocaleString([], {dateStyle: "medium", timeStyle: "short"});
  const when = p.from || p.to ? [p.from ? "from " + day(p.from) : "", p.to ? "until " + day(p.to) : ""].filter(Boolean).join(" ") : "";
  return `<details${on ? " open" : ""}><summary>Banner${on ? ": " + (f.length ? f.length + " featured" : "") + (f.length && when ? ", " : "") + esc(when) : " (featured cards, dates)"}</summary>
    <label class="pk-fl">Featured servants' numbers <input data-pk-in="pfs-${i}" value="${esc(sv.join(", "))}" placeholder="e.g. 2, 8"></label>
    <label class="pk-fl">Featured Craft Essences' numbers <input data-pk-in="pfc-${i}" value="${esc(ce.join(", "))}" placeholder="e.g. 48"></label>
    ${f.length ? `<div class="pk-o-feat">${f.map((id) => pkThumb(id)).join("")}</div>` : ""}
    <div class="pk-o-row"><label>When a featured card's tier comes up, it's a featured card <input type="number" min="1" max="100" data-pk-in="pfh-${i}" value="${(p.feat && p.feat.share) || 50}">% of the time</label></div>
    <div class="pk-o-row"><label>Opens <input type="datetime-local" data-pk-in="pfa-${i}" value="${pkLocalIn(p.from)}"></label><label>Ends <input type="datetime-local" data-pk-in="pfb-${i}" value="${pkLocalIn(p.to)}"></label></div>
    <p class="muted">In your time. Leave them empty for no limit. Before it opens, players see a countdown; once it ends, it's gone from the shelf. A featured card is in this pack even if the pack keeps to other classes or cards. With no cover picked, the first featured servant is the cover.</p></details>`;
}
function pkOwnRewardsHTML(d) {
  const st = d.sets || {packs: {}, dust: {}}, ml = d.miles || [], sk = d.streak || {days: 0, packs: 0}, ms = d.missions || [];
  const KIND = [["open", "Open packs"], ["tier", "Turn up cards of a tier or better"], ["new", "Add new cards"], ["break", "Break cards"], ["craft", "Craft cards"], ["trade", "Make trades"]];
  return `<div class="pk-o-rules">
    <fieldset><legend>Daily missions</legend><p class="muted">Every day from 00:00 UTC. Each is taken once a day.</p>
      <ol class="pk-o-miles">${ms.map((m, i) => `<li><select data-pk-in="mk-${i}" aria-label="Mission ${i + 1}">${KIND.map(([k, l]) => `<option value="${k}"${m.kind === k ? " selected" : ""}>${l}</option>`).join("")}</select>
        <label><input type="number" min="1" max="100" data-pk-in="mn-${i}" value="${m.n}"> times</label>${m.kind === "tier" ? `<label>of <select data-pk-in="mt-${i}">${d.tiers.map((t) => `<option value="${esc(t.id)}"${m.tier === t.id ? " selected" : ""}>${esc(t.name)}</option>`).join("")}</select> or better</label>` : ""}
        <label>for <input type="number" min="0" max="20" data-pk-in="mp2-${i}" value="${m.packs}"> packs</label><label><input type="number" min="0" data-pk-in="md2-${i}" value="${m.dust}"> ${esc(d.dust.name)}</label>
        <button type="button" class="btn ghost sm" data-action="pk-o-misdel" data-k="${i}">Remove</button></li>`).join("")}</ol>
      <p><button type="button" class="btn ghost sm" data-action="pk-o-misadd"${ms.length < 6 ? "" : " disabled"}>Add a mission</button></p></fieldset>
    <fieldset><legend>Class sets</legend><p class="muted">Every servant of a class in a tier is a set, taken once. Packs and Fragments both 0: that tier has no sets.</p>
      <div class="pk-o-scroll"><table class="pk-o-t"><thead><tr><th>Tier</th><th>Packs</th><th>${esc(d.dust.name)}</th></tr></thead><tbody>${d.tiers.slice().reverse().map((t) => `<tr${pkTierAttr(t)} style="${pkTierStyle(t)}"><th><i class="pk-dot"></i>${esc(t.name)}</th>
        <td><input type="number" min="0" max="50" data-pk-in="ssp-${esc(t.id)}" value="${st.packs[t.id] || 0}" aria-label="${esc(t.name)} set: packs"></td><td><input type="number" min="0" data-pk-in="ssd-${esc(t.id)}" value="${st.dust[t.id] || 0}" aria-label="${esc(t.name)} set: ${esc(d.dust.name)}"></td></tr>`).join("")}</tbody></table></div></fieldset>
    <fieldset><legend>Different cards</legend><p class="muted">Milestones for how many different cards someone has (servants and Craft Essences), each taken once.</p>
      <ol class="pk-o-miles">${ml.map((m, i) => `<li><label>At <input type="number" min="1" max="10000" data-pk-in="ma-${i}" value="${m[0]}"> cards</label><label><input type="number" min="0" max="50" data-pk-in="mp-${i}" value="${m[1]}"> packs</label><label><input type="number" min="0" data-pk-in="md-${i}" value="${m[2]}"> ${esc(d.dust.name)}</label><button type="button" class="btn ghost sm" data-action="pk-o-mdel" data-k="${i}">Remove</button></li>`).join("")}</ol>
      <p><button type="button" class="btn ghost sm" data-action="pk-o-madd"${ml.length < 20 ? "" : " disabled"}>Add a milestone</button></p></fieldset>
    <fieldset><legend>Daily streak</legend>
      <label>Every <input type="number" min="0" max="30" data-pk-in="skd" value="${sk.days}"> days in a row of taking today's packs (0: off)</label>
      <label>brings <input type="number" min="0" max="20" data-pk-in="skp" value="${sk.packs}"> more packs</label></fieldset></div>`;
}
function pkOwnRulesHTML(d) {
  return `<div class="pk-o-rules">
    <fieldset><legend>Packs</legend>
      <label>A pack every <input type="number" min="0.25" max="168" step="0.25" data-pk-in="th" value="${d.timer.hours}"> hours</label>
      <label>The timer stops at <input type="number" min="1" max="100" data-pk-in="tc" value="${d.timer.cap}"> packs</label>
      <label>Daily bonus <input type="number" min="0" max="20" data-pk-in="dl" value="${d.daily}"> packs (from 00:00 UTC)</label>
      <label>A new player starts with <input type="number" min="0" max="50" data-pk-in="st" value="${d.start}"> packs</label></fieldset>
    <fieldset><legend>The currency</legend>
      <label>Its name <input data-pk-in="dn" value="${esc(d.dust.name)}" maxlength="24"></label>
      <div class="pk-o-scroll"><table class="pk-o-t"><thead><tr><th>Tier</th><th>An extra servant breaks into</th><th>Crafting one costs</th></tr></thead><tbody>${d.tiers.slice().reverse().map((t) => `<tr${pkTierAttr(t)} style="${pkTierStyle(t)}"><th><i class="pk-dot"></i>${esc(t.name)}</th>
        <td><input type="number" min="0" data-pk-in="dg-${esc(t.id)}" value="${d.dust.get[t.id] || 0}" aria-label="${esc(t.name)}: breaks into"></td><td><input type="number" min="0" data-pk-in="dc-${esc(t.id)}" value="${d.dust.cost[t.id] || 0}" aria-label="${esc(t.name)}: crafting costs"></td></tr>`).join("")}</tbody></table></div>
      <label>Craft Essences are worth <input type="number" min="0" max="100" data-pk-in="cw" value="${d.ce.worth}">% of a servant of the same tier, both ways</label>
      <label>A servant's copies up to NP<input type="number" min="1" max="5" data-pk-in="np" value="${d.np || 1}"> raise its NP; only the ones past it break (1: every copy past the first breaks)</label>
      <label>Fake-outs: <input type="number" min="0" max="100" data-pk-in="fk" value="${d.fake == null ? 100 : d.fake}">% of packs with an Epic or better crack (a Legendary: catch fire) before they open</label>
      <p class="muted">0 to craft: that tier can't be crafted.</p></fieldset>
    <fieldset><legend>More</legend>
      <label><input type="checkbox" data-pk-in="jp"${d.jp ? " checked" : ""}> JP's cards too (the ${PK.cfg.extra.filter((e) => e[0] < PK_CE).length} servants and ${PK.cfg.extra.filter((e) => e[0] >= PK_CE).length} Craft Essences NA doesn't have yet)</label>
      <label><input type="checkbox" data-pk-in="trades"${d.trades ? " checked" : ""}> Friends can trade</label>
      <label>New players see cards as <select data-pk-in="look"><option value="frame"${d.look === "frame" ? " selected" : ""}>Saint Graph</option><option value="tcg"${d.look === "tcg" ? " selected" : ""}>Trading card</option></select> (each player can switch)</label></fieldset>
    <fieldset><legend>The market</legend>
      <label><input type="checkbox" data-pk-in="mko"${d.market.on ? " checked" : ""}> Open</label>
      <label><input type="number" min="0" max="128" data-pk-in="mks" value="${d.market.stock}"> cards in stock, new every <input type="number" min="1" max="72" data-pk-in="mkh" value="${d.market.hours}"> hours</label>
      <label>It pays <input type="number" min="1" max="90" data-pk-in="mkp" value="${d.market.sell}">% of its price for a card, up to <input type="number" min="0" max="500" data-pk-in="mkc" value="${d.market.cap}"> cards a player a day</label>
      <label>Prices drift up to <input type="number" min="0" max="50" data-pk-in="mkw" value="${d.market.swing}">% from day to day</label>
      <p class="muted">A card's price is its crafting cost, more when few players have it and when it's been bought lately, less when it's been sold.</p></fieldset>
    <fieldset><legend>Shops</legend>
      <label><input type="checkbox" data-pk-in="sho"${d.shop.on ? " checked" : ""}> Open</label>
      <label>Up to <input type="number" min="1" max="50" data-pk-in="shm" value="${d.shop.max}"> cards in a player's shop</label>
      <label>A sale for ${esc(d.dust.name)} keeps <input type="number" min="0" max="50" data-pk-in="shf" value="${d.shop.fee}">% back (it's gone, not yours)</label></fieldset></div>`;
}
function pkOwnGiftHTML(d) {
  const g = PK.cfg.gift;
  return `<div class="pk-o-rules"><p>Give every player some packs, once each. They take it on the Packs page.</p>
    <label>Packs <input type="number" min="1" max="50" data-pk-in="gp" value="${d.gift.packs || 3}"></label>
    <label>A note <input data-pk-in="gn" value="${esc(d.gift.note || "")}" maxlength="120" placeholder="e.g. Thanks for playing!"></label>
    <p><button type="button" class="btn primary" data-action="pk-o-gift">Send it to everyone</button></p>
    ${g.id && g.packs ? `<p class="muted">The gift out now: ${g.packs} pack${g.packs === 1 ? "" : "s"}${g.note ? ", “" + esc(g.note) + "”" : ""}. A new one replaces it: who hasn't taken this one gets the new one instead.</p>` : ""}</div>`;
}
/* 0.72.0: bots (Noyr, 7 Dec: "how do we make bot accounts, automated bot accounts so we can trade, interact with
   their shop and etc."). They live on the server (no accounts) and take turns while people visit the Packs: packs,
   spares broken, a listing or two, a buy from someone's shop, offers answered, now and then one of their own. Here:
   who they are (name, style, taste), whether each plays, how often a turn comes, the tag (Noyr: none "for now, add
   when we hit 100 players": Auto), how each is doing, and a turn on demand with what it did. */
const PK_BOT_STYLE = {collector: ["Collector", "pays more for cards of its taste and keeps them"], haggler: ["Haggler", "buys only bargains and asks a lot"],
  spender: ["Spender", "opens more packs, pays well, sells cheap"], flipper: ["Flipper", "buys low and sells it on higher"], generous: ["Generous", "easy to trade with, sells cheap"]};
const pkBots = () => ((PK.cfg && PK.cfg.bots && PK.cfg.bots.list) || []).filter((b) => b.on !== false && !(PK.cfg.bots.on === false));
function pkOwnBotsHTML(d) {
  const B = d.bots || {on: true, pace: 30, tag: "auto", list: []}, s = PK.stats, dn = esc(d.dust.name);
  if (!s) api("GET", "gacha/stats").then((j) => { PK.stats = j; pkRender(); }).catch((e) => { PK.stats = {err: e.message}; pkRender(); });
  const by = new Map(((s && s.bots) || []).map((x) => [x.id, x])), cls = PK.cfg.classes || [];
  const taste = (v) => `<option value=""${v ? "" : " selected"}>Anything</option><option value="ce"${v === "ce" ? " selected" : ""}>Craft Essences</option>` + cls.map((c) => `<option value="${esc(c)}"${v === c ? " selected" : ""}>${esc(c)}</option>`).join("");
  const row = (b, i) => { const x = by.get(b.id);
    return `<tr${b.on ? "" : ` class="off"`}><td><input data-pk-in="bn-${i}" value="${esc(b.name)}" maxlength="24" aria-label="Name of bot ${i + 1}"></td>
      <td><select data-pk-in="bs-${i}" aria-label="How ${esc(b.name)} plays">${Object.entries(PK_BOT_STYLE).map(([k, [l]]) => `<option value="${k}"${b.style === k ? " selected" : ""}>${l}</option>`).join("")}</select><small class="muted">${esc((PK_BOT_STYLE[b.style] || ["", ""])[1])}</small></td>
      <td><select data-pk-in="bt-${i}" aria-label="What ${esc(b.name)} likes">${taste(b.taste)}</select></td>
      <td><label class="pk-sw"><input type="checkbox" data-pk-in="bo-${i}"${b.on ? " checked" : ""}> Plays</label></td>
      <td class="pk-o-bst">${x ? `${pkNum(x.opened)} packs · ${pkNum(x.dust)} ${dn} · ${pkNum(x.up)} in its shop · score ${pkNum(x.pts)}` : `<span class="muted">Hasn't played yet</span>`}</td>
      <td><button type="button" class="btn ghost sm" data-action="pk-o-bdel" data-k="${i}" aria-label="Remove ${esc(b.name)}">Remove</button></td></tr>`; };
  const last = s && s.botTurn ? frAgo(s.botTurn) : "";
  const log = PK.botLog ? `<div class="pk-o-prev" role="status"><p><b>${esc(PK.botLog.bot)}</b> ${PK.botLog.log.length ? "played:" : "had nothing to do this time."}</p>${PK.botLog.log.length ? `<ul class="pk-o-bad">${PK.botLog.log.map((l) => `<li>${pkBotLine(l)}</li>`).join("")}</ul>` : ""}</div>` : "";
  return `<div class="pk-o-rules pk-o-bots">
    <p class="muted">Bots play the Packs on the server, with no accounts: nobody can sign in as one. Each opens packs, breaks spares, keeps a shop, buys from other shops when the price is right, answers trade offers and now and then makes one. They show on the board and in the friends' feed like players. A turn comes while people visit the Packs, one bot at a time.</p>
    <fieldset><legend>Turns</legend>
      <label class="pk-sw"><input type="checkbox" data-pk-in="bon"${B.on ? " checked" : ""}> Bots play</label>
      <label>A bot's turn every <input type="number" min="10" max="1440" data-pk-in="bpace" value="${B.pace}"> minutes</label>
      <label>Show that a bot is one <select data-pk-in="btag"><option value="auto"${B.tag === "auto" ? " selected" : ""}>From 100 players</option><option value="on"${B.tag === "on" ? " selected" : ""}>Always</option><option value="off"${B.tag === "off" ? " selected" : ""}>Never</option></select></label>
      ${s && !s.err ? `<p class="muted">${s.botTag ? "Players see a bot tag now." : "No bot tag shows now."} ${pkNum(s.players)} ${s.players === 1 ? "player" : "players"}.${last ? " Last turn " + last + "." : ""}</p>` : ""}</fieldset>
    <div class="pk-o-scroll"><table class="pk-o-t pk-o-bt"><thead><tr><th>Name</th><th>How it plays</th><th>Likes</th><th></th><th>How it's doing</th><th></th></tr></thead><tbody>${B.list.map(row).join("")}</tbody></table></div>
    <p><button type="button" class="btn ghost sm" data-action="pk-o-badd"${B.list.length >= 12 ? " disabled" : ""}>Add a bot</button> <span class="muted">Up to 12.</span></p>
    <p><button type="button" class="btn ghost sm" data-action="pk-o-bturn"${B.on && B.list.some((b) => b.on) && !pkDirty() && !PK.botBusy ? "" : " disabled"}>Let one play now</button> <span class="muted">${pkDirty() ? "Save first, so it plays with these settings." : "The next in line takes a turn and you see what it did."}</span></p>
    ${log}</div>`;
}
// (what a bot did, with card names for the server's numbers: "No. 2" a servant, "CE 48" a Craft Essence)
const pkBotLine = (l) => esc(l).replace(/\b(No\.|CE) (\d+)\b/g, (m, k, n) => { const x = pkInfo(k === "CE" ? PK_CE + Number(n) : Number(n)); return x && x.n ? "<b>" + esc(x.n) + "</b>" : m; });
// (a bot's name with its tag, when players are meant to see it)
const pkWho = (name, bot) => esc(name) + (bot ? ` <span class="pk-bot">bot</span>` : "");
function pkOwnStatsHTML() {
  const s = PK.stats;
  if (!s) { api("GET", "gacha/stats").then((j) => { PK.stats = j; pkRender(); }).catch((e) => { PK.stats = {err: e.message}; pkRender(); }); return `<p class="muted">Loading…</p>`; }
  if (s.err) return `<p class="pk-err">${esc(s.err)}</p>`;
  return `<dl class="pk-o-stats"><div><dt>Players</dt><dd>${pkNum(s.players)}${(s.bots || []).length ? ` <small>and ${pkN(s.bots.length, "bot", "bots")}</small>` : ""}</dd></div><div><dt>Packs opened</dt><dd>${pkNum(s.opened)}</dd></div><div><dt>Cards held</dt><dd>${pkNum(s.cards)}</dd></div>
    <div><dt>Trades made</dt><dd>${pkNum(s.tradesDone)} <small>of ${pkNum(s.trades)} offers</small></dd></div></dl><p><button type="button" class="btn ghost sm" data-action="pk-o-stats">Again</button></p>${pkOwnResetHTML(s)}`;
}
// 0.70.0: start every album over (after changing the rates, say). The numbers come from the stats above; RESET typed
// out turns the button on. Unsaved settings hold it back, so the packs given back open with the rates you meant.
const pkRstOk = () => String(PK.rst || "").trim() === "RESET";
const pkN = (n, one, many) => pkNum(n) + " " + (n === 1 ? one : many);
function pkOwnResetHTML(s) {
  const dirty = pkDirty();
  return `<div class="pk-o-rules pk-o-reset"><fieldset><legend>Start every album over</legend>
    <p>Every player loses their cards, ${esc(PK.cfg.dust.name)}, score, showcase and pity count, and gets back every pack they've opened, on top of the packs they have now. Rewards and missions they've taken stay taken: the packs those gave come back with the rest. Open shop listings and trade offers are cancelled, and market prices start fresh.</p>
    <p><strong>${pkN(s.cards, "card goes", "cards go")}</strong> and <strong>${pkN(s.opened, "pack comes", "packs come")} back</strong>, across ${pkN(s.players, "player", "players")}.</p>
    ${dirty ? `<p class="pk-err">Save your changes first, so the packs given back open with the new rates.</p>` : ""}
    <label>Type RESET to confirm <input data-pk-in="rst" autocomplete="off" spellcheck="false" value="${esc(PK.rst || "")}"></label>
    <p><button type="button" class="btn danger solid" data-action="pk-o-reset"${pkRstOk() && !dirty ? "" : " disabled"}>Reset every album</button></p>
    <p class="muted">This can't be undone.</p></fieldset></div>`;
}
async function pkOwnReset() {
  if (!pkRstOk() || pkDirty() || PK.rstBusy) return;
  PK.rstBusy = true; const r = document.querySelector('#packs [data-action="pk-o-reset"]'); if (r) r.disabled = true;
  try {
    const j = await api("POST", "gacha/reset", {confirm: "RESET"});
    PK.rst = ""; Object.assign(PK, {stats: null, board: null, trades: null, mk: null, shop: null});
    toast("Every album starts over: " + pkN(j.cards, "card", "cards") + " gone and " + pkN(j.packs, "pack", "packs") + " given back, across " + pkN(j.players, "player", "players") + ".");
    pkLoad();
  } catch (e) { toast(e.message || "The reset didn't go through. Nothing changed."); }
  PK.rstBusy = false; pkRender();
}
async function pkOwnSave(extra) {
  const d = pkDraft(); if (extra) Object.assign(d, extra);
  PK.oMsg = ""; PK.ownStale = false;
  // (0.73.1: base is when the config this draft was made from was saved, not the newest one a reload brought in since)
  const base = PK.draftAt != null ? PK.draftAt : PK.cfgAt;
  try { const j = await api("PUT", "gacha/cfg", base != null ? {cfg: d, base: base} : {cfg: d}); PK.cfg = j.cfg; PK.cfgAt = j.cfgAt; PK.draft = null; PK.draftAt = null; toast(extra && extra.gift ? "The gift is out: every player can take it now." : "Saved: everyone has the new Packs now."); pkLoad(); }
  catch (e) {
    if (e.error === "cfg_changed") { PK.oMsg = PK_STALE; toast("Not saved: the Packs' settings changed somewhere else since you started."); pkLoad(); }
    else PK.oMsg = e.message || "That didn't save.";
  }
  pkRender();
}

/* ---------- what you press ---------- */
document.addEventListener("click", async (e) => {
  const b = e.target.closest && e.target.closest("#packs [data-action], #pk-stage [data-action], #pk-cv [data-action]"); if (!b || b.disabled) return;
  const a = b.dataset.action, no = Number(b.dataset.no);
  if (!a.startsWith("pk-")) return;
  if (a === "pk-reload") { PK.err = ""; pkLoad(); pkRender(); return; }
  if (a === "pk-view") { PK.view = b.dataset.v; PK.sel = null; if (PK.view === "trades") { PK.trades = null; PK.tNew = null; if (typeof frLoad === "function" && !FR.loaded) frLoad(true); } if (PK.view === "friends") PK.board = null; if (PK.view === "market") { PK.mk = null; PK.shop = null; } pkRender(); return; }
  if (a === "pk-look") { pkLookSet(b.dataset.v); pkRender(); return; }
  if (a === "pk-sound") {
    pkSoundSet(!pkSoundOn()); pkSound("on");
    document.querySelectorAll(".pk-snd").forEach((x) => x.setAttribute("aria-pressed", String(pkSoundOn())));
    toast(pkSoundOn() ? "Sound on." : "Sound off."); return;
  }
  if (a === "pk-claim") {
    b.disabled = true; const j = await pkCall("POST", "gacha/claim", {what: b.dataset.v});
    if (j) { pkSetMe(j.me); pkSound("claim"); toast(j.bonus ? j.got + " packs added: " + (j.got - j.bonus) + " for today and " + j.bonus + " for " + PK.cfg.streak.days + " days in a row." : j.got + " pack" + (j.got === 1 ? "" : "s") + " added."); }
    pkRender(); return;
  }
  if (a === "pk-reward" || a === "pk-reward-all") {
    b.disabled = true; const j = await pkCall("POST", "gacha/reward", a === "pk-reward" ? {key: b.dataset.v} : {all: true});
    if (j) { pkSetMe(j.me); pkSound("claim"); toast("Taken: " + pkPrize(j.packs, j.dust) + "."); }
    pkRender(); return;
  }
  if (a === "pk-set-go") {
    const r = (PK.me.rewards || []).find((x) => x[0] === "s:" + b.dataset.v + ":" + b.dataset.k);
    PK.view = "album"; PK.sel = null; PK.f = {kind: "sv", tier: b.dataset.k, cls: b.dataset.v, have: r && r[1] < r[2] ? "missing" : "all", q: ""}; pkRender(); return;
  }
  if (a === "pk-odds") { PK.odds = PK.odds === b.dataset.id ? null : b.dataset.id; pkRender(); return; }
  if (a === "pk-open") { pkOpen(b.dataset.id, Number(b.dataset.n) || 1); return; }
  if (a === "pk-tear") { if (PK.dragged) { PK.dragged = false; return; } pkTear(); return; }
  if (a === "pk-flip" && PK.dragged) { PK.dragged = false; return; }
  if (a === "pk-flip") { const k = Number(b.dataset.k), st = PK.stage; if (st && st.flipped.has(k) && st.burst == null) pkViewOpen(st.cards[k].no); else pkFlip(k); return; }
  if (a === "pk-flip-all") { pkFlipAll(); return; }
  if (a === "pk-again") { const st = PK.stage; pkOpen(st.pack.id, Math.min(st.n, Math.floor(PK.me.packs / st.pack.cost)) || 1); return; }
  if (a === "pk-done") { pkStageClose(); return; }
  if (a === "pk-f-kind") { PK.f = {kind: b.dataset.v, tier: "", cls: "", have: PK.f.have, q: ""}; PK.sel = null; pkRender(); return; }
  if (a === "pk-f-tier") { PK.f.tier = b.dataset.v; pkRender(); return; }
  if (a === "pk-card" || a === "pk-card-go") { pkViewOpen(no); return; }
  if (a === "pk-cv-x") { pkViewClose(); return; }
  if (a === "pk-mview") { PK.mView = b.dataset.v; pkRender(); return; }
  if (a === "pk-mk-buy") {
    b.disabled = true; const j = await pkCall("POST", "gacha/market/buy", {id: no, price: Number(b.dataset.p)});
    if (j) { pkSetMe(j.me); pkSound("claim"); toast("Bought: " + pkInfo(no).n + (j.card && j.card.isNew ? ", new in your album." : j.card && j.card.np ? ", now NP" + j.card.np + "." : ".")); }
    PK.mk = null; pkRender(); return;
  }
  if (a === "pk-mk-sell") {
    const k = Number(b.dataset.k); b.disabled = true; const j = await pkCall("POST", "gacha/market/sell", {cards: [[no, k]], prices: {[no]: Number(b.dataset.p)}});
    if (j) { pkSetMe(j.me); toast("Sold " + k + ": +" + pkNum(j.dust) + " " + PK.cfg.dust.name + "."); }
    PK.mk = null; pkRender(); return;
  }
  if (a === "pk-sh-form") { PK.cv.shop = {}; pkViewDraw("[data-pk-in=shp]"); return; }
  if (a === "pk-sh-x") { PK.cv.shop = null; pkViewDraw(); return; }
  if (a === "pk-sh-put") {
    const f = PK.cv.shop || {}, wantMode = !!document.querySelector("#pk-cv [data-pk-in=shk][value=want]:checked");
    const wq = String((document.querySelector("#pk-cv [data-pk-in=shw]") || {}).value || "").trim().toLowerCase(), price = Number((document.querySelector("#pk-cv [data-pk-in=shp]") || {}).value);
    let want = 0;
    if (wantMode) { const m = /^(ce)?\s*(\d+)$/.exec(wq); want = m ? (m[1] ? PK_CE + Number(m[2]) : Number(m[2])) : 0; if (!want || !pkTierOfNo(want)) { toast("Name the card you want by its number: 2, or ce48 for a Craft Essence."); return; } }
    else if (!(price >= 1)) { toast("Give it a price of 1 " + PK.cfg.dust.name + " or more."); return; }
    b.disabled = true; const j = await pkCall("POST", "gacha/shop", {sid: no, price: wantMode ? 0 : Math.floor(price), want: want});
    if (j) { pkSetMe(j.me); toast("It's in your shop: " + pkInfo(no).n + (want ? " for " + pkInfo(want).n : " for " + pkNum(Math.floor(price)) + " " + PK.cfg.dust.name) + "."); PK.cv.shop = null; PK.shop = null; void f; }
    pkViewDraw(); pkRender(); return;
  }
  if (a === "pk-sh-buy" || a === "pk-sh-cancel") {
    b.disabled = true; const j = await pkCall("POST", "gacha/shop/" + encodeURIComponent(b.dataset.id) + (a === "pk-sh-buy" ? "/buy" : "/cancel"), {});
    if (j) { pkSetMe(j.me); if (a === "pk-sh-buy") pkSound("claim"); toast(a === "pk-sh-buy" ? "It's yours: " + pkInfo(j.card.no).n + "." : "Back in your album."); }
    PK.shop = null; pkRender(); return;
  }
  if (a === "pk-cv-flip") { PK.cv.flip = !PK.cv.flip; const c = document.querySelector("#pk-cv .pk-cv-card"); if (c) { c.classList.add("ease"); c.classList.toggle("flipped", PK.cv.flip); } return; }
  if (a === "pk-cv-reset") { PK.cv.flip = false; const c = document.querySelector("#pk-cv .pk-cv-card"); if (c) c.classList.remove("flipped"); pkViewTurn(0, 0, true); return; }
  if (a === "pk-cv-pc") { const bn = pkBase(no), ce = pkIsCe(bn); pkViewClose(); if (PK.stage) pkStageClose(); if (typeof pcShow === "function") pcShow(ce ? bn - PK_CE : bn, ce); return; }
  if (a === "pk-break" || a === "pk-break-all") {
    const j = await pkCall("POST", "gacha/break", a === "pk-break" ? {cards: [[no, 99999]]} : {extras: true, ce: b.dataset.v === "ce"});
    if (j) { pkSetMe(j.me); toast("+" + pkNum(j.dust) + " " + PK.cfg.dust.name + "."); }
    pkRender(); if (PK.cv) pkViewDraw(`[data-action="${a}"]`); return;
  }
  if (a === "pk-craft") {
    const j = await pkCall("POST", "gacha/craft", {no: no});
    if (j) { pkSetMe(j.me); toast("Crafted: " + pkInfo(no).n + (j.card.isNew ? ", new in your album." : j.card.np ? ", now NP" + j.card.np + "." : ".")); }
    pkRender(); if (PK.cv) pkViewDraw(`[data-action="${a}"]`); return;
  }
  if (a === "pk-show") {
    const cur = PK.me.show || [], next = cur.includes(no) ? cur.filter((x) => x !== no) : cur.concat(no).slice(0, 3);
    const j = await pkCall("POST", "gacha/show", {cards: next});
    if (j) { pkSetMe(j.me); PK.board = null; toast(cur.includes(no) ? "Out of your showcase." : "In your showcase: friends see it now."); }
    pkRender(); if (PK.cv) pkViewDraw(`[data-action="${a}"]`); return;
  }
  if (a === "pk-ask") { const mine = (pkHave().get(no) || 0) > 0; if (PK.cv) pkViewClose(); pkTradeStart("", mine ? [[no, 1]] : [], mine ? 0 : no); return; }
  if (a === "pk-t-with") { pkTradeStart(b.dataset.id); return; }
  if (a === "pk-t-new") { pkTradeStart(""); return; }
  if (a === "pk-t-back") { PK.tNew = null; pkRender(); return; }
  if (a === "pk-t-add") { pkTrayAdd(b.dataset.v, no); return; }
  if (a === "pk-t-rm") { const T = PK.tNew, l = (b.dataset.v === "give" ? T.give : T.want); const i = l.findIndex((x) => x[0] === no); if (i >= 0) { if (l[i][1] > 1) l[i][1]--; else l.splice(i, 1); } pkRender(); return; }
  if (a === "pk-t-send") {
    const T = PK.tNew; b.disabled = true;
    try { await api("POST", "gacha/trades", {to: T.to, give: T.give, want: T.want}); PK.tNew = null; PK.trades = null; toast("Offer sent."); }
    catch (err) { T.err = err.message || "That didn't send."; }
    pkRender(); return;
  }
  if (a === "pk-t-accept" || a === "pk-t-decline" || a === "pk-t-cancel") {
    b.disabled = true;
    const j = await pkCall("POST", "gacha/trades/" + b.dataset.id + "/" + a.slice(5));
    if (j) { if (j.me) pkSetMe(j.me); toast(a === "pk-t-accept" ? "Traded. The cards are in your album." : a === "pk-t-decline" ? "Declined." : "Cancelled."); if (a === "pk-t-accept") pkLoad(); }
    PK.trades = null; pkRender(); return;
  }
  // the owner
  if (!PK.owner) return;
  const d = pkDraft();
  if (a === "pk-o-view") { PK.oView = b.dataset.v; if (PK.oView === "stats") PK.stats = null; pkRender(); return; }
  if (a === "pk-o-kind") { PK.oKind = b.dataset.v; PK.o.c = ""; PK.oCopy = ""; pkRender(); return; }
  if (a === "pk-o-stats") { PK.stats = null; pkRender(); return; }
  if (a === "pk-o-badd") { const B = d.bots; let k = 1; while (B.list.some((b) => b.id === "bot" + String(k).padStart(2, "0"))) k++; if (k > 99 || B.list.length >= 12) return; B.list.push({id: "bot" + String(k).padStart(2, "0"), name: "New bot " + k, style: "collector", taste: "", on: true}); pkRender(); return; }
  if (a === "pk-o-bdel") { d.bots.list.splice(Number(b.dataset.k), 1); pkRender(); return; }
  if (a === "pk-o-bturn") {
    PK.botBusy = true; pkRender();
    try { PK.botLog = await api("POST", "gacha/bots/turn", {}); PK.stats = null; PK.board = null; PK.shop = null; PK.trades = null; }
    catch (err) { toast(err.message || "The bot couldn't play."); }
    PK.botBusy = false; pkRender(); return;
  }
  if (a === "pk-o-undo") { PK.draft = null; PK.draftAt = null; PK.oMsg = ""; pkRender(); return; }
  if (a === "pk-o-save") { pkOwnSave(); return; }
  if (a === "pk-o-reset") { pkOwnReset(); return; }
  if (a === "pk-o-copy") {
    const text = pkListText(d, PK.oKind); PK.oListOpen = true; PK.oCopy = "";
    try { await navigator.clipboard.writeText(text); toast("Copied: " + pkN(text.split("\n").filter((l) => l && l[0] !== "#").length, "line", "lines") + ". Paste it anywhere to keep or send it."); }
    catch (err) { PK.oCopy = text; pkRender(); const ta = document.querySelector("#packs [data-pk-copy]"); if (ta) { ta.focus(); ta.select(); } }
    return;
  }
  if (a === "pk-o-check") { PK.oListOpen = true; PK.oPrev = pkListPreview(d, pkParseList(PK.oPaste, d)); pkRender(); return; }
  if (a === "pk-o-apply") {
    const p = PK.oPrev; if (!p || !p.change.length) return;
    pkListApply(d, p); PK.oPrev = null; PK.oPaste = "";
    toast(pkN(p.change.length, "card moves", "cards move") + " tier. Save for everyone to keep it."); pkRender(); return;
  }
  if (a === "pk-o-gift") {
    const p = Number((document.querySelector('[data-pk-in="gp"]') || {}).value) || 0, n = ((document.querySelector('[data-pk-in="gn"]') || {}).value || "").trim();
    if (!(p > 0)) { toast("How many packs?"); return; }
    pkOwnSave({gift: {id: "g" + Date.now().toString(36), packs: Math.min(50, Math.floor(p)), note: n}}); return;
  }
  if (a === "pk-o-tadd") { let k = d.tiers.length + 1; while (d.tiers.some((t) => t.id === "t" + k)) k++; const id = "t" + k; d.tiers.push({id: id, name: "New tier", color: "#e06c9f", rate: 1}); d.dust.get[id] = 0; d.dust.cost[id] = 0; if (d.points) d.points[id] = 0; if (d.sets) { d.sets.packs[id] = 0; d.sets.dust[id] = 0; } pkRender(); return; }
  if (a === "pk-o-tdel") {
    const i = Number(b.dataset.k), t = d.tiers[i]; if (!t || d.tiers.length < 2) return;
    d.tiers.splice(i, 1); const to = d.tiers[Math.max(0, i - 1)].id;
    [d.byRarity, d.ce.byRarity].forEach((m) => Object.keys(m).forEach((r) => { if (m[r] === t.id) m[r] = to; }));
    [d.assign, d.ce.assign].forEach((m) => Object.keys(m).forEach((k) => { if (m[k] === t.id) delete m[k]; }));
    d.packs.forEach((p) => { if (p.last === t.id) p.last = ""; if (p.rates) delete p.rates[t.id]; });
    if (d.pity.tier === t.id) d.pity.tier = d.tiers[d.tiers.length - 1].id;
    delete d.dust.get[t.id]; delete d.dust.cost[t.id]; if (d.points) delete d.points[t.id]; if (d.sets) { delete d.sets.packs[t.id]; delete d.sets.dust[t.id]; }
    pkRender(); return;
  }
  if (a === "pk-o-tmove") { const i = Number(b.dataset.k), j = i + Number(b.dataset.v); if (j < 0 || j >= d.tiers.length) return; const x = d.tiers[i]; d.tiers[i] = d.tiers[j]; d.tiers[j] = x; pkRender(); return; }
  if (a === "pk-o-padd") { let k = d.packs.length + 1; while (d.packs.some((p) => p.id === "p" + k)) k++; d.packs.push({id: "p" + k, name: "New pack", size: 5, cost: 1, last: "", ce: 0, classes: [], only: [], onlyCe: [], rates: null, color: "#8a5bd6", cover: {no: 0, cls: ""}, feat: {cards: [], share: 50}, from: 0, to: 0, on: true}); pkRender(); return; }
  if (a === "pk-o-pdel") { const i = Number(b.dataset.k); if (d.packs.length > 1) d.packs.splice(i, 1); pkRender(); return; }
  if (a === "pk-o-madd") { d.miles = d.miles || []; const top = d.miles.reduce((x, m) => Math.max(x, m[0]), 0); d.miles.push([top ? top * 2 : 25, 2, 0]); pkRender(); return; }
  if (a === "pk-o-mdel") { d.miles.splice(Number(b.dataset.k), 1); pkRender(); return; }
  if (a === "pk-o-misadd") { d.missions = d.missions || []; let k = d.missions.length + 1; while (d.missions.some((m) => m.id === "m" + k)) k++; d.missions.push({id: "m" + k, kind: "open", n: 1, tier: "", packs: 1, dust: 0}); pkRender(); return; }
  if (a === "pk-o-misdel") { d.missions.splice(Number(b.dataset.k), 1); pkRender(); }
});
// fields: the album's filters, the trade's friend and searches, and the owner's settings
document.addEventListener("input", (e) => {
  const t = e.target; if (!t || !t.dataset || !t.dataset.pkIn || !t.closest("#packs")) return;
  const k = t.dataset.pkIn;
  if (k === "q") { PK.f.q = t.value; pkRender(); return; }
  if (k.startsWith("tq-")) { PK.tNew.q[k.slice(3)] = t.value; pkRender(); return; }
  if (k === "oq") { PK.o.q = t.value; pkRender(); return; }
  if (k === "opaste") { PK.oPaste = t.value; PK.oPrev = null; const c = document.querySelector('#packs [data-action="pk-o-check"]'); if (c) c.disabled = !t.value.trim(); const pv = document.querySelector("#packs .pk-o-prev"); if (pv) pv.remove(); return; }
  if (k === "rst") { PK.rst = t.value; const r = document.querySelector('#packs [data-action="pk-o-reset"]'); if (r) r.disabled = !pkRstOk() || pkDirty(); return; }
  // (the shops: a search asks the server, a moment after typing stops)
  if (k === "mq") { PK.mq = t.value; clearTimeout(PK.mqT); PK.mqT = setTimeout(() => { PK.shop = null; pkRender(); }, 350); return; }
  if (!PK.owner || t.type === "checkbox" || t.tagName === "SELECT") return;
  // (a chance in % moves the other tiers too: it lands when you leave the box, not at each key, so 1 → 10 → 100 on the
  // way to 100 doesn't lose the others' proportions)
  if (/^(tc?pc|ppc|gpc)-/.test(k)) return;
  // (typed settings land in the draft without drawing the page again, so typing isn't interrupted)
  pkOwnField(t, false);
});
document.addEventListener("change", (e) => {
  const t = e.target; if (!t || !t.dataset || !t.dataset.pkIn || !t.closest("#packs")) return;
  const k = t.dataset.pkIn;
  if (k === "cls") { PK.f.cls = t.value; pkRender(); return; }
  if (k === "have") { PK.f.have = t.value; pkRender(); return; }
  if (k === "t-to") { PK.tNew.wantNo = 0; pkTradeTo(t.value); return; }
  if (k === "or" || k === "oc" || k === "ot") { PK.o[k.slice(1)] = t.value; pkRender(); return; }
  if (k === "rst" || k === "opaste") return;
  if (!PK.owner) return;
  // (a typed field changes as you leave it: drawing the page then would swallow a press on Save, so it's drawn when
  // the focus has gone somewhere other than a button; see focusout below)
  const typed = t.tagName === "INPUT" && !/^(checkbox|color)$/.test(t.type);
  pkOwnField(t, !typed); if (typed) PK.ownStale = true;
  if (/^(tc?pc|ppc|gpc)-/.test(k)) pkPctSync();
});
// (the list's box stays open or shut across redraws)
document.addEventListener("toggle", (e) => { const t = e.target; if (t && t.matches && t.matches('#packs details[data-pk-det="list"]')) PK.oListOpen = t.open; }, true);
document.addEventListener("focusout", (e) => {
  const t = e.target; if (!PK.ownStale || !t || !t.closest || !t.closest("#packs .pk-own")) return;
  const to = e.relatedTarget; if (to && to.closest && to.closest("#packs button, #pk-stage button")) return;
  PK.ownStale = false; setTimeout(() => { if (!(document.activeElement && document.activeElement.closest && document.activeElement.closest("#packs input"))) pkRender(); }, 0);
});
const pkNums = (v, ok) => v.split(/[\s,;]+/).map(Number).filter((x) => x > 0 && ok(x));
function pkOwnField(t, redraw) {
  const d = pkDraft(), k = t.dataset.pkIn, v = t.value, n = Number(v), m = /^([a-z]+)-(\d+)(?:-(.+))?$/.exec(k);
  const P = m ? d.packs[m[2]] : null;
  if (m && m[1] === "tn") d.tiers[m[2]].name = v;
  else if (m && m[1] === "tc") d.tiers[m[2]].color = v;
  else if (m && m[1] === "trb") d.tiers[m[2]].color = t.checked ? "rainbow" : "#e0b04e";
  else if (m && m[1] === "tr") d.tiers[m[2]].rate = Math.max(0, n || 0);
  else if (m && (m[1] === "tpc" || m[1] === "tcpc")) { if (v.trim() !== "") pkSetPct(d, Number(m[2]), n, m[1] === "tcpc"); }
  else if (m && m[1] === "tcr") d.tiers[m[2]].ceRate = v.trim() === "" ? null : Math.max(0, n || 0);
  else if (m && m[1] === "tp") { d.points = d.points || {}; d.points[d.tiers[m[2]].id] = Math.max(0, Math.floor(n) || 0); }
  else if (m && m[1] === "bn") d.bots.list[m[2]].name = v;
  else if (m && m[1] === "bs") d.bots.list[m[2]].style = v;
  else if (m && m[1] === "bt") d.bots.list[m[2]].taste = v;
  else if (m && m[1] === "bo") d.bots.list[m[2]].on = t.checked;
  else if (k === "bon") d.bots.on = t.checked;
  else if (k === "bpace") d.bots.pace = Math.max(10, Math.floor(n) || 30);
  else if (k === "btag") d.bots.tag = v;
  else if (k.startsWith("by-")) d.byRarity[k.slice(3)] = v;
  else if (k.startsWith("cby-")) d.ce.byRarity[k.slice(4)] = v;
  else if (k === "py") d.pity.packs = Math.max(0, Math.floor(n) || 0);
  else if (k === "pyt") d.pity.tier = v;
  else if (k.startsWith("sv-") || k.startsWith("cv-")) { const map = k.startsWith("cv-") ? d.ce.assign : d.assign, no = k.slice(3); if (v === "") delete map[no]; else map[no] = v; }
  else if (k.startsWith("ck-")) { const c = k.slice(3); d.ce.kinds = t.checked ? Array.from(new Set(d.ce.kinds.concat(c))) : d.ce.kinds.filter((x) => x !== c); }
  else if (k === "obulk") {
    if (!v) return;
    const o = PK.o, q = o.q.trim().toLowerCase(), kind = PK.oKind, map = kind === "ce" ? d.ce.assign : d.assign;
    pkOwnerRows(kind).filter((x) => (!q || x.n.toLowerCase().includes(q) || String(x.no) === q) && (o.r === "" || String(x.r) === o.r) && (!o.c || (kind === "ce" ? x.kind === o.c : x.c === o.c)) && (!o.t || x.t === o.t))
      .forEach((x) => { if (v === "by") delete map[x.no]; else map[x.no] = v; });
  }
  else if (m && m[1] === "pn") P.name = v;
  else if (m && m[1] === "pc") P.color = v;
  else if (m && m[1] === "pon") P.on = t.checked;
  else if (m && m[1] === "ps") P.size = Math.min(10, Math.max(1, Math.floor(n) || 1));
  else if (m && m[1] === "pk") P.cost = Math.min(10, Math.max(1, Math.floor(n) || 1));
  else if (m && m[1] === "pe") P.ce = Math.min(100, Math.max(0, Math.floor(n) || 0));
  else if (m && m[1] === "pl") P.last = v;
  else if (m && m[1] === "pvn") P.cover = Object.assign({}, P.cover, {no: PK.cfg.rarity[n] != null ? n : 0});
  else if (m && m[1] === "pvc") P.cover = Object.assign({}, P.cover, {cls: v});
  else if (m && m[1] === "pcl") { const c = m[3]; P.classes = t.checked ? Array.from(new Set(P.classes.concat(c))) : P.classes.filter((x) => x !== c); }
  else if (m && m[1] === "po") P.only = pkNums(v, (x) => PK.cfg.rarity[x] != null);
  else if (m && m[1] === "poc") P.onlyCe = pkNums(v, (x) => PK.cfg.ceRarity[x] != null);
  else if (m && m[1] === "pr") P.rates = t.checked ? Object.fromEntries(d.tiers.map((x) => [x.id, x.rate])) : null;
  else if (m && m[1] === "prt") { if (P.rates) P.rates[m[3]] = Math.max(0, n || 0); }
  else if (m && m[1] === "ppc") { if (P.rates && v.trim() !== "") { const on = pkPctOn(d, P.ce >= 100), g = pkPackGet(P), tt = d.tiers.find((x) => x.id === m[3]); on.forEach((x) => (P.rates[x.id] = g(x))); pkPctSpread(on, tt, n, g, (x, w) => (P.rates[x.id] = w)); } }
  else if (m && (m[1] === "pfs" || m[1] === "pfc")) {
    const f = P.feat || {cards: [], share: 50}, ce = m[1] === "pfc", keep = f.cards.filter((id) => pkIsCe(id) !== ce);
    const add = ce ? pkNums(v, (x) => PK.cfg.ceRarity[x] != null).map((x) => PK_CE + x) : pkNums(v, (x) => PK.cfg.rarity[x] != null);
    P.feat = {cards: ce ? keep.concat(add) : add.concat(keep), share: f.share};
  }
  else if (m && m[1] === "pfh") P.feat = Object.assign({cards: []}, P.feat, {share: Math.min(100, Math.max(1, Math.floor(n) || 50))});
  else if (m && m[1] === "pfa") P.from = pkLocalMs(v);
  else if (m && m[1] === "pfb") P.to = pkLocalMs(v);
  else if (m && /^m[apd]$/.test(m[1])) { const row = d.miles[m[2]]; if (row) row["apd".indexOf(m[1][1])] = Math.max(0, Math.floor(n) || 0); }
  else if (m && m[1] === "mk") { const x = d.missions[m[2]]; if (x) { x.kind = v; x.tier = v === "tier" ? x.tier || d.tiers[Math.max(0, d.tiers.length - 2)].id : ""; } }
  else if (m && m[1] === "mt") { const x = d.missions[m[2]]; if (x) x.tier = v; }
  else if (m && m[1] === "mn") { const x = d.missions[m[2]]; if (x) x.n = Math.max(1, Math.floor(n) || 1); }
  else if (k.startsWith("mp2-")) { const x = d.missions[k.slice(4)]; if (x) x.packs = Math.max(0, Math.floor(n) || 0); }
  else if (k.startsWith("md2-")) { const x = d.missions[k.slice(4)]; if (x) x.dust = Math.max(0, Math.floor(n) || 0); }
  else if (k === "np") d.np = Math.min(5, Math.max(1, Math.floor(n) || 1));
  else if (k === "fk") d.fake = Math.min(100, Math.max(0, Math.floor(n) || 0));
  else if (k === "mko") d.market.on = t.checked;
  else if (k === "sho") d.shop.on = t.checked;
  else if (k === "mks" || k === "mkh" || k === "mkp" || k === "mkw" || k === "mkc") d.market[{mks: "stock", mkh: "hours", mkp: "sell", mkw: "swing", mkc: "cap"}[k]] = Math.max(0, Math.floor(n) || 0);
  else if (k === "shm" || k === "shf") d.shop[k === "shm" ? "max" : "fee"] = Math.max(0, Math.floor(n) || 0);
  else if (k === "gdo") d.god.odds = Math.max(0, Math.floor(n) || 0);
  else if (/^su[01][nom]$/.test(k)) { const x = pkSupDraft(d)[Number(k[2])], f = k[3]; if (f === "n") x.name = v; else if (f === "o") x.odds = Math.min(1e7, Math.max(0, Math.floor(n) || 0)); else x.mult = Math.min(1000, Math.max(1, Math.floor(n) || 1)); }
  else if (k === "gdn") d.god.name = v;
  else if (k === "gdc") d.god.ce = Math.min(100, Math.max(0, Math.floor(n) || 0));
  else if (k.startsWith("gpc-")) { if (v.trim() !== "") pkPctSpread(pkPctOn(d, false), d.tiers.find((x) => x.id === k.slice(4)), n, pkGodGet(d), pkGodPut(d)); }
  else if (k.startsWith("gdr-")) { const w = Math.max(0, n || 0); if (w) d.god.rates[k.slice(4)] = w; else delete d.god.rates[k.slice(4)]; }
  else if (k === "gds") d.god.only = pkNums(v, (x) => PK.cfg.rarity[x] != null);
  else if (k === "gdce") d.god.onlyCe = pkNums(v, (x) => PK.cfg.ceRarity[x] != null);
  else if (k.startsWith("gdp-")) {
    const all = d.packs.map((p) => p.id), on = new Set(d.god.packs.length ? d.god.packs : all), id = k.slice(4);
    if (t.checked) on.add(id); else on.delete(id);
    d.god.packs = on.size === all.length ? [] : all.filter((x) => on.has(x));
  }
  else if (k.startsWith("ssp-")) d.sets.packs[k.slice(4)] = Math.max(0, Math.floor(n) || 0);
  else if (k.startsWith("ssd-")) d.sets.dust[k.slice(4)] = Math.max(0, Math.floor(n) || 0);
  else if (k === "skd") d.streak.days = Math.max(0, Math.floor(n) || 0);
  else if (k === "skp") d.streak.packs = Math.max(0, Math.floor(n) || 0);
  else if (k === "th") d.timer.hours = n;
  else if (k === "tc") d.timer.cap = Math.floor(n);
  else if (k === "dl") d.daily = Math.floor(n);
  else if (k === "st") d.start = Math.floor(n);
  else if (k === "dn") d.dust.name = v;
  else if (k.startsWith("dg-")) d.dust.get[k.slice(3)] = Math.max(0, Math.floor(n) || 0);
  else if (k.startsWith("dc-")) d.dust.cost[k.slice(3)] = Math.max(0, Math.floor(n) || 0);
  else if (k === "cw") d.ce.worth = Math.min(100, Math.max(0, Math.floor(n) || 0));
  else if (k === "jp") d.jp = t.checked;
  else if (k === "trades") d.trades = t.checked;
  else if (k === "look") d.look = v;
  else return;
  if (redraw) pkRender();
  else { const s = document.querySelector("#packs .pk-own-save"), dirty = pkDirty(); if (s) { s.classList.toggle("on", dirty); s.querySelectorAll("button").forEach((x) => { x.disabled = !dirty; }); } }
}
// the stage: Esc closes it (what was drawn is yours already), Tab stays inside
document.addEventListener("keydown", (e) => {
  const cv = document.getElementById("pk-cv");
  if (cv && PK.cv) {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); pkViewClose(); return; }
    if (e.key === "Tab") {
      const f = [...cv.querySelectorAll("button:not([disabled]), [tabindex='0']")]; if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      return;
    }
    // (the arrow keys turn the card when it has the focus)
    const turn = {ArrowLeft: [0, -20], ArrowRight: [0, 20], ArrowUp: [12, 0], ArrowDown: [-12, 0]}[e.key];
    if (turn && document.activeElement && document.activeElement.classList.contains("pk-cv-stage")) { e.preventDefault(); pkViewTurn(PK.cv.rx + turn[0], PK.cv.ry + turn[1], true); }
    return;
  }
  const el = document.getElementById("pk-stage"); if (!el || !PK.stage) return;
  if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (!PK.stage.busy) pkStageClose(); return; }
  if (e.key === "Tab") {
    const f = [...el.querySelectorAll("button:not([disabled])")]; if (!f.length) return;
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
  }
}, true);

/* ---------- with the rest of the page ---------- */
const renderChrome81 = renderChrome;
renderChrome = function () {
  const r = renderChrome81.apply(this, arguments);
  try {
    const b = document.getElementById("tab-packs"); if (b) b.hidden = !API.on;
    const v = document.getElementById("view-packs"); if (v) v.hidden = S.tab !== "packs";
    if (S.tab === "packs") { if (API.user && !PK.busy && (!PK.loaded || (Date.now() - PK.at > 60000 && !PK.stage))) pkLoad(); pkRender(); }
    else { if (PK.stage) { PK.stage = null; pkStageDraw(); } if (PK.cv) { PK.cv = null; pkViewDraw(); } }
    pkDot();
  } catch (e) { console.error(e); }
  return r;
};
const renderAll81 = renderAll;
renderAll = function () { const r = renderAll81.apply(this, arguments); try { if (S.tab === "packs" && !(document.activeElement && document.activeElement.closest && document.activeElement.closest("#packs input, #packs select"))) pkRender(); } catch (e) { console.error(e); } return r; };
// signing in or out changes everything here
const acctPaint81 = acctPaint;
acctPaint = function () {
  const r = acctPaint81.apply(this, arguments);
  try {
    const id = API.user ? API.user.id : "";
    if (PK.uid !== id) { PK.uid = id; Object.assign(PK, {loaded: false, cfg: null, me: null, trades: null, draft: null, stats: null, sel: null, tNew: null, board: null}); if (PK.cv) { PK.cv = null; pkViewDraw(); } if (S.tab === "packs") { if (id) pkLoad(); pkRender(); } }
    const b = document.getElementById("tab-packs"); if (b) b.hidden = !API.on;
    pkDot();
  } catch (e) { console.error(e); }
  return r;
};
PK.timer = setInterval(pkTick, 1000);
// a picture that can't be loaded (offline, or one Atlas Academy doesn't have) leaves the card's colours, not a broken icon
document.addEventListener("error", (e) => { const t = e.target; if (t && t.tagName === "IMG" && t.closest && t.closest("#packs, #pk-stage, .pk-fshow")) t.classList.add("pk-broken"); }, true);
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.tab === "packs" && API.user && Date.now() - PK.at > 60000 && !PK.stage) pkLoad(); });
// for the tests
window.__fgiPacks = {card: (id) => pkViewOpen(id), fakeOf: (ts, god) => pkFakeOf(ts.map((t) => ({t: t})), god), view: () => PK.cv ? Object.assign({}, PK.cv, {from: undefined}) : null, chance: (id) => PK.cfg.packs.map((p) => [p.id, pkChance(id, p)]), score: (id, n) => pkScore(id, n),
  dot: () => { pkDot(); const d = document.querySelector("#tab-packs .pk-tdot"); return d ? !d.hidden : null; }, waiting: () => pkWaitingKeys(), state: () => ({loaded: PK.loaded, cfg: PK.cfg, cfgAt: PK.cfgAt, draftAt: PK.draftAt, me: PK.me, owner: PK.owner, view: PK.view, look: pkLook(), stage: PK.stage ? {phase: PK.stage.phase, cards: PK.stage.cards, flipped: [...PK.stage.flipped], burst: PK.stage.burst, fake: PK.stage.fake, god: PK.stage.god} : null, draft: PK.draft, board: PK.board}),
  load: () => pkLoad()};
