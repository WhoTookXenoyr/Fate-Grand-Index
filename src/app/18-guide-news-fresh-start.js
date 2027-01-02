/* ================= v15: fresh start, a short guide, What's new, grails counted, quick set, trait check ================= */
// Everything here is drawn once and left still: no blur, no looping animation, nothing that repaints on its own.
// alpha until 0.50.0, beta from there until the full website and app: 1.0.0
const APP_VER = "0.99.17-beta";
const APP_STAGE = /-beta\b/.test(APP_VER) ? "beta" : "alpha", APP_NUM = APP_VER.replace(/-.*$/, "");
const INTRO_KEY = "spirit-origin-list:v1:intro", NEWS_KEY = "spirit-origin-list:v1:news";
const TRK_KEY = "spirit-origin-list:v1:traitkeep", TRN_KEY = "spirit-origin-list:v1:traitnote";
const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

/* ---------- the title takes you Home ---------- */
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest('[data-action="go-home"]'); if (!b) return;
  e.preventDefault();
  const t = document.getElementById("tab-home"); if (t && S.tab !== "home") t.click();
  window.scrollTo({top: 0});
});

/* ---------- grails: how many it took to get there ---------- */
// Each Holy Grail lifts the cap by 5 up to Lv 90, then by 2 up to Lv 100 and by 2 again up to Lv 120,
// so a ★5 at Lv 100 took 5 grails and at Lv 120 took 15; a ★4 at Lv 100 took 7.
function grailsTo(r, lv) {
  const cap = CAPS[r]; if (!cap || !(lv > cap)) return 0;
  let c = cap, n = 0;
  while (c < lv && n < 60) { c += c < 90 ? 5 : 2; n++; }
  return n;
}
const grailsOf = (s) => grailsTo(num(s.rarity), num(s.level));
const levelStatus14 = levelStatus;
levelStatus = function (s) {
  const st = levelStatus14(s);
  if (st && st.kind === "grail") { const g = grailsOf(s); st.grails = g; st.text = "+" + (num(s.level) - CAPS[s.rarity]) + " · " + plural(g, "grail"); }
  return st;
};
// 0.89.0: the game's small Holy Grail beside a servant's stars: plain once grailed, with a star from Lv 100, and with a
// ring around the star at Lv 120. Drawn as SVGs (Atlas Academy doesn't have these three), 0 when there's no grail.
const GRAIL_PIC = ["", "@@asset:grail-1.svg@@", "@@asset:grail-2.svg@@", "@@asset:grail-3.svg@@"];
function grailTier(s) {
  const r = num(s.rarity), cap = r === 0 ? 65 : CAPS[r], lv = num(s.level);
  return !cap || !(lv > cap) ? 0 : lv >= 120 ? 3 : lv >= 100 ? 2 : 1;
}
function grailIc(s) {
  const t = grailTier(s); if (!t) return "";
  const n = ["", "Grailed", "Grailed to Lv 100 or more", "Grailed to Lv 120"][t];
  return `<img class="gr-ic" data-gr="${t}" src="${GRAIL_PIC[t]}" alt="${n}" title="${n}" draggable="false">`;
}
const grailTotal = (list) => list.reduce((a, s) => a + grailsOf(s), 0);

/* ---------- quick set on a servant's page ---------- */
function quickHTML(s) {
  const r = num(s.rarity), cap = CAPS[r], lv = num(s.level), sk = Array.isArray(s.skills) ? s.skills : [];
  const ten = [0, 1, 2].every((i) => sk[i] === 10);
  const b = (act, v, label, sub, title, off) => `<button type="button" class="ql-b" data-action="${act}" data-v="${v}" title="${esc(title)}"${off ? " disabled" : ""}><b>${label}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</button>`;
  return `<div class="ql" role="group" aria-label="Quick set">
    <span class="ql-k">Quick set</span>
    ${cap ? b("ql-lv", cap, "Max level", "Lv " + cap + ", no grails", "Level " + cap + ": the most it goes without grails", lv === cap) : ""}
    ${b("ql-lv", 100, "Lv 100", cap ? plural(grailsTo(r, 100), "grail") : "", "Level 100", lv === 100)}
    ${b("ql-lv", 120, "Lv 120", cap ? plural(grailsTo(r, 120), "grail") : "", "Level 120", lv === 120)}
    ${b("ql-sk", 10, "Skills 10/10/10", "", "All three skills to Lv 10", ten)}
  </div>`;
}
function quickSet(kind, v) {
  const s = S.servants.find((x) => x.id === shownId()); if (!s || S.readOnly) return;
  const keep = {level: s.level, skills: s.skills === undefined ? undefined : JSON.parse(JSON.stringify(s.skills)), hp: s.hp, atk: s.atk};
  let msg = "";
  if (kind === "lv") {
    s.level = v;
    const stats = syncStats(s);
    const g = grailsTo(num(s.rarity), v);
    msg = s.name + " is now Lv " + v + (g ? " (" + plural(g, "grail") + ")" : "") + (stats ? ", with HP and ATK to match." : ".");
  } else {
    s.skills = [10, 10, 10];
    msg = s.name + "'s skills are all Lv 10.";
  }
  renderSummary(); renderList(); renderDossier(); renderRanking();
  scheduleWrite("servants", s);
  toastAction(msg, "Undo", () => {
    Object.keys(keep).forEach((k) => { if (keep[k] === undefined) delete s[k]; else s[k] = keep[k]; });
    renderSummary(); renderList(); renderDossier(); renderRanking(); scheduleWrite("servants", s);
    toast("Put back as it was.");
  });
}

/* ---------- trait check: attribute, alignment and traits against the NA data ---------- */
// Another name for the same trait, so it isn't counted as different
const TRAIT_SYN = {"spaceflight-able servant": "Can Fly in Space", "artoria": "Arthur"};
const synT = (t) => TRAIT_SYN[String(t).toLowerCase()] || t;
// only traits the NA data knows about can be called wrong; others you added (Pseudo-Servant, …) are left alone
// both sides are read the way the page shows them (aliases and other names for the same trait), so a fix always sticks
const nT = (t) => synT(normTrait(t));
let NA_TRAITS = null;
const naTraits = () => NA_TRAITS || (NA_TRAITS = new Set([].concat(...ATLAS_S.map((x) => (x.t || []).map(nT)))));
const sameSet = (x, y) => x.length === y.length && x.every((v) => y.includes(v));
function traitDiff(s) {
  if (!s) return null;
  const a = atlasOf(s); if (!a) return null;
  const ti = traitInfo(s);
  // nothing set at all is a job for Fill in, not a difference
  if (!ti.attr && !ti.order.length && !ti.moral.length && !ti.traits.length) return null;
  const fm = missingOf(s); if (fm && fm.m.tr) return null;
  const mine = ti.traits.map(nT), na = (a.t || []).map(nT), d = {};
  if (a.a && ti.attr !== a.a) d.attr = [ti.attr, a.a];
  if ((a.o || []).length && !sameSet(ti.order, a.o)) d.order = [ti.order, a.o];
  if ((a.m || []).length && !sameSet(ti.moral, a.m)) d.moral = [ti.moral, a.m];
  const add = na.filter((t) => !mine.includes(t)), drop = mine.filter((t) => naTraits().has(t) && !na.includes(t));
  if (add.length) d.add = add;
  if (drop.length) d.drop = drop;
  if (!Object.keys(d).length) return null;
  return {s: s, a: a, d: d, sig: s.id + "|" + JSON.stringify(d)};
}
const trKeep = () => { try { return new Set(JSON.parse(lsGet(TRK_KEY) || "[]")); } catch (e) { return new Set(); } };
const trCands = () => { const k = trKeep(); return S.servants.map(traitDiff).filter((x) => x && !k.has(x.sig)); };
const alTxt = (o, m) => (o.concat(m).join(" ") || "none");
function diffLines(x) {
  const d = x.d, out = [];
  if (d.attr) out.push(["Attribute", (ATTR_LABEL[d.attr[0]] || d.attr[0] || "none") + " → " + (ATTR_LABEL[d.attr[1]] || d.attr[1])]);
  if (d.order || d.moral) { const ti = traitInfo(x.s); out.push(["Alignment", alTxt(ti.order, ti.moral) + " → " + alTxt(x.a.o.length ? x.a.o : ti.order, x.a.m.length ? x.a.m : ti.moral)]); }
  if (d.add) out.push(["Adds", d.add.join(", ")]);
  if (d.drop) out.push(["Removes", d.drop.join(", ")]);
  return out;
}
function fixTraits(x) {
  const s = x.s, a = x.a, d = x.d, ti = traitInfo(s);
  const keep = {}; ["attr", "lawOrder", "moral", "traits", "traitsSet", "buffs", "gender"].forEach((k) => { keep[k] = s[k] === undefined ? undefined : JSON.parse(JSON.stringify(s[k])); });
  const drop = new Set(d.drop || []);
  s.attr = a.a || ti.attr || null;
  s.lawOrder = (a.o || []).length ? a.o.slice() : ti.order;
  s.moral = (a.m || []).length ? a.m.slice() : ti.moral;
  s.traits = uniq(ti.traits.filter((t) => !drop.has(nT(t))).concat(d.add || []));
  if (s.gender && drop.has(s.gender)) { if (a.g && a.g !== "Unknown") s.gender = a.g; else delete s.gender; }
  if (!Array.isArray(s.buffs) && ti.buffs.length) s.buffs = ti.buffs;
  s.traitsSet = true;
  return keep;
}
async function fixMany(list) {
  if (S.readOnly || !list.length) return;
  const undo = [];
  for (const x of list) { undo.push([x.s, fixTraits(x)]); await writeDoc("servants", x.s); }
  renderAll(); if (!pcDlg.hidden) pcClose();
  toastAction(list.length === 1 ? list[0].s.name + " now matches " + RGN + "'s data." : plural(list.length, "servant") + " now match " + RGN + "'s data.", "Undo", async () => {
    for (const u of undo) { restore(u[0], u[1]); await writeDoc("servants", u[0]); }
    renderAll(); toast("Put back as they were.");
  });
}
const trNote = document.createElement("div");
trNote.id = "trait-note"; trNote.className = "notice fill-note tr-note"; trNote.hidden = true;
(() => { const n = document.getElementById("fill-note") || document.getElementById("notice"); if (n && n.parentNode) n.parentNode.insertBefore(trNote, n.nextSibling); })();
function renderTraitNote() {
  if (S.dbState !== "ok" || !S.loaded.servants || S.readOnly) { trNote.hidden = true; return; }
  const list = trCands(), sig = list.map((x) => x.sig).sort().join("~");
  if (!list.length || sig === lsGet(TRN_KEY)) { trNote.hidden = true; return; }
  trNote.hidden = false;
  trNote.innerHTML = `<p><b>${plural(list.length, "servant")} ${list.length === 1 ? "has" : "have"} an attribute, alignment or traits that differ from ${RGN}'s data</b>: ${esc(list.slice(0, 5).map((x) => x.s.name).join(", "))}${list.length > 5 ? "…" : ""}.</p>
    <button type="button" class="btn primary sm" data-action="tr-fixall">Fix ${list.length === 1 ? "it" : "them"}</button><button type="button" class="btn sm" data-action="tr-open">See what changes</button><button type="button" class="btn ghost sm" data-action="tr-later">Not now</button>`;
}
let trSel = null;
function traitPanelHTML() {
  const list = trCands();
  if (!trSel) trSel = new Set(list.map((x) => x.s.id));
  const n = list.filter((x) => trSel.has(x.s.id)).length;
  const row = (x) => `<li class="fill-row"><label><input type="checkbox" data-trsel="${esc(x.s.id)}"${trSel.has(x.s.id) ? " checked" : ""}>
      <span class="fill-face"><img src="${esc(aimg(x.a.f))}" alt="" loading="lazy"></span>
      <span class="fill-main"><b>${esc(x.s.name)}${x.s.wish ? ` <small>Guest</small>` : ""}</b><small>as ${esc(x.a.n)} · No. ${x.a.no} · ${esc(x.a.c)}</small>
        <span class="tr-diff">${diffLines(x).map((l) => `<span><i>${esc(l[0])}</i> ${esc(l[1])}</span>`).join("")}</span></span></label>
      <button type="button" class="btn ghost sm" data-action="tr-keep" data-k="${esc(x.sig)}" title="Keep yours and stop asking about this servant">Keep mine</button></li>`;
  return `<div class="pcd-panel fill-panel v15-panel" tabindex="-1">
    <button type="button" class="pcd-x" data-action="pc-close" aria-label="Close">×</button>
    <h2 id="pcd-title" class="pcd-name">Check traits against ${RGN}'s data</h2>
    <p class="fill-intro">Attribute and alignment take ${RGN}'s value. Traits ${RGN}'s data has are added, and traits it knows but doesn't give this servant are removed. Traits it doesn't know about (like Pseudo-Servant) stay. You can undo it right after.</p>
    ${list.length ? `<ul class="fill-list">${list.map(row).join("")}</ul>` : `<p class="tr-none">Every matched servant agrees with ${RGN}'s data.</p>`}
    <div class="fill-act"><button type="button" class="btn primary" data-action="tr-go"${n ? "" : " disabled"}>Fix ${plural(n, "servant")}</button><button type="button" class="btn ghost" data-action="pc-close">Cancel</button></div>
  </div>`;
}

/* ---------- What's new ---------- */
// MAJOR.MINOR.PATCH: still alpha (0.x) until the full website and app, which will be 1.0.0.
// A release with new features moves MINOR, a release with only fixes moves PATCH.
const CHANGES = [
  {v: "0.99.17-beta", d: "2 Jan 2027", t: "The wall of faces", i: [
    "<b>Fill your roster in minutes</b>: <b>Add many</b> on the <b>Servants</b> page shows a wall of everyone's faces. Tap the ones you have, or a whole class or rarity at once, and add them together.",
    "<b>Then set levels in bulk</b>: tap a group and give all of them a level, NP, skills, append skills, Bond or Fou in one go.",
    "<b>What you already filled in stays safe</b>: <b>Only raise</b> is on, so nobody goes down, and <b>Undo</b> takes back the last step.",
  ]},
];
// Everything older, which only the What's new window shows: on the site it's fetched when that opens. A new version goes in
// the list above, and the one that was there moves to the top of this one.
// @part news
CHANGES.push(
  {v: "0.99.16-beta", d: "2 Jan 2027", t: "A faster start", i: [
    "<b>Fate/Grand Index opens faster</b>: it downloads about half of what it did. <b>Battle</b>, <b>Quests</b>, <b>Packs</b>, the <b>Workshop</b>, the Saint Graph maker and the big animations load the first time you open them.",
    "<b>Updates are smaller too</b>: only what changed is downloaded again. Offline, every page still opens.",
  ]},
  {v: "0.99.15-beta", d: "2 Jan 2027", t: "Team cards", i: [
    "<b>Save a team</b> that <b>Find teams</b> gave you on a quest. It stays on that quest's page, and the <b>Quests</b> page lists all the teams you've saved.",
    "<b>Copy link</b> sends a team to somebody else. They see every turn of it, and whether it works with their own servants or who they're missing.",
    "<b>Copy command</b> gives you the team as a Skill Command for Fate/Grand Automata. If a skill picks an enemy, check in the game that it's the right one.",
    "Saved teams are on your account and in your backup.",
  ]},
  {v: "0.99.14-beta", d: "2 Jan 2027", t: "Where to farm", i: [
    "<b>The Planner says where to farm</b> what you're short on: which quests, how many runs, how much AP, and what they bring. It's under the materials, for one servant and for all your plans, and on the <b>Materials</b> page.",
    "<b>Least AP</b> looks at everything you need at once, because one run often brings several things. <b>Fewer runs</b> picks bigger quests, and <b>One by one</b> shows the best quest for each material.",
    "An event quest never gets more runs than your AP allows before it closes. <b>Storm Pod</b> quests are there when you tick them.",
    "If you've set your place on the <b>Story</b> page, it only sends you to chapters you've reached.",
  ]},
  {v: "0.99.13-beta", d: "2 Jan 2027", t: "The menu in groups", i: [
    "<b>The menu has groups now</b>: <b>Chaldea</b> is what you have, <b>Archive</b> is what you look up, and <b>Play</b> is what you try out. Home is still on top.",
    "<b>Press a group's name to fold it</b>. It stays that way in this browser, and a folded group still shows the page you're on.",
    "<b>Librorum</b>, your account and Settings stay in sight at the bottom, however long the menu gets.",
    "With the menu across the top, <b>More</b> has the same groups.",
  ]},
  {v: "0.99.12-beta", d: "2 Jan 2027", t: "Berserkers hit for 1.5×", i: [
    "Fixed: the class chart had <b>Berserkers</b> attacking for 2×, where the game gives them 1.5×. The NP damage calculator, Battle, Versus and Up against on Home showed them too strong. They still take 2× from the other classes. The rest of the chart was compared with the game's and is right."
  ]},
  {v: "0.99.11-beta", d: "2 Jan 2027", t: "The turn finder", i: [
    "<b>Teams that clear it in 3 turns</b>, on every quest's page. Press <b>Find teams</b>, and it tries thousands of them from your own servants, Craft Essences and Mystic Codes, with a friend's support.",
    "<b>Every turn is written out</b>: which skill, on whom, who uses their Noble Phantasm, and how much damage is to spare on the worst roll.",
    "<b>You choose what it may use</b>: someone who has to be in it, one Mystic Code, which supports you can borrow, or no friend at all.",
    "It counts Noble Phantasms only, so your cards are a bonus. Class Score and what the enemies do aren't in it.",
  ]},
  {v: "0.99.10-beta", d: "2 Jan 2027", t: "Quest pages", i: [
    "<b>Quests</b>, a new page after Story: every quest you can farm right now, on NA and on JP. Find one by its name, its place or an enemy in it.",
    "<b>Pick a material under Drops</b> and the quests that drop it are in order, the least AP for one first.",
    "<b>A quest has its own page</b>: every wave with each enemy's HP and class, what a run drops on average, what you're still short on, and <b>Try it in Battle</b>.",
    "<b>Who fits, from your list</b>: how far one Noble Phantasm gets by itself, without skills or buffs. ×1.6 means it still needs 1.6 times its damage from those.",
    "<b>Every other battle</b> is at the bottom of the list: story, Interludes and old events. Quests on an event's page open theirs too.",
  ]},
  {v: "0.99.9-beta", d: "2 Jan 2027", t: "Your Craft Essences, everywhere", i: [
    "<b>Yours come first</b> wherever you choose a Craft Essence: parties, the Support Setup, the Grand Graph, a servant's favourites. The ones that suit that servant are on top, and <b>Only mine</b> hides the rest.",
    "<b>Your own copy counts</b>: HP, ATK and the effect follow its limit breaks and level. One you don't have still counts at its max level. If a servant lost some ATK, their Craft Essence's level probably isn't filled in yet.",
    "<b>The damage calculator can try any Craft Essence</b> without changing the equipped one, and lists the four of yours that hit hardest with that Noble Phantasm.",
    "Past Chaldea's suggestions start with the ones you have, and a party says when it uses more copies than you own.",
  ]},
  {v: "0.99.8-beta", d: "2 Jan 2027", t: "Real numbers in Battle", i: [
    "<b>Battle uses every servant's own numbers</b>: how often each card and the Noble Phantasm hits, how much NP each hit gives, and the NP for being hit. It used to have one number per card or class. Your party shows them, and the list of what happened says what each card did, like “4 hits, 2 overkill, NP +7.2%”.",
    "<b>Overkill</b> counts: hits on an enemy with no HP left give more NP and stars.",
    "Custom servants fight with the hits and NP gain from their page in the Workshop, or the usual ones for their class and rarity.",
    "Also as in the game now: <b>Mighty Chains</b>, 20% more critical chance when a Quick card goes first, 20 stars for a Quick chain, the first card's bonus on the Extra attack, and an NP gauge that stops at 100% for NP1, 200% from NP2 and 300% at NP5. A seed you kept plays a different fight because of this.",
    "Fixed: a fight could stop with an error when nobody was able to use a card."
  ]},
  {v: "0.99.7-beta", d: "2 Jan 2027", t: "Francesca and Flora", i: [
    "JP Chaldea: <b>François Prélati turns into Francesca</b> and <b>Flora into her underworld self</b>, in Past Chaldea and on your own page, the way Aozaki Aoko turns into Super Aoko. The switch is over the picture, the skills and the Noble Phantasm, and says which skill does it.",
    "<b>Francesca</b> has her own skills, Noble Phantasm and battle sprites at every stage, and a costume of her own.",
    "<b>Flora (Underworld)</b> has another Noble Phantasm, sprite and picture. You can give her a picture of your own.",
  ]},
  {v: "0.99.6-beta", d: "2 Jan 2027", t: "Plans for the upcoming banners", i: [
    "The <b>Saint Quartz planner</b> can save for any <b>upcoming banner</b>. Pick who you want: each servant has their own day and their own share of the rate-up, and your Guests come first. <b>Plan quartz for this</b> on an upcoming banner opens it.",
    "<b>A Guest's page says when their next banners are</b>. Once the planner knows what Saint Quartz you have, it also shows your chance by then.",
    "<b>Add to calendar</b> on Home has the upcoming banners too. They start unticked, and one button ticks those with your Guests. The days are estimates until NA announces them; a newer file has the real ones.",
  ]},
  {v: "0.99.5-beta", d: "2 Jan 2027", t: "Your Craft Essences", i: [
    "<b>Craft Essences</b> is a new page, for NA and JP each. Press <b>+</b> under the ones you have, once for every copy, and see how far along your collection is.",
    "<b>Limit breaks and levels</b>: press a picture to set them for each copy, and see the HP and ATK it gives at that level. It can use up a spare copy for a limit break, like the game does.",
    "Filling it in goes fast: search or filter, then press <b>I have all of these</b>. Servants at Bond 10 can add their Bond Craft Essence in one press.",
    "It syncs to your account and goes into backups. Past Chaldea marks the ones you have. Parties and the damage calculator don't use it yet.",
    "Something new that syncs, like this, now reaches a device that had an older version of the page open, without that device writing over it.",
  ]},
  {v: "0.99.4-beta", d: "2 Jan 2027", t: "Librorum remembers, on every device", i: [
    "<b>Your reading progress in Fate/Grand Librorum is on your account</b> now. Stop on your computer and go on at the same line on your phone. What you've read so far comes along by itself the first time you open Librorum on each device.",
    "<b>The race</b>, on Librorum's home page: how far you and your friends are in the story, in chapters and percent. It never says what happens there.",
    "Friends don't see you in the race if your roster is set to <b>Only me</b>, or if you switch it off in Librorum's Settings. The <b>Privacy Policy</b> says what's kept.",
  ]},
  {v: "0.99.3-beta", d: "2 Jan 2027", t: "Fuyuki as a novel", i: [
    "Fate/Grand Librorum: <b>read Fuyuki as a novel</b>, for when you don't want a visual novel. Its button is on Fuyuki's page under Story. The characters say what they say in the game; the prose around them is new, and you're the one telling it.",
    "It keeps your place, the letters can be made bigger or smaller, and a chapter you finish in the book counts as read in the story reader too.",
  ]},
  {v: "0.99.2-beta", d: "2 Jan 2027", t: "Angel's Bazaar", i: [
    "JP Chaldea: a new page, <b>Bazaar</b>, with the <b>six material trades of the day</b> and every day the official site has announced.",
    "It knows your <b>Materials</b>: a trade lights up when you're short on what you get and have what you give to spare. Your own needs come first, so it never offers up something you need.",
    "Press <b>I traded</b> and both materials change in your Materials. The Materials page also tells you when one of today's trades helps.",
  ]},
  {v: "0.99.1-beta", d: "2 Jan 2027", t: "Upcoming banners", i: [
    "<b>Upcoming banners</b>, on the Summoning page: every summoning campaign JP has had that NA hasn't, with the date NA should get it. Open one to see who's on rate-up on which days. Search for a servant to see all their chances, or show only the campaigns with new servants or with your Guests.",
    "The dates are estimates until NA announces them. They follow what NA did around the same time of year before, since it runs ahead of the two-year gap in summer and level with it in winter. Half of them should be within about 4 days, nearly all within two weeks. An announced date replaces the estimate when live updates are on."
  ]},
  {v: "0.99.0-beta", d: "2 Jan 2027", t: "Battle sprites", i: [
    "<b>Every servant's battle sprite is on their page</b>, moving as it does in the game: on your own page before the skills, and in Past Chaldea.",
    "It follows the <b>stage or costume</b> you're looking at. The buttons under it show the others, costumes included.",
    "<b>Turn around</b> makes them face the other way, and <b>Pause</b> stops them. They're all at the same scale, so you can see who's tall.",
  ]},
  {v: "0.98.2-beta", d: "2 Jan 2027", t: "Azrael's Mausoleum", i: [
    "JP Chaldea: a new page, <b>Mausoleum</b>, for the monthly <b>Hell Trials</b>. Every trial since August 2026 is there in English: the enemies with each HP bar, the special rules, what the first clear gives and all 15 missions.",
    "<b>Tick the missions</b> you've cleared and it counts your <b>Blue Flames</b>, and how far you are from the Holy Grails at 90 and 180 missions.",
    "Some missions ask for a trait, a class or a certain skill. Those show <b>which of your servants fit</b>.",
    "The <b>Blue Flame shop</b>: mark what you bought, and it says if you can still get the rest before it restocks.",
  ]},
  {v: "0.98.1-beta", d: "2 Jan 2027", t: "Fate/Grand Librorum opens", i: [
    "<b>Fate/Grand Librorum</b>, the sister site, is open to everyone with an account here: who every servant is and why they're that class, their skills explained, and the story to read from the start, with its pictures, music and voices.",
    "You get there from the <b>menu</b>, beside the NA and JP switch, and from the bottom of every page. Librorum has a button back.",
    "<b>Servant pages lead there too</b>: under Servant info on your own page, and beside Atlas Academy and the wiki in Past Chaldea. Names and chapters that would spoil the story stay sealed there until you've read that far.",
  ]},
  {v: "0.98.0-beta", d: "2 Jan 2027", t: "Jekyll and Hyde", i: [
    "<b>Henry Jekyll & Hyde turns into Hyde</b>, in Past Chaldea and on your own page, the way Aozaki Aoko turns into Super Aoko. Press <b>Hyde</b> over the picture, the skills or the Noble Phantasm.",
    "Hyde is a <b>Berserker</b>: his class, HP, ATK, passive, stats, alignment and traits change, and so does the background of your own page. On JP his first skill's upgrade is different too.",
    "As in the game, Hyde can't use Dangerous Game again. You can give him a picture of your own.",
    "<b>Past Chaldea's servant pages</b> have the Servant info and Stats of your own servants' pages: voice actor, illustrator, growth curve, hits, the six parameters and the rest. Press a trait to see everyone who has it.",
    "They also have the <b>Ascension and Skill Reinforcement Materials</b>, <b>Bond Level</b> and <b>Availability</b>, so you can see what someone costs before you summon them, and if you have enough.",
  ]},
  {v: "0.97.0-beta", d: "1 Jan 2027", t: "Super Aoko", i: [
    "<b>Aozaki Aoko turns into Super Aoko</b>, in Past Chaldea and on your own page. Press <b>Super Aoko</b> over the picture, the skills or the Noble Phantasm to see her skills, Noble Phantasm, HP, ATK, cards, passives, stats, traits and looks.",
    "On your own page she has your Aoko's levels and Fou, and the <b>damage calculator</b> works with Earthlight Starbow. You can give her a picture of your own.",
    "<b>Skill Reinforcement Materials</b> on a servant's page can count for <b>all 3 skills</b> together: each level shows what your three skills still need.",
    "Hover over <b>ATK</b> or <b>HP</b> under Servant info, the Grail rows too, to see it with <b>Fou</b>: +1,000 and +2,000, and +3,000 on JP. On a phone, tap it.",
    "<b>Bond 10 and up</b>: the rainbow and the lights behind a servant's page are gone. The crystals stay.",
    "The damage calculator no longer counts Extra Attack boosts for a Noble Phantasm. Phantasmoon's numbers were too high because of it.",
  ]},
  {v: "0.96.0-beta", d: "1 Jan 2027", t: "Do you have enough?", i: [
    "<b>Servant pages check your materials</b>: every ascension, skill and append step shows what you have out of what it takes, like 4/10, with a green tick once that's enough. QP too.",
    "It counts from your <b>Materials</b> page, so fill in what you have there. Each step is checked by itself; the <b>Planner</b> under it adds everything up.",
  ]},
  {v: "0.95.0-beta", d: "30 Dec 2026", t: "Profile pictures of your own", i: [
    "<b>Your own picture</b>: upload, drop or paste one in <b>Your own</b>, then drag and zoom it into the circle. Your friends see it, and so does anyone you gave your roster's link.",
    "<b>Workshop servants</b> too: every picture on the servants you made is there to pick from.",
  ]},
  {v: "0.94.0-beta", d: "30 Dec 2026", t: "Profile pictures", i: [
    "<b>Pick a profile picture</b> in your account: any servant, at any stage or in any costume. The servants on your list come first.",
    "It takes the place of your name's first letter in the menu, on your friends' <b>Friends</b> page and on the <b>Packs</b> board.",
  ]},
  {v: "0.93.0-beta", d: "30 Dec 2026", t: "Filter by stars", i: [
    "<b>Star buttons on the Servants page</b>: ★5 to ★0 above your list. Press more than one to see them together, like ★4 and ★5. They work along with the search, class, trait and card filters, and count for your Guests too.",
  ]},
  {v: "0.92.0-beta", d: "30 Dec 2026", t: "Mash shows you around", i: [
    "<b>A new tutorial with Mash.</b> On an empty list you pick a first servant, set their level and skills, do one summon and choose where your list is kept, on the real pages.",
    "<b>Mash's tips:</b> after that, Mash explains each page the first time you open it. <b>Ask Mash</b> in the corner says it again.",
    "Already know the site? Nothing changes for you. <b>Guide</b> or <b>Settings → Mash's tips</b> turns the tips on.",
  ]},
  {v: "0.91.1-beta", d: "30 Dec 2026", t: "Where your list is kept", i: [
    "<b>The guide</b> still said there's no account and nothing is uploaded. It now says what really happens: without an account everything you add stays in your browser, and signed in it syncs to your account too.",
    "<b>Start fresh</b>, signed in, no longer says your other devices keep their lists: the ones that sync with your account are emptied too.",
    "The line at the bottom of the page, <b>Recent progress</b>, class affinity and the matches with NA's servants no longer say they're only in this browser when they sync.",
  ]},
  {v: "0.91.0-beta", d: "30 Dec 2026", t: "Bond Craft Essences of your own", i: [
    "<b>A Bond step in the Workshop</b>: give a servant of your own a Bond Craft Essence with its picture, what it does and its story, choose how far their bond goes, what each level takes and what it gives, in Saint Quartz, coins or your own words.",
    "<b>The rest of their page too</b>: Japanese name, voice actor, illustrator, cost, the six parameters, star and NP charge numbers and the hits of every card. What you leave empty is the usual number for their class and rarity, so servants you made before have it all already.",
  ]},
  {v: "0.90.0-beta", d: "30 Dec 2026", t: "The new servant page", i: [
    "<b>The servant page</b> runs from top to bottom like a wiki page, in every look: Servant info and Stats, Skills, Passive Skills, Append Skills, Noble Phantasm, Ascension Materials, Skill Reinforcement Materials, Bond Level and Availability.",
    "<b>New on it</b>: the hits of Quick, Arts, Buster and Extra, ATK and HP at Lv 100 and 120, voice actor, illustrator, growth curve, the six parameters, every material, what each bond level takes and gives with the Bond 10 Craft Essence, and the summons they were on.",
    "<b>Paper</b> has the name and stars across the top, the facts on the left and the picture on the right, as big as before.",
  ]},
  {v: "0.89.1-beta", d: "30 Dec 2026", t: "Terms of use", i: [
    "<b>Terms of Use and a Privacy Policy</b> for Fate/Grand Index and Fate/Grand Librorum: whose work Fate/Grand Order is, what's allowed here, and what an account keeps about you. The link is at the bottom of every page.",
  ]},
  {v: "0.89.0-beta", d: "30 Dec 2026", t: "The game's three grails", i: [
    "<b>A small Holy Grail beside the stars</b> of every servant you've grailed, like in the game: a plain one past their own max level, one with a <b>star</b> from Lv 100, and one with a <b>ring around the star</b> at Lv 120.",
    "It follows their level by itself, in your list, on servant pages, on Home, in Versus, in formations and in party pictures.",
  ]},
  {v: "0.88.3-beta", d: "29 Dec 2026", t: "A little gold on Paper", i: [
    "<b>The Paper look</b> has a bit of gold after all, in its thin lines and a few letters. Buttons and pages stay black and white.",
  ]},
  {v: "0.88.2-beta", d: "29 Dec 2026", t: "Paper, quieter", i: [
    "<b>A new logo</b>, by Noyr: dark blue letters on a silver diamond in light, and all gold in dark.",
    "<b>Fonts</b> has the standard ones now: Arial, Calibri, Cambria, Georgia, Times New Roman, Verdana and more, for headings, text and numbers. If your phone doesn't have one, its closest match shows.",
    "<b>The Paper look</b> has no bright colours of its own any more: white paper with black letters, or black with white ones, and thin grey lines. Skills, Noble Phantasms, cards and grails keep the colours they have everywhere else.",
  ]},
  {v: "0.88.1-beta", d: "28 Dec 2026", t: "Sections counted like the game", i: [
    "<b>Story</b>: a chapter's title counts its sections the way the game numbers them, and names the rest. Nahui Mictlān has 24 sections, 3 fragments and an opening. Scenes for another way a battle can end aren't listed as a section any more.",
  ]},
  {v: "0.88.0-beta", d: "28 Dec 2026", t: "A third look: Paper", i: [
    "<b>Settings → Look → Paper</b>: blue-grey paper, square corners, serif letters and nothing moving behind the page, like an encyclopedia. It works on every page, in light and in dark, which is fully black.",
    "New and Classic are still there, and nothing changes until you pick Paper. Fonts you chose yourself stay.",
    "Past Chaldea: the FGO wiki button opens the right page for servants who share a name, like the Gilles de Rais who is a Saber.",
    "Summoning on a phone: a ★5 in the last column no longer makes the page slide sideways."
  ]},
  {v: "0.87.5-beta", d: "28 Dec 2026", t: "Quicker + and − buttons", i: [
    "<b>+ Level, + Bond, + NP and the other buttons</b> on a servant's page do less work per press, which helps most with a lot of servants.",
    "Story: Archetype Inception has its real title bar now."
  ]},
  {v: "0.87.4-beta", d: "27 Dec 2026", t: "Units on Noble Phantasm values, and icon fixes", i: [
    "<b>Values you write yourself for a Noble Phantasm</b> show their unit: 10% and not 10. The Workshop goes by the value's name, and you can pick another unit beside the numbers. For a servant you made earlier, open them in the Workshop and save.",
    "An Overcharge effect that happens before damage says so in the text.",
    "A line that ends in something like \"[Stackable: Max 3]\" has its icon again.",
    "\"Grants field City, Burning or Forest Battlefield\" has no Burn icon in front, a status you call [Soul Power] has no attack icon, and \"critical performance of Arts Cards\" counts as critical damage. The Workshop's \"Read as\" says \"a battlefield\" there too, not a status on the enemy.",
    "\"The effect is removed if … Order Change is used\" has no Order Change icon in front any more, as it only says when an effect ends."
  ]},
  {v: "0.87.3-beta", d: "27 Dec 2026", t: "Two icons put right", i: [
    "\"Increases own critical damage when attacking with Quick Cards\" has no attack icon in front any more, and its critical damage icon is only in the table when the value is there.",
    "Values like \"Brave Chain C. Stars+\" have the icon of what they give: stars, here."
  ]},
  {v: "0.87.2-beta", d: "27 Dec 2026", t: "The card shows on more lines", i: [
    "A line like \"Increases party's critical damage of Buster cards\" shows the Buster card in the text when its value is in the table too, like on the F/GO wiki. The same goes for star absorption and the game's own \"Buster Card Critical Strength\"."
  ]},
  {v: "0.87.1-beta", d: "27 Dec 2026", t: "The Workshop reads your skills better", i: [
    "\"Increases party's NP gauge.\" with its value named \"NP+\" is an NP charge, and no longer NP Strength up as well. A value's name is only read when the sentence itself doesn't say what the effect is.",
    "Words that only say when an effect works aren't taken for an effect any more: \"when attacking with Arts Cards\", \"when taking attack\", \"for 3 attacks\", \"Buff-On-Attack\".",
    "Critical damage of one card type, like \"critical damage of Buster cards\", only counts for those cards in the damage table and the Battle simulator.",
    "Lowered Buster, Arts, Quick, critical damage or NP gauge isn't read as raised, and effects on the Command Cards, Target Focus, Anti-Enforcement Defense and debuff resistance are named.",
    "\"Read as\" shows the number you typed for effects that don't change damage too, like \"NP charge 20% → 30%\", and says so when a number counts per stack or per turn."
  ]},
  {v: "0.87.0-beta", d: "27 Dec 2026", t: "Drag your skill effects, and every icon in the game", i: [
    "<b>Drag effects into place</b>: in the Servant Workshop, grab an effect of a skill or Noble Phantasm by its dots and drop it where you want it, with a mouse or a finger. The arrow keys work too.",
    "<b>Every skill, buff and status icon in the game</b> is in the icon picker now: 451 of them, enemies' and events' included, and the ones only JP has so far.",
    "A line that raises Arts, Buster and Quick at once shows an icon for each card, and a line that talks about Buster, Arts or Quick cards shows those cards, when its table doesn't.",
    "The Workshop stays where you'd scrolled to when you move, add or remove an effect."
  ]},
  {v: "0.86.2-beta", d: "27 Dec 2026", t: "Icons for Command Card effects", i: [
    "What a skill does to the Command Cards themselves has an icon by itself now, however it's worded: cards that won't appear, new cards being dealt, locked cards, and cards or a Noble Phantasm changing type.",
    "Lower Quick resistance and higher Buster resistance have the game's own icons in the text. They showed the ones for DEF down and damage cut."
  ]},
  {v: "0.86.1-beta", d: "26 Dec 2026", t: "Your own statuses show their own icon", i: [
    "A status of your own, like <b>[Lethargy]</b> or <b>Daybreak</b>, shows the picture you gave it wherever that skill names it, and no longer the icon of something it sounds like. A picture in your icon list goes with the status it's named after by itself.",
    "An icon you picked for a line stays when you later put a dash or brackets around that line.",
    "A line that counts or needs a Curse, Burn, Poison, Charm, Stun, Sleep or Guts shows its icon there: \"based on the number of Curse stacks\", \"all allies with [Guts]\".",
    "\"Remove Evade or Invincible\" shows both icons, and Anti-Enforcement DEF has its own there too. \"When taking attack\" has the icon for being attacked."
  ]},
  {v: "0.86.0-beta", d: "26 Dec 2026", t: "Every servant's icons, checked", i: [
    "Every skill, Noble Phantasm and passive in NA and JP was held against the game's own icons, and over 200 effects were fixed. Critical Resistance, a trait like [Evil], Pigify, Confusion and cancelled class disadvantages have the right icon now.",
    "Being immune to Charm, or resisting it, no longer shows Charm itself.",
    "What sets an effect off has the game's icon too, in front of the effect: when you attack, when you're damaged, when Guts triggers, when you're defeated, every turn, or some turns later.",
    "JP servants whose skills give Target Focus say so in their text. It was left out before."
  ]},
  {v: "0.85.1-beta", d: "26 Dec 2026", t: "Missing icons in skill text", i: [
    "An effect kept losing its icon when a value's name only mentioned it: a Curse, next to a value called <b>1 Curse Guts Removal Chance+</b>. It has its icon in the text again, and a value that counts something (<b>1 Attack DEF+</b>, <b>1 Waterside NP Strength+</b>) shows the icon of what it raises.",
    "An effect with a fixed amount of its own, like \"by 10%\", keeps its icon in the text too. Short value names like <b>Absorption+</b> and <b>NP Regen+</b> have an icon now.",
    "Noble Phantasms show the values that are the same at every NP level again, like \"Charge drain 1\", as one wide cell. They were left out before. Anything that never changes is one cell in every table: skills, Noble Phantasms, the Workshop and Past Chaldea."
  ]},
  {v: "0.85.0-beta", d: "26 Dec 2026", t: "Skills and Noble Phantasms laid out like the F/GO wiki", i: [
    "Every skill is one table now, on your servants' pages, in <b>Past Chaldea</b> and in the <b>Servant Workshop</b>: its icon and name on top, what it does as plain text, then each value from level 1 to 10 and the cooldown. The levels are always open, and yours is marked.",
    "Effect icons sit at the values in the table instead of in front of every line, and they're the game's own for every NA skill. An effect without a value, like Evade or a buff that works on attack, keeps its icon in the text, and so do battlefields, cards and statuses a sentence mentions.",
    "Your servants' skills get their skill icon by themselves too. To change an effect's icon, press <b>Change icons</b> above the skills. Icons you picked before are kept.",
    "<b>Noble Phantasms</b> and <b>passive skills</b> match: an NP's icons sit at its NP level and Overcharge values, and every passive has its own icon on the left. Both have their own <b>Change icons</b>."
  ]},
  {v: "0.84.0-beta", d: "26 Dec 2026", t: "Upgraded Noble Phantasms in the Workshop", i: [
    "<b>Servant Workshop</b>: a Noble Phantasm can have upgrades too. On the <b>Noble Phantasm</b> step, press <b>+ Upgrade this Noble Phantasm</b>: it starts as a copy with the upgraded damage, and its name, rank, card, target, damage and effects can all differ.",
    "Their page gets the switch beside the Noble Phantasm's name. The NP damage calculator and <b>Battle</b> use the version it's on. It works with Noble Phantasms that change by ascension, and <b>Remix in the Workshop</b> brings an NA servant's Noble Phantasm upgrades along."
  ]},
  {v: "0.83.0-beta", d: "26 Dec 2026", t: "Upgraded skills in the Workshop", i: [
    "<b>Servant Workshop</b>: a skill can have upgrades, like the ones from Rank Up quests. On the <b>Skills</b> step, press <b>+ Upgrade this skill</b>: it starts as a copy, so you only change what gets stronger. Its name, rank, cooldown, icon and effects can all differ, and a skill can be upgraded up to five times.",
    "Their page gets the same switch beside the skill's name that NA's servants have. The NP damage calculator and <b>Battle</b> use the version it's on.",
    "It works with skills that change by ascension, share codes carry the upgrades, and <b>Remix in the Workshop</b> brings an NA servant's upgrades along."
  ]},
  {v: "0.82.0-beta", d: "25 Dec 2026", t: "Icons for passives", i: [
    "<b>Servant Workshop</b>: a passive's icon can be changed too. On the <b>Passives</b> step, press the icon and pick one, or <b>Add a picture</b> of your own. <b>Automatic</b> goes back to the usual one.",
    "The page of a servant you made shows the icons of their passives, and pressing one there changes it as well."
  ]},
  {v: "0.81.0-beta", d: "24 Dec 2026", t: "Another Noble Phantasm by ascension", i: [
    "<b>Servant Workshop</b>: a servant can have a different Noble Phantasm at some ascensions, with its own name, card, target, damage and effects. On the <b>Noble Phantasm</b> step, press <b>+ Another Noble Phantasm at some ascensions</b> and pick the stages. One can be a support NP while the other deals damage.",
    "If the skills change at the same stages, the two are edited together: picking one brings up the other, and the card preview and damage numbers use that pair.",
    "Their page, the NP damage calculator and <b>Battle</b> use the Noble Phantasm of the stage you're looking at. A form's name, stages, NP name and card can be changed on their page too."
  ]},
  {v: "0.80.2-beta", d: "24 Dec 2026", t: "Two more skill lines read right", i: [
    "<b>Servant Workshop</b>: removing a buff by its own name (<b>Removes their Protagonist Correction buffs</b>) gets the buff removal icon, and removing a [status] is no longer read as debuffs.",
    "<b>Special attack when field is [Waterside Battlefield]</b> is read as depending on the field, instead of as only working against some enemies."
  ]},
  {v: "0.80.1-beta", d: "23 Dec 2026", t: "No more lost effects in the Workshop", i: [
    "<b>Servant Workshop</b>: a skill or Noble Phantasm with more than 10 effects lost the ones after the tenth when you saved it, and a ninth passive went the same way. They now keep up to 40 effects and 24 passives, and the page tells you if you ever get there. Effects already lost have to be typed in again.",
    "<b>Remove 1 Guts from all enemies</b> is read as taking a buff off, with that icon, instead of as Guts; the same goes for Evade, Invincible and the rest, in the battle simulator too. Lines that only introduce the next ones (<b>Selects one of the options below:</b>) no longer get a warning."
  ]},
  {v: "0.80.0-beta", d: "23 Dec 2026", t: "Icons of your own", i: [
    "<b>Your own icons</b>: the icon picker takes your pictures now. Press a skill's icon in the Servant Workshop, or the icon beside an effect line, then <b>Add a picture</b>. It's picked right away and stays in your list for the next skill.",
    "An icon named after something (<b>Sunflower Battlefield</b>) is suggested first on every line that mentions it. <b>Edit</b> renames or removes them. They're in your backups, on your other devices, and go along when you share a servant."
  ]},
  {v: "0.79.0-beta", d: "23 Dec 2026", t: "Skills that change with ascension", i: [
    "<b>Servant Workshop</b>: a servant can have other skills at some ascensions, like U-Olga Marie. On the Skills step, press <b>Other skills at some ascensions</b>: a second set starts as a copy of the first, at Stages 3 and 4. Change what differs, pick the stages or costumes it's for, and add more sets if you like.",
    "Their page shows the skills of the stage you pick, and the damage calculator and Battle use those too. Share codes carry every set. Skill sets you'd already made on a custom servant's page open in the Workshop as well."
  ]},
  {v: "0.78.0-beta", d: "23 Dec 2026", t: "Skill icons in the Workshop", i: [
    "<b>Servant Workshop</b>: every skill has an icon, picked from its effects as you type them, the way the game does it (a skill gets the icon of its first effect, and two or three cards at once have one of their own). Press the icon to choose another; <b>Automatic</b> goes back. Servants you've already made have them on their page too.",
    "Effects you write yourself are no longer taken for another one. <b>Sacrifice all allies whose NP type is a Quick card</b> isn't Quick up, <b>NP Damage Up Boost</b> isn't NP Strength up, Curse on yourself isn't a special attack, and a condition (<b>when HP is below 50%</b>, <b>per Curse stack</b>) is no longer read as the effect or its number. The damage numbers under a skill follow.",
    "The small icons on effect lines get the same fix, and starting from an NA servant no longer turns an effect into its opposite (Max HP down into Max HP up)."
  ]},
  {v: "0.77.2-beta", d: "19 Dec 2026", t: "No more flicker on busy servant pages", i: [
    "A servant's page with several effects at once (Bond 10, your favourite's halo, a Lv 100 frame) could make the browser run out of graphics memory, and their page blinked to plain black for a moment now and then. The Bond rainbow, the halo's light, the grail frames, EX skill borders, the class emblem's gleam and the Bond background's light now take far less of it. They look the same; the Bond background's bands of light drift without tilting."
  ]},
  {v: "0.77.1-beta", d: "19 Dec 2026", t: "Bond 10 pages stay rainbow", i: [
    "A servant's page at Bond 10 or 15 no longer flickers between its plain black (or white) and the Bond rainbow: the rainbow now always sits over the page's background and under everything on it."
  ]},
  {v: "0.77.0-beta", d: "17 Dec 2026", t: "Future Grands", i: [
    "NA Chaldea: the Servants page has <b>Servants | Future Grands</b> at the top. Pick a servant for each class (and four for the Extra classes), the way JP's Grand Graph has them, and see what each one still needs for JP's bar: Lv 100 and all three skills at 10. It counts the Grails, Gold Embers, QP and skill materials left, against what you have on the Materials page, and adds them all up.",
    "<b>Add Lv 100 and 10/10/10 to their plan</b> puts it in their Planner, so the Materials page counts it too. Their page says they're your Future Grand and what's left, and every other servant's page has <b>Make Future Grand</b> for their class's slot. Nothing Grand happens to them on NA: no crown, frame or bonus until the Grand Graph gets there. Your picks sync with your account."
  ]},
  {v: "0.76.0-beta", d: "17 Dec 2026", t: "Base stats, Mystic Code levels and Collect all", i: [
    "A servant's page shows their base stats above the Deck: Star Absorption, Star Generation, NP Charge ATK, NP Charge DEF and Death Rate, from NA's data. A <b>Past Chaldea</b> button beside Compare opens the same servant there.",
    "Versus: in the servant picker, Your servants, Guests, each friend's servants and NA servants each have a coloured header.",
    "Battle: the enemies' boxes stay inside their card, and with a Mystic Code equipped the enemies get the whole width. <b>An NA quest</b> loads your next story battle by itself (where you are on the Story page), and the Story page's next fight has <b>Try it in Battle</b>.",
    "Packs, Rewards: <b>Collect all</b> at the top as soon as one reward is ready, with how many it takes.",
    "Summoning: the Featured ★5, ★4 and ★3 boxes have the page's colours, with gold, silver and bronze. With live updates on, NA's current banner is loaded by itself; Back to your own banner keeps your own rate-ups.",
    "Mystic Codes: keep track of each one's level with <b>+1 Level</b>, and tick <b>At my levels</b> to see, sort and use every Mystic Code at its own level instead of the one picked at the top. The levels sync with your account."
  ]},
  {v: "0.75.0-beta", d: "9 Dec 2026", t: "Grand reveals and the Mana Storm", i: [
    "Packs: new fake-outs and reveals. A pack with something big inside freezes, cracks and breaks, and the top tier's packs light up and grow a halo before they open.",
    "The tier below the top now gets a 5 second reveal: the card is sealed in crystal that cracks and shatters. The top tier gets 10 seconds: golden gates lock the card away, unseal, open on a sky, and wings unfold from it.",
    "Super and Ultra cards get the biggest one, 10 seconds: beams of light into a turning crystal, then your whole screen shatters. The tiers in between get a chime of their own, and every sound is new (turn sound on with the speaker button).",
    "Summoning: a new ceremony, the Mana Storm. Every lightning strike builds your card and burns a mana circle into the ground. A ★4 waits dark until three bolts power it on; a ★5 storms gold, then the sky goes black and a rainbow bolt brings it to life. It has sounds of its own (Sound on the ceremony or on the Summoning page), and each card you pull chimes as it turns over."
  ]},
  {v: "0.74.0-beta", d: "9 Dec 2026", t: "Super and Ultra cards", i: [
    "Packs: any card you pull can come out as a rare Super or Ultra card, with a moving foil and its own reveal. It's worth many times the usual card in score, Fragments, the market and the shops, and it can't be crafted.",
    "Owner: set each one's chance and multiplier under Pack types. Both start off."
  ]},
  {v: "0.73.1-beta", d: "9 Dec 2026", t: "Packs settings stay safe", i: [
    "Owner: changes you started in one tab can no longer put back older Packs settings after they were saved from another tab or device. You're told right away, and Undo changes brings in the new settings."
  ]},
  {v: "0.73.0-beta", d: "7 Dec 2026", t: "Craft Essences' own chances", i: [
    "Craft Essences can now have their own chance in each tier, apart from servants', in every pack they come from."
  ]},
  {v: "0.72.0-beta", d: "7 Dec 2026", t: "More players in the Packs", i: [
    "The board, the shops and the friends' feed now show other players besides your friends: their scores and showcases, the cards they put up, and their big pulls.",
    "You can trade with them too: when you make an offer, they're under Other players. They answer within a while, and some of them now and then send you an offer for a card they're after."
  ]},
  {v: "0.71.0-beta", d: "6 Dec 2026", t: "New tiers for the Packs", i: [
    "Every servant in the Packs has a new tier, from Common to Godly: their rarity in FGO first, then how iconic they are. Together with the new chances, each servant's own chance now follows their tier, so a higher tier is always the harder pull."
  ]},
  {v: "0.70.0-beta", d: "6 Dec 2026", t: "A fresh start for the Packs", i: [
    "The Packs' chances have changed, so every album starts over: each player gets back every pack they've opened, on top of the packs they have, to open again at the new rates. Cards, Spirit Origin Fragments, showcases and the pity count start again; rewards and missions you've already taken stay taken, since the packs they gave come back with the rest."
  ]},
  {v: "0.69.0-beta", d: "6 Dec 2026", t: "Packs", i: [
    "<b>Packs</b> (on the hosted site, with an account): open packs of servants and Craft Essences and fill an album. A pack comes every 4 hours and they stack up to 8 while you're away, plus 2 more each day and the odd gift. New Masters start with 5.",
    "Opening one is a little ceremony: drag across the top of the pack to tear it open (or just tap it), then turn the cards over one at a time (or all at once). Drag a face-down card's corner back to peek at its colour first. A pack with an Epic inside may crack before it opens, and one with a Legendary may catch fire. An Epic or Legendary card dims the room with light pouring from behind it, and a Legendary rises to the front. With reduced motion on, they just appear.",
    "Every card has a tier, Common to Legendary, with its chances shown on the pack. The last card of a servant pack is Rare or better, and after 29 packs without a Legendary the 30th has one.",
    "<b>Banners:</b> some packs feature a few cards, with their own chances on the pack and a countdown to when the banner opens or ends. Now and then a pack might turn out to be something much rarer.",
    "<b>Market:</b> the market sells a few cards at a time (new stock every few hours) and buys your spares, at prices that move with what players buy and sell and how many have the card. <b>Shops</b> are everyone's: put a card up for Fragments or for a card you want, and buy from anyone's.",
    "<b>Rewards:</b> three daily missions (open 3 packs, turn up an Epic or better, add a new card) for a pack each. Finish every servant of a class in a tier (all the Legendary Sabers, say), or reach so many different cards, and take the packs it brings. Taking today's packs 7 days in a row brings 3 more.",
    "<b>Sound</b>, if you want it: soft sounds for tearing, turning and the big pulls. It's off until you turn it on.",
    "A dot on the Packs tab says something's waiting: today's packs, a full timer, a reward, a mission or a gift. It goes once you look.",
    "<b>Album:</b> every servant and Craft Essence, yours in colour with how many you have. A servant's copies raise its NP, up to NP5, and the ones past that break into <b>Spirit Origin Fragments</b> (a Craft Essence's after its first), which craft the card you're missing. Craft Essences are worth a quarter of a servant.",
    "<b>Every card has a page of its own:</b> the card big enough to drag round and turn over, beside its servant or Craft Essence number, class, tier, score, its chance in each pack (per card and per pack), how many you have and its NP, and what it breaks into or costs to craft.",
    "<b>Score:</b> each card counts its tier's points, and every NP above 1 adds a quarter (NP5 counts double). Your score is at the top of Packs, and the friends board ranks by it.",
    "<b>Friends:</b> trade cards with friends, put up to three favourites in your showcase (it's on your friends' Friends page too), and see who's ahead. Your Legendary pulls show up in their feed if you share activity.",
    "Pick how cards look: F/GI's Saint Graph frames or trading cards. The server draws every card, so the chances are the same for everyone. Noyr sets the tiers, the chances, the pack types and the timer, so these numbers may change."
  ]},
  {v: "0.68.0-beta", d: "4 Dec 2026", t: "JP's story", i: [
    "<b>The Story page in the JP Chaldea has JP's chapters.</b> After NA's come the ones only JP has: <b>Ordeal Call IV: Trinity Metatronios</b> at the end of Ordeal Call, the <b>Final Chapter</b> at the end of Part 2, and a new part, <b>After Time</b>, with its beginning and <b>Past Chaldea</b>. They're marked JP.",
    "Each has its sections, battles and enemies from JP's data, in English where Atlas Academy has it, and the same help for your next fight: the classes that hit it hardest and your best servants for it. The Japanese title is under the heading, with a link to Atlas Academy's page for the chapter.",
    "Set where you are in them like any chapter: every chapter before it counts as cleared, \"Cleared it\" moves you on, and its colours go on the other pages.",
    "New chapters show up by themselves: the data job lists JP's story every three days.",
    "In the JP Chaldea, the Battle simulator and the Bond calculator take JP's chapters and JP's events too, from JP's data."
  ]},
  {v: "0.67.0-beta", d: "4 Dec 2026", t: "Class Score under the stars", i: [
    "<b>Class Score is a sky.</b> Each board is a small piece of night sky on the page; open one and it fills the screen. The signs are stars and the lines are constellations: gold once open, coloured for their card, faint until then. Drag or swipe to move around, and use the wheel, a pinch or + and − to zoom (up to 400%). The arrow keys go from star to star, <b>Next you can open</b> takes you round the stars you can open now, and Esc, Back or × closes it. Everything the board had is in the panel beside it: the star you picked, what the board adds, its materials.",
    "The Grand Score's boards (JP) open as skies the same way.",
    "<b>The Grand Graph is on the Servants page</b> (JP): <b>Servants | Grand Graph</b> at the top. A Grand Servant's crown on their page takes you there.",
    "<b>Grand cards</b> keep the game's own star in the frame, with Noyr's class icons in it. His HD emblems are now only on the Grand Graph."
  ]},
  {v: "0.66.2-beta", d: "4 Dec 2026", t: "Bughunt", i: [
    "The servant page's picture no longer goes empty when you switch stages on a slow connection: the old picture stays until the new one is ready, then they cross. The crossfade also lost its blur, which was heavy on the graphics card.",
    "Story: a chapter's shooting stars no longer sit still as lines for the first few seconds.",
    "The Workshop's \u201cDraft saved\u201d no longer dims and then jumps back.",
    "With reduced motion on, the theme switch's sun rays and stars hold still too.",
    "The note about empty parts counts your servants and your Guests separately.",
    "Story and Past Chaldea no longer show their title twice in the New look."
  ]},
  {v: "0.66.1-beta", d: "3 Dec 2026", t: "Tighter limits from the security check", i: [
    "<b>JP names from the wiki:</b> anyone can edit the fandom wiki, so a name from it is used only if it looks like a servant's name (letters, spaces and a little punctuation, up to 60, nothing like a link or a web address). Otherwise the Japanese name stays. The page finds the wiki's Name column by its heading, and a servant the wiki has no name for yet is asked about once a day, not on every visit.",
    "<b>Accounts:</b> reading from the server has a pace now, like sending already had: syncing, opening a friend's roster and the friends' feed share a generous hourly budget per account (or per address, for a shared link opened without an account). A pull that finds nothing new doesn't count.",
    "<b>Friends' feed:</b> the same news about the same servant is told once a day (adding, removing and adding a servant again doesn't flood it), each account keeps its newest 200, and they count toward the server's space.",
    "Account changes (name, who sees your roster, supports) have an hourly limit too, and a new name counts as three tries.",
    "The data job checks JP's data like NA's before it's handed in: nothing lost, and no address but Atlas Academy's. If JP's fails, the page keeps the JP data it had.",
    "<b>Fix:</b> a servant summoned from the Servant Workshop right after a last change could leave its draft behind, so the Workshop offered to carry on with a servant you already had."
  ]},
  {v: "0.66.0-beta", d: "2 Dec 2026", t: "Teams the game's way: the Support Setup and Parties", i: [
    "<b>Support Setup</b> (NA and JP): a second half of the Parties page, Parties | Support Setup, laid out like the game's. Normal and Event, ten sets of each with a name, and a support for every class column: All, Saber to Berserker, and Extra. Press a column to choose its servant and its strip for a Craft Essence.",
    "<b>Parties</b> are rebuilt in the Grand Graph's layout: each party is a stage with its starting members (the support in the empty slot) and sub members, each with their Saint Graph, class, stars, skills, NP, Craft Essence, level and deck. Editing a party is the same stage: press a column to choose who goes there, or its strip for a Craft Essence.",
    "HP, ATK and a party's totals count the Craft Essences at their max level now, as the game's formation does.",
    "<b>The Grand Graph is bigger:</b> wider columns with their Saint Graph, bigger Craft Essence strips and smaller HP and ATK. When the columns don't all fit, they scroll sideways inside it, with arrows at the ends.",
    "Names, classes, levels, HP and ATK on these columns use M PLUS 1p, the free font closest to the one FGO uses.",
    "<b>JP servants Atlas Academy hasn't translated yet</b> show the fandom wiki's English name in place of the Japanese one, in Past Chaldea and everywhere else, until Atlas has one."
  ]},
  {v: "0.65.0-beta", d: "1 Dec 2026", t: "The Grand Graph, as the game shows it", i: [
    "<b>Grand Graph</b> opens on the game's own layout now: a blue sky and a column for each slot, with its Grand emblem over it. A crowned column shows their formation picture, their class, skills and NP, their three Craft Essences, their level and deck, and their HP and ATK as a Grand Servant.",
    "An empty slot shows its Grand card, faint, with the slot's name. Pick any column to crown someone or change who it is.",
    "<b>Craft Essences:</b> a Grand Servant takes three, as in the game: any Craft Essence, their own Bond Craft Essence (for a 50% NP charge at the start or for its effect), and one from the Mana Prism shop. Their HP and ATK count them. In Grand battles, the calculators give the 50% NP charge only to a Grand Servant whose Bond slot is set to it.",
    "<b>Beasts can be crowned:</b> Draco, Space Ereshkigal and U-Olga Marie can take an Extra slot, which the game allows once Olga Marie's fourth quest in Ordeal Call is cleared.",
    "The Extra slots carry the game's Extra emblem (the cross), and U-Olga Marie's card carries the Grand Beast emblem, as in the game.",
    "<b>U-Olga Marie</b> no longer has Space Ereshkigal's rainbow waves with the 3D background off: her page draws her own armillary sphere there too, with her own class name animation.",
    "<b>Fix:</b> the Saint Quartz planner dropped servants expected on NA this month (Louhi, Abigail Williams (Santa) and Phantasmoon, for December) on the 1st. They stay targets until the month ends now."
  ]},
  {v: "0.64.0-beta", d: "30 Nov 2026", t: "Grand Servants look Grand", i: [
    "A Grand Servant's page is blue and gold now, the way the game dresses them: the page turns blue, with one gold light, and their page gets gold edges, a gold name and headings, and a blue glow around their picture.",
    "Their class's background stays theirs, in blue with gold light. Crowning, stepping down and Undo change the page at once.",
    "With the card frame on, a Grand Servant's card wears the game's Grand frame in light blue, with the Grand emblem of their class in its star. A grailed card past Lv 100 gets the brighter Grand frame, as in the game.",
    "The Grand emblems on the cards are Noyr's own HD ones, and a Grand Servant's card turns over (the button in its corner) to show the card of their Grand class.",
    "Grand Graph shows each slot's Grand card along the top, dimmed until someone's crowned, with the class's Grand emblem by its name.",
    "<b>U-Olga Marie</b> has a background of her own, like Draco and Space Ereshkigal: Animusphere's heavens, an armillary sphere turning around a pale star with a planet on each orbit.",
    "Grand Graph has a switch for the blue and gold, if you'd rather keep their picture's colours."
  ]},
  {v: "0.63.0-beta", d: "30 Nov 2026", t: "The Grand Graph, and JP's events and sync", i: [
    "<b>Grand Graph:</b> in the JP Chaldea, Class Score has a second view with the game's eleven Grand slots, one for each of the seven classes and four for the Extra classes. A servant at Lv 100 with skills 10/10/10 can be crowned, and the slot says what the others still need. You can undo a crowning right after.",
    "A Grand Servant gets +1,000 ATK and +1,000 HP wherever the page counts their stats, and a crown on their page and in your list.",
    "Each slot has its <b>Grand Score</b> board, drawn the way Class Score's are. The Stellar Crown Crystals the boards cost are on Materials. With <b>Grand battles</b> on, the NP calculator and Battle add the board of the servant's slot and start their NP gauge at 50%.",
    "<b>JP's events on Home:</b> with live updates on, the JP Chaldea shows JP's events, summoning campaigns, other campaigns and newest servants, from Atlas Academy's JP data in English. Event pages, the calendar, the banner simulator and the Saint Quartz planner use them too. A JP event's card shows the game's own banner where there is one.",
    "<b>Sync:</b> signed in, the JP Chaldea now syncs to your account too, kept apart from your NA Chaldea. The first time, an account with no JP Chaldea gets this browser's, and when both have one you choose which to keep.",
    "<b>JP's limits:</b> in the JP Chaldea, Bond goes up to 16 and the Raised ranking counts Fou up to 3,000. NA keeps 15 and 2,000.",
    "<b>UnBeast:</b> U-Olga Marie is an UnBeast, a class of its own with its own affinities, in the JP Chaldea.",
    "Grand Score boards don't say \"0 of 0 locks\" any more, and the JP Chaldea's messages name JP's data where they used to say NA's."
  ]},
  {v: "0.62.1-beta", d: "29 Nov 2026", t: "The favourite's name gleams on the letters", i: [
    "The gleam that sweeps across your favourite's name now lies exactly on its letters. On a name that takes two or three lines (Mysterious Heroine X Alter, say), the light was wrapping its lines differently from the name and landed beside the letters.",
    "The light also reaches the tops and tails of tall letters now (k, h, y, g), where it used to stop short."
  ]},
  {v: "0.62.0-beta", d: "29 Nov 2026", t: "Two regions: your NA and JP Chaldea", i: [
    "<b>NA | JP:</b> a switch under the logo (beside it with the menu across the top, and in Settings → Region) opens your <b>JP Chaldea</b>. Switching back opens your NA Chaldea, exactly as you left it: each region keeps its own servants, Guests, parties, plans, materials, Class Score and favourite, and switching never changes the other one.",
    "The JP Chaldea starts empty and has JP's data: all of JP's servants, Craft Essences, Command Codes and Mystic Codes, in Past Chaldea, on servant pages, in the calculators, the Battle simulator, Class Score and Materials.",
    "It's in English where Atlas Academy has it. Wherever NA has the same skill, Noble Phantasm or Craft Essence, NA's own words are used; JP's own are described from what they do, so the calculators count them too. A few of the newest names are still in Japanese until Atlas Academy translates them.",
    "How the page looks (light or dark, fonts, the menu, frame rate) is the same in both.",
    "Not in the JP Chaldea yet: syncing it to your account (it's kept in this browser for now), and JP's events and summon banners. Those come next. Backups from it are named <i>…-jp-backup-…</i>."
  ]},
  {v: "0.61.0-beta", d: "29 Nov 2026", t: "The menu across the top, and a living favourite", i: [
    "<b>Menu across the top:</b> on a computer, Settings → Menu now lets you pick the sidebar or a bar across the top of the page. The bar has the logo, your pages, your account and Settings; the pages that don't fit go into a <b>More</b> menu at its end, and a gold line slides under the page you're on.",
    "Phones keep their sliding menu, and the Classic look keeps its own header.",
    "<b>Your favourite servant's page comes alive:</b> petals drift down across it, swaying and turning, and sparkles twinkle here and there, all in the colours of their picture.",
    "A soft light now glows and slowly turns behind their picture, and a gleam sweeps across their name every few seconds.",
    "The ring, the glow and the bursts where you click are still there. It's all light on the graphics card, follows the frame-rate switch, and stays still with reduced motion."
  ]},
  {v: "0.60.1-beta", d: "28 Nov 2026", t: "Stars inside the card", i: [
    "The star row on card frames sat too high, so the tips of the top stars were cut off by the card's top edge. It's a little lower now, with the stars inside the card.",
    "The grailed, Lv 100 and Lv 120 rows moved down the same amount, so their stars stay level with the plain row and the grail's rays show."
  ]},
  {v: "0.60.0-beta", d: "28 Nov 2026", t: "Your favourite servant", i: [
    "Press the <b>heart</b> on a servant's page to make them your favourite. One servant at a time; pressing it on someone else moves it, and pressing it again unsets it.",
    "Your favourite's page wears a <b>halo in the colours of their own picture</b>: a ring around the page with a light travelling round it, a slow breathing glow, and motes and sparkles rising along its sides.",
    "<b>Click anywhere on their page</b> and a burst of light and sparkles comes from where you clicked, while the ring lights up.",
    "Their row in the roster gets a small heart. Your favourite syncs with your account, and your servants themselves aren't changed.",
    "It's easy on the graphics card: only light layers move, it follows the frame-rate switch, and it stops whenever their page isn't showing. With reduced motion, the ring and glow stay still."
  ]},
  {v: "0.59.1-beta", d: "28 Nov 2026", t: "Fairer tiers", i: [
    "The tier cut-offs from 0.59.0 were too harsh: EX needed about three quarters of a fully maxed servant (Lv 120, NP5, every append, Fou and Bond maxed), so a well-raised servant like an NP2 Lv 100 ★5 dropped to S.",
    "<b>Raised</b> is now EX from 65, S from 50, A from 35 and B from 20. A servant at their own max level with skills 10/10/10, NP1, Fou 1000 and Bond 10 is S; Lv 100 and NP2 on top makes EX.",
    "<b>Power</b> is now EX from 75, S from 63, A from 52 and B from 40. An NP2 Lv 100 ★5 with skills 10/10/10 is EX again.",
    "The scores themselves haven't changed, only where the tiers start. Servants you placed by hand stay where you put them."
  ]},
  {v: "0.59.0-beta", d: "27 Nov 2026", t: "Two rankings: Raised and Power", i: [
    "The Ranking has two scores now, with a switch at the top. <b>Raised</b> is how far you've raised each servant, measured against that servant's own ceiling, so rarity and class don't count: a fully raised Arash scores 100, the same as a fully raised Altria. <b>Power</b> is how strong they are.",
    "<b>Raised</b> counts skills (33), level and grails (20), NP level (15), Fou (12), append skills (10) and Bond (10). Reaching a servant's own max level is worth the same whatever their rarity.",
    "<b>Power</b> counts ATK and HP with Fou (45), skills (25), the NP's strength at its level (20) and append skills (10). Stats are measured against the best of the same class, so Casters and Assassins aren't pushed down by the class ATK bonus, and maxed ★5s no longer all tie at 100.",
    "Before, rarity still counted through raw stats (about 14 points between a ★1 and a ★5 raised the same way), and the note above the ranking still listed it.",
    "NP level now follows the game's damage steps, where NP2 is the big one. <b>Append skills</b> count in both, and the next-upgrade hints can suggest one.",
    "Each ranking has its own tier cut-offs and its own arrows. The home page's hand and the Story page's picks use Power; Versus shows both."
  ]},
  {v: "0.58.0-beta", d: "27 Nov 2026", t: "The game's stars and class emblems on card frames", i: [
    "<b>Card frames</b> on servant pages and in Past Chaldea now wear the game's own star row and class emblem, taken from the game's files through Atlas Academy. Your frames stay as they are; the stars and the emblem sit on top.",
    "The star row changes the way it does in the game: a <b>Holy Grail</b> under the stars once a servant is grailed past their cap, a brighter row at <b>Lv 100</b>, and the wide one with rays at <b>Lv 120</b>. ★0 servants get their dark crest instead of stars.",
    "The <b>class emblem</b> comes in the frame's metal, bronze, silver or gold, and moves up with grails the way the frame does.",
    "Offline, or while Atlas Academy can't be reached, a card goes back to the frame with its stars drawn in and the old badge, so it never shows up without stars."
  ]},
  {v: "0.57.0-beta", d: "27 Nov 2026", t: "Materials", i: [
    "<b>Materials</b>, a new page: how many of each material you have. Every ascension, skill and append material NA's servants use, QP, Holy Grails, Crystallized Lore, and Class Score's Sand of Starlight and Torches, sorted as the game does: Gems, Magic Gems and Secret Gems a class to a column, Pieces and Monuments, then bronze, silver and gold. A servant's own ascension items (Santa's, an event servant's) show once one of your servants needs them.",
    "Beside each, what's needed and how much you're short. Count it for <b>your plans</b> (the Planner on servant pages, append skills and Grails included), or for <b>every servant</b> ascended with skills to 10 (or 9), and tick <b>the rest of Class Score</b> to add every board's unopened squares. <b>Short</b> shows only what you're short of, and Find looks a material up by name.",
    "<b>It's the same list</b> the Planner and the Event page's shop calculator use, so anything you'd filled in there is already here, and the Planner's <b>Done</b> still takes what it used out of it. It syncs with your account and goes into backups.",
    "<b>Class Score</b> shows what you have beside what a sign costs, in red when you're short. Tick <b>Take what I open out of my materials</b> and opening squares takes their cost out of your numbers (Undo puts it back).",
    "A change made on another device while this page is open shows at once, and typing here afterwards no longer writes the older copy over it."
  ]},
  {v: "0.56.1-beta", d: "27 Nov 2026", t: "The server keeps room for everyone", i: [
    "<b>A ceiling for the whole site.</b> Every account shares one database, and each already had its own share of it. A few new accounts filling theirs at once could still have filled the database, and then nobody could sync, sign in or add friends. Now, once the database is 80% full, new accounts, new pictures and rosters that grow wait, and say so. Signing in, deleting and anything that makes a roster smaller always work, and once space is freed things carry on.",
    "<b>Pictures kept in the database</b> (sites without Cloudflare's R2): 25 MB an account, and up to 100 pictures an hour. Past that, the rest stay on your device and go up later.",
    "The site's owner sees how full the database is in the account window.",
    "The Planner saves a press (a preset, a target, Done, Clear) at once, so closing the page straight after one keeps it."
  ]},
  {v: "0.56.0-beta", d: "25 Nov 2026", t: "Class Score lights up, and zooms", i: [
    "<b>Opening a sign lights the way to it.</b> A beam runs along each new line from what was open to the sign you opened, turning from the colour it starts at to the sign's own (Buster red, Arts blue, Quick green, Command Spells purple, the rest gold), with a spark at its head. The sign pops when it arrives, with rings and sparks in its colour.",
    "<b>Open the way here</b> lights the squares one after another, and a start sign gets its light from the board's emblem. <b>Open every square</b> runs across the whole board in under three seconds. What a board adds lights up for what just went up, and the board's bar in the list fills along with it. A full board's emblem stays lit.",
    "<b>Zoom</b>: + and − in the map's corner, a pinch on a phone or tablet, or Ctrl (⌘ on a Mac) with the mouse wheel or a trackpad pinch. Zoomed in, drag the map with the mouse or swipe it. The signs are drawn bigger, so they stay sharp.",
    "Only movement and fading are animated, so it's light on the graphics card, and the frame-rate switch slows it like everything else. With reduced motion on in your system, signs open without it."
  ]},
  {v: "0.55.0-beta", d: "25 Nov 2026", t: "Class Score", i: [
    "<b>Class Score</b>, a new page: the game's nine class boards (Saber to Berserker, Extra I and Extra II), drawn the way the game lays them out. The first step on the way to 1.0.",
    "Open the signs you've opened in the game. A sign opens once a square next to it is open, starting from the two start signs, as in the game; locks open with Torches. Pick a sign further on and <b>Open the way here</b> opens every square on the way. Closing a sign closes what was only reached through it, and Undo puts it back.",
    "Each board says what it adds (card strength, NP strength, critical damage, the Extra attack, star drops and Command Spell Excitation), what you've spent on it, and what the rest still costs: QP, Sand of Starlight, Torches and each class's materials.",
    "<b>It counts</b> for every servant of the board's classes: card strength and NP strength in the NP calculator, and those plus critical damage, the Extra attack and star drops in the Battle simulator. <b>Count Class Score</b> on the page turns that off.",
    "It's kept apart from your roster and syncs with your account. NA's data now brings the boards along; Van Gogh's third skill is NA's new one too."
  ]},
  {v: "0.54.1-beta", d: "25 Nov 2026", t: "Security fixes: Coming to NA, sync and friend requests", i: [
    "<b>Coming to NA is only the owner's now, for real.</b> Until now the JP servants' skills, Noble Phantasm and numbers were inside the page for every visitor, only hidden, so anyone could read them in the page's source. The page has just their cards now (name, class, stars, picture, when), and the server sends the rest to the site's owner alone. For everyone else a servant opens once NA's own data has them (it's updated every three days).",
    "<b>The site's owner is set by friend code</b> (or account id). An email in OWNER no longer counts: the site never checks that an email belongs to whoever types it.",
    "<b>Sync has limits</b>: each account's roster gets 20 MB on the server (pictures have their own space, as before), and up to 6,000 changes an hour. A full roster of every NA servant is far below both. When the server holds changes back, the page says why, keeps them on this device, and still gets the changes from your other devices.",
    "<b>Friend requests</b>: up to 30 an hour. Requests waiting for you no longer count towards your 150 friends, so nobody can fill your list to stop you adding friends."
  ]},
  {v: "0.54.0-beta", d: "18 Nov 2026", t: "Command Codes, a bond calculator, a Saint Quartz planner and calendar files", i: [
    "<b>Command Codes</b>: a page of all of NA's Command Codes, with what each one does in the game's words and in numbers, filters by what it's for and by rarity, and which of your servants have it. On a servant's page, under Deck, each of their five cards has a slot: click one to engrave a code (Undo takes it back). Under the slots, what each code adds to its card, like a critical hit's damage before and after. In the Battle simulator the cards fight with their codes: critical damage, special attack, Damage Plus, NP Gain, stars, Sure Hit, Ignore Invincible, and the stars, NP or HP a card gives each time it attacks. Codes never touch the Noble Phantasm, so the NP calculator leaves them out, as the game does. Your servants on the roster aren't changed: the codes are kept on their own.",
    "<b>Bond calculator</b>, at the end of Progress on a servant's page: how many runs, and how much AP, to the next Bond level, Bond 10 or Bond 15, from NA's bond table for that servant. Pick a chapter or event and one of its free quests (its bond and AP come from Atlas Academy), or type a quest's number or the bond yourself. It counts the front line (+20%), a support in the front line (+4% for everyone), Bond CEs, an event's bonus, flat bonuses like the Heroic Portraits, and Stargazer's Teapot.",
    "<b>Saint Quartz planner</b>, on the Summoning page: how much Saint Quartz and how many summons you'll have by an NA summoning campaign, a servant coming to NA, or a day you pick, and your chance of the featured servant (or of 2 to 5 copies), with the 330-summon guarantee. Say what you get a week and anything extra you know is coming.",
    "<b>Add to calendar</b>: on Home, over the events, a list of NA's events and summoning campaigns to tick, a reminder before each one ends, and a calendar file (.ics) to open in Apple Calendar, Outlook, Google Calendar and the like. An event's page has the button too. Google Calendar drops reminders from a file, so there's a choice to add each one's last day as an event of its own.",
    "<b>The Ranking no longer counts rarity</b> (Jordan's call: some ★4s are better than ★5s, and rarity is down to luck). The score is out of 100 for raising servants: stats 32, skills 33, NP level 13, Bond 10, level 12.",
    "<b>Saint Quartz</b> shows the game's own picture wherever Saint Quartz is counted.",
    "<b>Story</b>: every Lostbelt and Ordeal Call chapter links to its walkthrough on GamePress (node by node, with the enemies and bosses; Lostbelt 4's is its Main Quests page).",
    "Fixed: in the Battle simulator, the main story's chapters in \"An NA quest\" had no names and couldn't be picked.",
    "<b>Every class has its own 3D background</b>, behind a servant's page: swords of light for Saber, a falling volley for Archer, a charge for Lancer, a flock for Rider, a turning magic circle for Caster, low mist for Assassin, a heartbeat for Berserker, light from above for Ruler, dark fire for Avenger, SE.RA.PH's grid for Moon Cancer, a sea of data for Alter Ego, the outer dark for Foreigner, a web for Pretender and a barrier of hexagons for Shielder. The Beasts get a storm; Draco a crimson vortex with gold petals falling, and Space Ereshkigal stars streaming past the ring of her underworld. Each takes the colours of the servant's picture. <b>Settings → Class backgrounds</b> switches them off.",
    "<b>Tutankhamun and Van Gogh (Miner)</b> are out on NA, and their pages now use NA's own text in place of JP's. NA's data is up to 17 Nov too: seven new Craft Essences, and Strengthening Quests for sixteen servants (Leonardo da Vinci's The Trail of Innovation, Baobhan Sith's NP to C, Izumo-no-Okuni's Combat Dance B+, Britomart's Penetrate Bladud B+ and more).",
    "Fixed: since 0.53.0's black and cream, a servant's picture no longer coloured the page (a red servant left it black, or cream). It does again: their tones on black, or cream with their tone.",
    "Fixed: on some phones the Coming to NA page scrolled sideways by a few pixels (the \"Expected December 2026\" label was a little too wide with the phone's own font). It wraps onto a second line when it has to."
  ]},
  {v: "0.53.0-beta", d: "11 Nov 2026", t: "3D backgrounds, black and cream, Mystic Codes", i: [
    "<b>A 3D background</b>, drawn by vanta.js. Behind the usual pages it's a wire globe in the page's colours; <b>Settings → 3D effect</b> has five more (Net, Haze, Waves, Clouds, Cells).",
    "<b>With the Story look, each scene picks its own</b>: a 3D sea under the waterline where the scene has water, clouds over open country by day, a net of stars under a night sky, drifting haze elsewhere. The drawn landmarks stay in front.",
    "It's kept light: drawn small and stretched, at the background's frame rate (half the chosen one with Power saving), and not at all while the page rests, the tab is hidden or the summoning plays. <b>Settings → 3D quality</b> has Full for a sharper picture, and <b>3D background</b> has Off, which is the lightest.",
    "With \"reduce motion\", or in a browser without WebGL, the drawn background of 0.52 is used.",
    "<b>Black and cream</b> are the page's colours now. Dark mode is true black, which an AMOLED screen shows by switching pixels off, and light mode is cream white. Gold stays the accent. The navy is gone. A servant whose picture you gave them still colours the page: their tones on black, or cream with their tone.",
    "<b>Mystic Codes</b>, a new page: all of NA's Master outfits and their three skills at the level you pick. Sort them by NP charge, NP Gain, NP Strength, ATK, a card type or critical damage. (Jordan asked which gives the most NP: for charge it's the Mage's Association Uniform and Summer Streetwear, 20% each; for NP Gain, A Fragment of 2004, 50%.)",
    "<b>Equip one</b> and it counts: in the NP calculator on a servant's page (its skills ticked on, like a support's), in the damage under a skill in the Workshop, and in the Battle simulator, where the Master uses its skills.",
    "<b>Skills you write yourself are read</b>. “Grants 1 Waterside Battlefield Buster+” counts as Buster up. A number in the words is used, else the Lv 1 → Lv 10 boxes, else the usual amount for that kind of effect, marked as an estimate. Under the effect it says what it was read as. They count in the NP calculator and the Battle simulator too.",
    "<b>The whole deck</b> under a skill in the Workshop: every card, the Extra attack and the NP, each with what the skill gives it. <b>All skills together</b> adds the three up.",
    "Fixed: after switching between light and dark, a story scene (and a servant's own backdrop) stayed in the theme you'd just left."
  ]},
  {v: "0.52.2-beta", d: "10 Nov 2026", t: "Story scenes in Firefox", i: [
    "In Firefox the story scenes still cost a lot of frames. Each row of a scene was vector drawing left on the page, and Firefox works that out on the processor, again and again while things move. Every row is now a picture that's drawn once when the scene comes up; after that the browser only moves pictures.",
    "The pictures are cut to what's drawn on them, and the stars lost their fade (another per-frame step)."
  ]},
  {v: "0.52.1-beta", d: "10 Nov 2026", t: "Story scenes no longer cost frames", i: [
    "The story scenes dropped the frame rate. Their depth was a real 3D space, which made the graphics card draw every row of a scene as a separate full-screen pass, 7 to 12 of them for each frame. The same depth is now worked out per row and applied as a simple move, so a scene is drawn in one pass like the rest of the page.",
    "While the scene follows the pointer it moves at the background's frame rate (half the chosen one with Power saving), so it no longer makes the whole window redraw 60 times a second.",
    "<b>Settings</b> has a new switch, <b>Story scenes follow the pointer</b>. Off keeps the scene still."
  ]},
  {v: "0.52.0-beta", d: "10 Nov 2026", t: "A summoning rite, story scenes with depth, a cooler laptop, and damage numbers for custom skills", i: [
    "<b>Summoning is a rite now.</b> A ★5 servant lights five layers of the summoning field one after another, the fifth turns them rainbow, the card comes down and turns, its class shows over a rainbow veil, and the veil sinks down the picture slowly. A ★4 gets four layers in gold with a gold veil, a ★3 three in silver and a quick turn. Skip (or Escape) still shows the result at once.",
    "<b>Story backdrops are scenes with depth</b>, drawn for each chapter from where it takes place: 97 of them across the 29 chapters. The scene follows your place in the chapter. In Nahui Mictlān you go down stratum by stratum, the old one rising past as the next comes up. The rows of a scene stand one behind the other, so the view shifts as you move the pointer or scroll, and seas and plains run towards you. The Story page says which scene is up.",
    "<b>Power saving</b> (Settings, on to begin with): the background moves at half the frame rate, everything that loops rests after a minute without input, and nothing is drawn for parts you can't see. Story scenes lie flat while the view is still. Measured on the page, the work per second for the graphics card is down by about half to three quarters depending on the page.",
    "<b>Workshop</b>: under each skill, <b>What it adds to damage</b>. The Noble Phantasm and each of the servant's cards the skill touches, without and with the skill: a hit, a critical, against a class it beats, and both.",
    "In Compact, a servant's page opens the way Past Chaldea's window does, and it no longer lies partly under the sidebar on narrower screens.",
    "Archetype Inception shows Japan's title plate until NA has its own.",
    "Fixes: the account button is centred in the folded sidebar; the Done button after a summon was dark on dark; small links and buttons are easier to hit on a phone."
  ]},
  {v: "0.51.0-beta", d: "8 Nov 2026", t: "Coming to NA: the next servants, locked until their release", i: [
    "<b>Past Chaldea</b> has a <b>Coming to NA</b> row: servants JP already has that NA doesn't yet. That's Tutankhamun and Van Gogh (Miner) from Mystery House Crafters, Louhi and Abigail Williams (Santa) from Christmas, and Phantasmoon.",
    "Their page stays locked until NA gets them. It shows their picture blurred, the event that brings them and a countdown to NA's release in your own time. Their skills, Noble Phantasm and numbers stay hidden.",
    "When the countdown ends, their page opens for everyone and they join NA's list like any other servant. When NA hasn't announced a date yet, the page says which month they're expected. The countdown starts once the wiki has NA's date.",
    "The site's owner sees them in full already."
  ]},
  {v: "0.50.0-beta", d: "3 Nov 2026", t: "The beta: a new look, a battle simulator, the Saint Graph maker, and Bond 10 and 15", i: [
    "<b>A new look</b>: the pages are in a sidebar on the left, each with its icon, and at its foot your account and a cog for the new <b>Settings</b> page: light or dark, the look, the servant page's layout, the sidebar's fold, fonts, the frame rate, export and import, the Guide and What's new. Folding the sidebar (on Settings) leaves only the icons, the logo's diamond and the cog, and is remembered. Buttons, sections and lists have a cleaner style, and the background is Chaldea's blue when no servant gives it colours. <b>Look: Classic</b> on Settings puts the page back as it was in 0.28 (with Undo), and <b>New look</b> in the header switches back.",
    "<b>Battle</b>, a new page: put up to six servants in a party (yours, a Guest, a support or any NA servant, custom servants with their Workshop kit) against made-up enemies you can edit, your Guests, your own servants, or a real NA quest's enemies from Atlas Academy (pick a chapter and battle, or paste a quest's number or link). Press Fight and watch the auto-battle: skills, the five cards and the three picked, Noble Phantasms, the enemies' turn, the waves. Play, pause, step, go 2× or 4×, jump to any moment from the list of what happened, and see each servant's damage at the end. The same seed plays the same fight. A fight changes nothing on your list.",
    "<b>The Saint Graph maker</b>, for servants of your own (on their page, beside the pictures): make their four ascension pictures from one picture. Place it (zoom, position, mirror), pick a scene (Chaldea, twilight, a starfield, an inferno, sakura, the ocean, a throne room, the Void, holy light), a colour, a light and effects (sparkles, petals, embers, snow, a magic circle, an aura). <b>Make all four from this one</b> builds a rising set, from plain at Stage 1 to the most ornate at Stage 4. Save one stage or all four, with Undo, or Download a stage. The picture and the settings are kept with the servant, so it opens where you left it. It's all drawn in your browser; a PNG with a see-through background looks best.",
    "<b>Bond 10 and up</b>: their page takes a moving rainbow over its white (or its black in dark mode), with the Bond 10 crystal behind it and a light that crosses it now and then, and bond crystals rise slowly through the website's background while their page is open. Opening them with a click plays a short intro: the crystal comes together from its nine gems, a ring of light opens, and their page rises in. <b>Bond 15</b> adds more crystals and a band of light to the background.",
    "<b>Card frames at Lv 100 and Lv 120</b>: at Lv 100 the frame's middle edges turn rainbow and a gold aura glows around the card; at Lv 120 every gold part of the frame turns rainbow (the class logo too) with a rainbow aura.",
    "<b>On a phone</b> the sidebar is a menu that slides in from the left: the button at the top opens it, and a page picked in it, Escape, a swipe to the left or a tap beside it closes it. The bar at the top says which page you're on.",
    "Pages slide in when you change them, and a servant's window in Past Chaldea drops in. With reduced motion turned on, they just appear.",
    "The gold frame around a Lv 100 servant's page no longer stays half across the page after the list redraws under it.",
    "<b>Count custom servants</b> on the Ranking page: untick it and your own servants are left out of the ranking, the tier board and Home's best servants (their page says Not ranked). It's remembered, and it changes nothing about the servants themselves.",
    "The menu waits behind any window over the page (the Workshop, a summon, Past Chaldea's window), so the keyboard can't wander into it."]},
  {v: "0.28.1", d: "2 Nov 2026", t: "Append skills for your own servants, NA's login bonuses and the Discord campaign", i: [
    "<b>Append skills for servants you made</b>: the Append skills section on a servant from the Workshop used to show five blank rows. It now names the four every NA servant has (Extra Attack Boost, Load Magical Energy, Special Attack Boost and Skill Reload) with their effects at the level you set. The third one is different for every servant in the game, so it's a list you pick from: ATK Up or Critical Resistance Up against a class. Picking has Undo, and the pick stays with the servant in backups and in the single-servant file.",
    "On NA now's <b>Login bonuses</b> list was always empty: Atlas Academy's NA data has no login bonuses at all. It now lists NA's, from NA's news, each linked to its announcement and saying what it gives: the GUDAGUDA revival's 21-day bonus, the Lostbelt No.6 Clear Support Leyline Stones, the countdown bonus with today's reward, and the Discord Saint Quartz. They show even when Atlas Academy can't be reached, and move to the next day on their own.",
    "<b>FGO's English community Discord passed 20,000 members</b>, and every NA Master gets 10 Saint Quartz for it: they land in your Present Box the first time you log in between 3 November 20:00 and 10 November 19:59 PST (once per account, Fuyuki cleared). Home has an announcement for it that counts down to the start, then to the end, in your own time."]},
  {v: "0.28.0", d: "1 Nov 2026", t: "Card frames, and the 100 million downloads stream", i: [
    "<b>Fate/Grand Order passed 100 million downloads</b> across its Japanese, English, Chinese and Korean versions. Home now has an announcement about it with a countdown, in your own time, to the worldwide stream on Saturday 7 November (20:00 JST), where the campaign for every server gets revealed. It also lists the 7-day countdown login bonus every server has, day by day with today's marked, on NA's days (a new day at 20:00 PST; JP's start 9 hours earlier). Watch on YouTube opens FGO's official channel, and the official announcements are linked. You can hide it.",
    "<b>Card frame</b> on a servant's page, under the stages: turn it on and their picture sits in the game's Saint Graph frame: bronze, silver or gold by rarity with their stars, the class in the diamond, and their ATK and HP under the swords (the same numbers as the Stats section, Fou and an equipped Craft Essence included). Grails upgrade the frame like in the game: a ★1 or ★2 turns silver with its first grail and gold with its third, a ★3 gold with its second. The numbers follow the level, and a click on the picture still goes to the next stage.",
    "Past Chaldea has its own <b>Card frame</b> switch. Servants get the same frame with NA's ATK and HP at their max level; Craft Essences get the game's Craft Essence frame with the vines and their ATK and HP at the max level.",
    "Both switches are remembered in this browser, each on its own.",
    "<b>Export one servant</b>: Export on a servant's page saves just them, with their pictures, as a small file. Import (the same button as for backups) adds them to any copy of Fate/Grand Index: the offline file, another browser or the website. If they're already there you pick Add as a copy or Replace, and Undo import takes it back.",
    "On the website, importing a backup now brings its pictures along (they were left out), and Undo import also undoes it in your account (before, the imported entries came back with the next sync)."]},
  {v: "0.27.1", d: "1 Nov 2026", t: "Workshop servants keep your edits and say Custom everywhere", i: [
    "A servant made in the Workshop has a <b>Custom</b> tag next to their name wherever they show up: your roster and Guests, Ranking, Home, Versus, parties (the party picture too), Summoning, the Story page, the damage calculator and its support picker, and friends' supports and activity. Lists to pick from say (Custom). That way nobody takes them for a servant from the game. A name that already ends in (Custom) doesn't get a second one.",
    "A servant made in the Workshop keeps what you change in <b>Edit details</b> or on their page: skills and their values, the Noble Phantasm's name, card and target, passives, traits, deck and growth. Before, the Workshop had its own copy, so it opened with the old skills and saving there put them back. Skills you already changed this way come along the next time you open the Workshop.",
    "<b>Open in the Workshop</b> in Edit details takes what you've typed with it instead of throwing it away. Nothing is saved until you press Save changes there.",
    "A skill line you wrote yourself shows up in the Workshop as a <b>Write your own</b> effect with the same words, and a unit of your own (like hits) stays."]},
  {v: "0.27.0", d: "31 Oct 2026", t: "The Servant Workshop: servants of your own", i: [
    "<b>The Servant Workshop</b>: press <b>Create</b> next to Add servant and make a servant of your own, step by step, with their Saint Graph card beside you the whole way. Start from scratch, from any NA servant's kit (<b>Remix in the Workshop</b> in Past Chaldea does the same), from a made-up one with <b>Surprise me</b>, or from a friend's share code.",
    "Every step starts at what NA's servants of that class and rarity usually have: HP and ATK, growth curve, deck, Noble Phantasm card and passives. Those keep following the class and rarity until you change them, so they can be summoned after any step.",
    "<b>Stats and growth</b>: two sliders (weaker or stronger, more HP or more ATK) or numbers of your own, the six growth curves with how many NA servants use each, and a chart from Lv 1 to 120 with the grails; drag across it to see any level. Bars show where they'd stand among NA's servants of the same class and rarity: ATK, HP and NP1 damage.",
    "<b>Skills and Noble Phantasms</b> from 33 effects (ATK up, card up, NP Charge, Invincible, DEF down, special attack against a trait…) or your own words. Their text reads like NA's, values go from Lv 1 to 10 and cooldowns drop the game's way, and you see each skill as it will look on their page. Fourteen classic skills to start from. The Noble Phantasm has the usual damage for its card and target, the upgraded one or your own numbers, extra damage against a trait, and effects that grow with NP level or Overcharge.",
    "Your servant works everywhere a servant does: the roster, Ranking, Versus, parties, the Story page and the damage calculator, which counts their own skills and passives. <b>Workshop</b> on their page changes them later. Summoning has Undo, and one you haven't finished waits as a draft in this browser.",
    "<b>Share codes</b>: Copy a share code, send it to a friend, and they open your servant in their Workshop.",
    "<b>HP and ATK follow the level for servants NA doesn't have</b>: Edit details has a Growth box (HP and ATK at Lv 1 and at the max level, and the curve). From then on + and − on the level, grails included, move HP and ATK like they do for NA's servants. A new servant NA does have starts with NA's HP and ATK for its level.",
    "<b>Versus</b>: Compare with an NA servant puts any NA servant (max level, NP1, skills at 10) next to yours, without adding them to your roster.",
    "A toast with a button no longer catches clicks after it has faded."]},
  {v: "0.26.1", d: "30 Oct 2026", t: "Friends' story progress, friends' servants as Guests, and livelier chapters", i: [
    "<b>Guests</b>: a Guest's page has <b>Remove from Guests</b> (before, it was at the bottom of Edit details), with Undo. Your Guests are now the ones in the damage calculator's support window too; it used to show only the old Guests tab's list.",
    "A stage picture you removed comes back: an empty stage has <b>Use NA's picture</b>, and Fill in puts back any stage picture that's missing, not only when a servant has none. The Remove button under a picture now says Remove picture, and Undo brings it back.",
    "<b>Friends' servants in Versus</b> can be picked from the list at the top as well; before, only Compare with a friend's servant worked. A friend's servant you picked comes back after a reload.",
    "<b>Add to my Guests</b>: on a friend's servant (their roster, their supports, Versus), one press puts them in your Guests with their levels.",
    "<b>Where your friends are in the story</b>: on their card on the Friends tab, in the bar while you look at their roster, and on the Story page, which shows their place, their next fight and what fits it. Yours stays as it is. Friends with a private roster don't show it.",
    "The Story page's <b>Worth borrowing</b> counts your Guests and your friends' supports.",
    "<b>Green checks</b> on the Story page for what you've cleared: chapters, whole parts, sections and battles, and how many chapters you're through.",
    "<b>Chapter looks</b>: livelier, in stronger colours, with the summoning circle back behind every chapter in its colours, slow glows, light turning around the circle, and a touch of each chapter's own (heat, lightning, shooting stars, mist).",
    "The site: HTTPS only from the first visit on (HSTS), a robots.txt, and a proper page for addresses that don't exist. The tab bar fits narrow phones even before the page's fonts load. Some light-theme text is a bit darker so it's easier to read."]},
  {v: "0.26.0", d: "28 Oct 2026", t: "Online: accounts, an app and friends", i: [
    "<b>Fate/Grand Index is online</b>, and can be installed as an app: Install the app in Chrome and Edge, Share → Add to Home Screen on an iPhone. It opens without a connection, and says when a new version is ready.",
    "<b>Accounts</b>: sign in with an email and password, Discord or Google. Your servants, parties, Guests, uploaded pictures and the things the page remembers (progress log, tiers, story progress…) sync to every device you sign in on. Everything is still saved in the browser first, so it works offline and syncs when it can.",
    "No emails are sent: a new account gets a <b>recovery code</b>, shown once, for a forgotten password. Your password never leaves your browser; only a key made from it does.",
    "The first time a browser with a roster of its own signs in, it asks what to do: use the account's roster, keep this browser's, or combine them, with a backup first if you like.",
    "<b>Friends</b>: a friend code like the game's, friend requests by code or name, and your friends' rosters to look at (read-only). Who sees yours is up to you: only you, your friends, or anyone with your link.",
    "<b>Supports</b>: lend up to 10 servants. Friends can borrow them in the damage calculator's support window, and put them next to their own in Versus.",
    "<b>What your friends are up to</b>: who summoned, grailed, raised an NP, maxed skills or reached a Bond level, on the Friends tab. Yours can be turned off in your account.",
    "The file you open from your computer works as before and keeps everything in that browser. To bring its roster online: Export → Full backup there, then Import on the site.",
    "Start fresh while signed in empties your account too (the window says so), or your other devices would bring it all back."]},
  {v: "0.25.0", d: "27 Oct 2026", t: "Servant icons, Craft Essence picks and an easier support picker", i: [
    "<b>Servant icons</b>: the small picture next to a servant's name is now the game's own face for the stage or costume you marked as Icon. On the SERVANTPAGE, under the stages, pick another kind: a framed servant icon with the class emblem, the portrait, the formation picture, or the stage picture as before. On a phone, Modern's picture tiles keep a big picture.",
    "Costumes are matched to NA's by name, so the icon is that costume's own (Swimsuit of Perpetual Summer Ver.02 finds NA's Swimsuit of Everlasting Summer Ver. 02). Under a costume's name, <b>In the game</b> shows which one it found; pick another if it's wrong, or Not on NA for a costume NA doesn't have (its own picture is the icon then).",
    "<b>Fan art</b> has a tile of its own after the costumes: add a picture of your own there, and click it to make it the icon.",
    "<b>Craft Essences that suit a servant</b>: Past Chaldea shows five for every servant, worked out from what each Craft Essence always does at max limit break. A damage dealer gets the ones that make its first NP hit hardest and soonest, and a support gets NP at the start, NP Gain and NP each turn. A servant on your list can keep one as a favourite in one press.",
    "<b>Picking a support</b> in the damage calculator opens a big window with pictures, a search that knows nicknames (Castoria, Skadi, Waver), class buttons, and your Guests, the supports most people borrow, your servants and every NA servant.",
    "<b>Sodom's Beast/Draco</b> has a backdrop of her own, for the Beast of Revelation: a crimson and gold rose window turning behind her golden cup, stars falling and rose petals drifting down, and the page takes a crimson tint. Her art panel has the golden cup too. Space Ereshkigal keeps the rainbow waves.",
    "<b>4K screens at 200%</b> (and 1080p screens) now get the same bigger page as a full-screen 1080p: the browser's own bars no longer keep it at its smallest.",
    "<b>Home</b>: an upcoming event's new servants are no longer mistaken for the ones NA already has (Van Gogh (Miner) isn't Van Gogh, Abigail Williams (Santa) isn't the Foreigner). They show as placeholders until NA's data has them."]},
  {v: "0.24.0", d: "26 Oct 2026", t: "The Story page, a planner, and Home rebuilt", i: [
    "<b>Story</b>: a new tab for the main story, from Fuyuki to Archetype Inception (as far as NA has it). Each chapter is its own title plate to click. Its sections come in the game's order (a section in two parts is 4-1 and 4-2), each a row that opens to its battles; each battle lists its enemies by wave with class, attribute, HP, break bars and reinforcements, and an enemy without a picture of its own shows the servant's face or its class. Your next fight shows the classes that hit it hardest and the servants on your list (and your Guests) that take the most of it with one NP a wave. <b>Cleared it</b> moves you on, into the next chapter at the end.",
    "<b>Chapter looks</b>: away from the SERVANTPAGE, the page wears your chapter's colours and a moving backdrop of its own (Götterdämmerung is red and cyan, with fire and ice), with the chapter's title plate next to the logo. Turn it off on the Story page; an Event page has its own look.",
    "<b>Home</b>: NA's current and upcoming events as big banner cards with countdowns, requirements and new servants (from the wiki and NA's data), summoning campaigns now and coming (an event's campaign or another kind), and a sidebar with NA, JP and your own time, the game's version for NA and JP, and NA's latest update. Every event opens a page here, made from the wiki when NA's data doesn't have the event yet. <b>On NA now</b> keeps the login bonuses, campaigns and newest servants and Craft Essences.",
    "<b>On the SERVANTPAGE</b>: Append skills with their effects and + / −, <b>Servant Coins</b> that follow your + and − (a copy and a Bond level add coins, a Grail past Lv 100 and an append unlock take them), and a <b>Planner</b>: pick a target level, skills and appends and see the ascension, skill and append materials, QP, Grails, coins and EXP (as Gold Embers) it takes, against what you have. All plans add up, Done moves the servant to the plan (with Undo), and the Event calculator can count your plans.",
    "<b>NP damage calculator</b> under the NP table: NP level, Overcharge, the enemy's class, attribute and HP, buffs, Special damage, class passives and your equipped Craft Essence. It shows the damage range, the chance to kill, and the damage against every class. Pick up to two <b>supports</b> (Castoria, Skadi, Oberon, your Guests or any NA servant) and tick which of their skills and the servant's own are up: their buffs are added for you.",
    "<b>Share a party as a picture</b>: Share image on a party makes a PNG (light or dark) to save, copy or send.",
    "<b>Phones</b>: Modern shows the roster as picture tiles and the SERVANTPAGE with section shortcuts; Compact shows one-line rows and folds the long sections. On touch screens the buttons are bigger, and a swipe on a servant's picture or name goes to the next one.",
    "<b>Big screens</b>: 1080p, 1440p and 4K show a bigger page instead of a narrow strip, and Modern gives the servant's picture more room next to smaller stage cards. <b>Speed</b>: with 200 servants a + press is about ten times faster, Parties opens in a moment instead of seconds, and Fill in finishes in seconds.",
    "<b>Fixes</b>: on a phone the background no longer jumps when the address bar moves, and the SERVANTPAGE reaches the bottom of the screen."]},
  {v: "0.23.2", d: "24 Oct 2026", t: "Servant pages on phones scroll cleanly", i: [
    "On a phone, a servant's page covers the whole screen, and now it's solid: the moving background and the tab bar no longer show through or smear while you scroll it.",
    "Scrolling past the end of a servant's page no longer scrolls the list behind it, and nothing behind it is drawn while it's open, so phones do less work. Closing it brings you back to the same place in the list."]},
  {v: "0.23.1", d: "18 Oct 2026", t: "Undo for imports, and Back works", i: [
    "<b>Undo import</b>: after importing a backup or a spreadsheet, Undo import puts your list back the way it was. It stays offered until you press Keep it, import something else or reload.",
    "Before a backup is imported, it says how many servants on your list would get the backup's values, with a list of them, and warns when the backup is older than your latest changes.",
    "<b>Back and Forward</b> now move between the tabs you opened. On a phone, Back also closes a servant's page, and an edit form with typing in it stays open.",
    "A reload comes back where you were scrolled, on a phone and on a PC (on a phone it used to land at the bottom; on a PC, at the top). Opening the page from a bookmark or a restored tab starts at the top.",
    "If the browser's storage is full, a warning stays above the page until saving works again, with a button to download a backup that has your latest changes."]},
  {v: "0.23.0", d: "17 Oct 2026", t: "Bond counts in the Ranking", i: [
    "<b>Bond in the rank score</b>: Bond is now worth up to 10 of the 100 points. Each level is worth more than the one before: Bond 1 to 5 add 0.3 each, 6 to 10 add 0.6 each, 11 to 14 add 1 each, and 14 to 15 adds the most, 1.5.",
    "To keep the top at 100, the other parts are a little smaller: stats 32, skills 27, NP level 13, level 9 and rarity 9. A servant whose Bond isn't filled in loses up to a tenth of their old score, so fill in Bond on the SERVANTPAGE to get it back.",
    "Every row in the Ranking shows its Bond points next to the other parts.",
    "<b>Bond gems</b> on the SERVANTPAGE, the way the game shows them: up to Bond 10, ten gems that light up one colour at a time; from Bond 11, the ten fold into one rainbow gem and five more follow for Bond 11 to 15. Levels not reached yet show the dark gem."]},
  {v: "0.22.2", d: "17 Oct 2026", t: "Event pages rebuilt as tabs", i: [
    "<b>Tabs</b>: an Event page shows one part at a time, with the same tabs as the wiki's event page (Main Info, Event Shop, Mission List, Main Quests, Free Quests, Summoning Campaign and so on), plus the Calculator. Big parts have tabs of their own, like Event Summary, Event Guide or Event Servants. The tab bar stays at the top while you scroll, and the address remembers the tab.",
    "Each tab comes from its own wiki page, fetched when it's needed and kept in this browser. The right wiki page is the one whose event header names the event.",
    "<b>Cleaner wiki text</b>: no more leftovers like \"Tooltip for 25px|link=\" or doubled words like \"RewardCompletion\". Those were the wiki's phone-only copies and hidden tooltip text; they're left out, and a tooltip's text shows when you hover over it.",
    "<b>Servants open in Past Chaldea</b>: servant icons and names, Noble Phantasms and Craft Essences on an Event page open their Past Chaldea page instead of the wiki. Servants too new for this file open on Atlas Academy.",
    "The shop shows one currency at a time with its totals, missions come twenty at a time, and random missions (like detective missions) are listed by rank instead of mixed into the mission list."]},
  {v: "0.22.1", d: "16 Oct 2026", t: "Event page and banner fixes", i: [
    "Simulating a banner whose featured ★5 isn't on your list: the 330-summon guarantee now shows them by name, with their picture, instead of an unknown servant. Featured servants from Past Chaldea are tagged Rate-up or Guaranteed. Featuring one of your own servants while an NA banner is loaded can be undone, back to the NA banner.",
    "Opening a second event while the first one's wiki text was still loading could show the first event's text on the second page. Each page now only gets its own.",
    "Refresh on an Event page while free-quest drops were still loading could leave the drops empty. They load again now.",
    "Currency calculator: a material sold twice (two rows, or for two currencies) is no longer counted as needed twice.",
    "Banners named \"Fate/…\" aren't taken for an event's own just because the names share \"Fate\".",
    "With live NA updates off, the Event page says why there are no banners and can turn them on. Opening an Event page moves keyboard focus to it, and only the 30 most recently opened events are kept in this browser."]},
  {v: "0.22.0", d: "16 Oct 2026", t: "Event pages and NA banners", i: [
    "<b>Event pages</b>: press an event in On NA now and it gets its own page. It has the summary and guide, the summoning campaign with its rate-up schedule, the event's servants and Craft Essences (what you can get, plus the wiki's bonus lists), missions, main, free, extra and challenge quests with what free quests drop, the event shop, point rewards and lotteries, misc info and game updates.",
    "<b>Currency calculator</b> on every Event page: what your servants still need from the event shop for ascensions and skills, what that costs in each currency, and roughly how many runs of the best free quest it takes, with your drop bonus. Fill in what you already have and the numbers follow.",
    "<b>Simulate NA banners</b>: Simulate on a banner loads it into the Summoning page, with its featured servants and Craft Essences on rate-up. Servants you don't have come from Past Chaldea; nothing is added to your list. Go back to your own banner whenever you like.",
    "Event data comes from Atlas Academy, and the written parts from the Fate/Grand Order wiki. Wiki text is filtered first, so only plain text, lists, tables, links and wiki pictures come through. An Event page you've opened is kept in this browser and works offline."]},
  {v: "0.21.0", d: "16 Oct 2026", t: "On NA now", i: [
    "<b>On NA now</b> at the top of Home: the events, campaigns and login bonuses running on the NA server, with how long each has left; the summon banners up right now with their featured servants; and the newest servants and Craft Essences. Announced events show when they start.",
    "It comes straight from Atlas Academy's NA data: Fate/Grand Index checks every few hours while it's open and only downloads the lists when NA has updated. What it got is kept in this browser, so Home still shows it offline.",
    "Servants and Craft Essences this file doesn't have yet are marked <b>NEW</b> and open on Atlas Academy; the ones it has open in Past Chaldea. Your roster is never touched, and you can turn live updates off at the bottom of the block."]},
  {v: "0.20.1", d: "15 Oct 2026", t: "Smoother class names, edges fixed", i: [
    "The big class name behind a servant's page no longer drops frames when it pulses or glows. The letters only move and fade now, and the glow is drawn once instead of on every frame. Berserker, Caster and Avenger were the worst; every class got the same fix, and the letters no longer blur on the way in.",
    "Beast waves (Space Ereshkigal) reach the right edge of the picture and the page instead of stopping short at a slant. Moon Cancer's tide lines got the same fix.",
    "Compact: the gold grail outline no longer runs over the × that closes the servant window."]},
  {v: "0.20.0", d: "15 Oct 2026", t: "Rebuilt behind the scenes", i: [
    "<b>Tidier inside</b>: Fate/Grand Index is now made from one clean set of source files instead of a pile of patches, and hundreds of automatic checks run on every change before a new version comes out. Your roster, settings and pictures stay exactly as they are.",
    "Favourite Craft Essences and removed costumes are saved the moment you press, and Undo shows the old state straight away."]},
  {v: "0.19.0", d: "14 Oct 2026", t: "Craft Essences", i: [
    "<b>Favourite Craft Essences</b>: every servant has five slots for Craft Essences, with pictures, under their stats. Press one to equip it and its HP and ATK (at its max level) are added to the servant's stats.",
    "<b>Parties</b>: pick each Craft Essence from a searchable list with pictures, and the party cards show the Craft Essence's picture. Typing a name still works."]},
  {v: "0.18.1", d: "14 Oct 2026", t: "15 fps fixes", i: [
    "At 30 and 15 fps, animations that scrolled out of view and back no longer stay frozen, like the gold outline on grailed servants in your list.",
    "The buttons at the top stay on their own row under the logo; switching the frame rate no longer moves them.",
    "The gold frame around the servant page follows the page when something above it changes size."]},
  {v: "0.18.0", d: "14 Oct 2026", t: "Lighter, shinier", i: [
    "<b>Lighter on your PC</b>: the moving background keeps to the frame rate you pick, also on 144 Hz and 240 Hz screens, and the graphics card keeps the pace instead of JavaScript. It also rests while this window isn't the one you're using, like when you're in a game.",
    "<b>Overcharge rows</b> in Past Chaldea for 32 more servants: chances that grow with Overcharge (Stun, Charm, Charge decrease), extra damage and the low-HP bonus.",
    "<b>Costumes</b>: the × on a costume removes it from that servant, with Undo, and one more click clears the empty costume slot from every servant. + Add costume brings one back.",
    "<b>The picture's glare</b> is smooth now, without rings, and it grows with grails like a graded card: a holo sheen once grailed, glints from Lv 100 and the full shine at Lv 120.",
    "Compact: × sits on the window's corner and no longer covers Edit details."]},
  {v: "0.17.1", d: "13 Oct 2026", t: "Favicon", i: [
    "The browser tab now shows the <b>Fate/Grand Index</b> diamond. Bigger icons, like a shortcut on the taskbar, show the full logo."]},
  {v: "0.17.0", d: "13 Oct 2026", t: "Fate/Grand Index", i: [
    "<b>Fate/Grand Index</b>: the page has a new name and logo. Your Spirit Origin List lives inside it, with everything you saved.",
    "<b>Compact layout</b>: a servant's page now opens as a window over the list, like Past Chaldea, and your servants spread across the whole width. Close it with ×, Esc or a click outside.",
    "A <b>footer</b> at the bottom of every page: every section, your data (backup, import, spreadsheet, start fresh), help, credits for Atlas Academy and the wiki, and a back-to-top link. Saving stays in this browser for now; accounts are on the way."]},
  {v: "0.16.0", d: "13 Oct 2026", t: "Summoning, rebuilt", i: [
    "<b>Summoning</b> is smoother and lighter, with no canvas at all. ★5 servants get rainbow circles, rainbow pillars and a rainbow wipe that unveils them. ★4 servants and ★4–5 Craft Essences get the same in gold, a little faster. ★3 is a short silver reveal, and ★1–2 skip the ceremony.",
    "On the Summoning page the best card of each pull gets the ceremony before the cards are dealt (you can switch that off there). The cards wear their own backs: silver ★3 and gold ★4 servants, bronze ★3, silver ★4 and red ★5 Craft Essences.",
    "<b>Compact layout</b>: a switch next to light / dark puts a servant's picture on the left and the essentials beside it, like Past Chaldea. Modern is the layout you know.",
    "<b>Bond</b> 0–15 on every servant, next to level and NP, with new Master records: Bond 10, Max Bond, EX Servant, Five S, Ten A, Holy Grail Servant (NP5, 10/10/10, Lv 120) and Rainbow Fou.",
    "<b>NP upgrades</b> get a switch too, set up automatically from the NA data for 169 servants. An NP's base damage now follows its card: Buster x1.5, Arts x1.0, Quick x0.8.",
    "Stars: ★4 in beige, ★5 in gold with a pulse, a ★5 grailed past Lv 100 in rainbow, and Beasts (Space Ereshkigal, Draco) in their picture's colours. Foreigners use the same stars as everyone else.",
    "Servant pictures catch the light like the command cards when you move over them.",
    "The Ranking's top tier is called <b>EX</b>.",
    "Fixed: switching light / dark at 30 or 15 fps froze the page until a reload.",
    "Fixed: the upgraded-skill switch didn't flip when the two versions differ only by a + in the rank (A → A+) or share a name.",
    "Fixed: NP rows whose value is the same at every NP level are gone. Pretender backgrounds follow the picture's colours instead of a fixed green."]},
  {v: "0.15.0", d: "13 Oct 2026", t: "Upgraded skills", i: [
    "<b>Upgraded skills</b>: 264 skills of 191 servants change after a Rank Up quest, an interlude or the story. A switch next to the skill name flips between the upgraded skill and the one before it, on your servants and in Past Chaldea. Mash, Emiya, Altera, Nikola Tesla and Kingprotea have three or four versions; their switch steps through them.",
    "<b>HP and ATK follow the level</b> everywhere: the + and − buttons, Quick set, the edit form, and a Guest's summon. Your servants whose HP or ATK didn't match their level were put right once, with undo.",
    "The trait check's fix now sticks. Shuten-Douji (Caster) kept asking because the page read her “Demonic Beast” trait as “Demonic Beast Servant”, which is a different trait.",
    "<b>Artoria Face</b> is the trait's name now (it was Saberface), in filters, traits and Past Chaldea.",
    "Fixed: “Increase C. Star Drop Rate” stays on one line (the C. is Critical Stars, not the end of a sentence).",
    "Version numbers: MAJOR.MINOR.PATCH, still in alpha until 1.0.0, the full website and app. The version shows at the top left; press it for this list."]},
  {v: "0.14.0", d: "13 Oct 2026", t: "A fresh start", i: [
    "The file now opens empty, with a short guide for first-timers. Got a file with someone else's servants in it? <b>Export ▾ → Start fresh</b> empties this browser only.",
    "<b>What's new</b>: every update in one place, under the button at the top.",
    "<b>Quick set</b> on a servant's page: Max level, Lv 100, Lv 120 and Skills 10/10/10 in one press.",
    "Grailed servants show how many grails it took: <b>+10 · 5 grails</b> for a ★5 at Lv 100, 15 grails at Lv 120.",
    "Past Chaldea: search and filter by <b>attribute, alignment, gender and trait</b>. Type “lawful evil dragon”, or press a tag on a servant's page to see everyone who shares it.",
    "<b>Trait check</b>: your servants' attribute, alignment and traits are compared with the NA data, with a one-click fix and undo.",
    "Space Ereshkigal, BB (Summer) and Kishinami Hakuno (Male / Female) have their proper names. Alignments that change with ascension (Aesc, Kuonji Alice, Hibiki &amp; Chikagi, Archetype: EARTH) and Nero (Bride)'s are complete.",
    "Press <b>Spirit Origin List</b> at the top to go back Home."]},
  {v: "0.13.1", d: "13 Oct 2026", t: "Filled in", i: [
    "<b>Fill in from the NA data</b> covers everything that's empty now: pictures, skills, passives, deck, NP, traits and HP / ATK, with undo.",
    "Fixed: the page colours follow a servant's stage art again, Atlas Academy pictures included.",
    "Fixed: on the Quick NP banner the cut-lines sweep across the whole banner."]},
  {v: "0.13.0", d: "13 Oct 2026", t: "Summoned from the past", i: [
    "<b>Summon</b> any servant from Past Chaldea straight onto your roster, with an animation by rarity: quick for ★1–2, slower for ★3, a gold edge for ★4 and a rainbow edge for ★5.",
    "Fill in your servants' empty pictures, skills and passives from the NA data.",
    "Better name matching between your servants and the NA list (Elizabeth / Elisabeth, Atalanta / Atalante, Demon King Nobunaga and more)."]},
  {v: "0.12.0", d: "12 Oct 2026", t: "Past Chaldea", i: [
    "A new page with <b>every servant and Craft Essence on the NA server</b>, from Atlas Academy's data: stats from Lv 1 to 120, skills, passives, NP tables, ascension art and costumes.",
    "Add any of them to your Guests. Your own servants are matched to the NA list, and you can fix a match by hand.",
    "Every skill and buff icon from the game joins the icon picker, and a servant from Past Chaldea visits Home each day."]},
  {v: "0.11.0", d: "12 Oct 2026", t: "Icons and summoning", i: [
    "Icons on every effect line of skills, passives and Noble Phantasms, with an icon picker.",
    "<b>Summoning</b>: a banner simulator with the real rates, 10-summons and the 330 pity, plus your odds.",
    "Home: find a servant, who on your roster hits a class hardest, Recent progress and Master records.",
    "A frame-rate switch (60 / 30 / 15 fps), and animations that rest while they're off screen, for lighter computers."]},
  {v: "0.10.0", d: "11 Oct 2026", t: "Home", i: [
    "<b>Home</b> opens first and sums up your Chaldea; a reload keeps you on the tab you were on.",
    "The grail frame wraps the whole servant panel."]},
  {v: "0.9.0", d: "11 Oct 2026", t: "Light and dark", i: [
    "A light / dark switch, a slow summoning-circle backdrop, and page colours from the servant you have open.",
    "Fou tiers (silver, gold, rainbow) up to 3,000, grail effects from Lv 100 and Lv 102, and a Lv 10 skill celebration.",
    "Command cards you can tilt, NP atmosphere by card type, and Guests that join with a card-flip summon."]},
  {v: "0.8.0", d: "11 Oct 2026", t: "Rankings and traits", i: [
    "Export as a spreadsheet (.csv) or planner list, and import from either.",
    "<b>Ranking</b> with a drag-and-drop tier board and the best next upgrade, plus Party DNA team ideas.",
    "Traits, attribute and alignment, with a roster filter, servants alike, and support buffs that target them. Paste the wiki's infobox to fill them in."]},
  {v: "0.7.1", d: "10 Oct 2026", t: "Tidy-up", i: ["Fixed: pictures added in the edit form but never saved are dropped when you leave it. Clearer wording here and there."]},
  {v: "0.7.0", d: "10 Oct 2026", t: "Versus", i: [
    "<b>Versus</b>: compare servants side by side, with class affinity.",
    "Skill ranks in colour, the official command card art, a wishlist, and a living background for each class."]},
  {v: "0.6.0", d: "10 Oct 2026", t: "Skill sets", i: ["Several skill sets per servant, class logos under the art, and a banner for extra classes."]},
  {v: "0.5.0", d: "10 Oct 2026", t: "Deck and passives", i: ["Deck, passive skills, effects over several lines and any number of values per skill. Search finds passives too."]},
  {v: "0.4.0", d: "9 Oct 2026", t: "Parties", i: ["<b>Parties</b> on a formation screen, named costumes, the NP table, a fonts dialog and the living background."]},
  {v: "0.3.0", d: "9 Oct 2026", t: "Ascensions", i: ["Ascension stages plus any number of costumes, Fou on HP and ATK, and the Ranking tab."]},
  {v: "0.2.0", d: "9 Oct 2026", t: "On the web", i: ["The spreadsheet becomes this page: your roster with a full servant panel, saved in your browser, with backup and import."]},
  {v: "0.1.0", d: "Sept 2026", t: "The spreadsheet", i: ["Where it started: an Excel Spirit Origin List of ★5 servants with HP, ATK, skills, NP and teams."]},
);
// @end part
function newsHTML() {
  return `<div class="pcd-panel v15-panel news-panel" tabindex="-1">
    <button type="button" class="pcd-x" data-action="pc-close" aria-label="Close">×</button>
    <p class="pcd-kick">Changelog · ${APP_STAGE}</p>
    <h2 id="pcd-title" class="pcd-name">What's new</h2>
    <p class="fill-intro">Every update to Fate/Grand Index, newest first. Numbers go MAJOR.MINOR.PATCH: new features move the middle number, fixes the last one, and 1.0.0 will be the full website and app. Past Chaldea holds ${fmt(ATLAS_S.length)} servants and ${fmt(ATLAS_C.length)} Craft Essences.</p>
    ${CHANGES.map((c, i) => `<article class="cl-v${i ? "" : " is-new"}"><h3><span class="cl-n">${esc(c.v)}</span> ${esc(c.t)} <small>${esc(c.d)}</small>${i ? "" : `<i class="cl-new">New</i>`}</h3><ul>${c.i.map((t) => `<li>${t}</li>`).join("")}</ul></article>`).join("")}
    <div class="fill-act"><button type="button" class="btn" data-action="tour">Take the guide</button><button type="button" class="btn ghost" data-action="pc-close">Close</button></div>
  </div>`;
}
function newsSeen() { lsSet(NEWS_KEY, APP_VER); syncNewsDot(); }
function syncNewsDot() { const d = document.querySelector(".news-dot"); if (d) d.hidden = lsGet(NEWS_KEY) === APP_VER; }

/* (the guide is Mash's tutorial now: 87-tutorial.js) */

/* ---------- start fresh ---------- */
// Only this browser's copy is emptied: other browsers and computers each keep their own list.
const PREF_KEYS = ["spirit-origin-list:v1:theme", "spirit-origin-list:v1:fonts", "spirit-origin-list:v1:fps", "spirit-origin-list:v1:affinity", "spirit-origin-list:v1:icauto",
  "spirit-origin-list:v1:past", "spirit-origin-list:v1:rankBase", "spirit-origin-list:v1:rankView", "spirit-origin-list:v1:rankMode", "spirit-origin-list:v1:rankCustom", "spirit-origin-list:v1:favourite", NEWS_KEY];
const SF_WORD = "START FRESH";
function freshHTML() {
  const own = S.servants.filter((s) => !s.wish).length, gu = S.servants.filter((s) => s.wish).length, pa = (S.parties || []).length;
  const what = [plural(own, "servant"), plural(gu, "Guest"), plural(pa, "party", "parties")].join(", ");
  return `<div class="pcd-panel v15-panel sf-panel" tabindex="-1">
    <button type="button" class="pcd-x" data-action="pc-close" aria-label="Close">×</button>
    <h2 id="pcd-title" class="pcd-name">Start fresh</h2>
    <p>This empties your Spirit Origin List <b>in this browser</b>: ${esc(what)}, their pictures, your Craft Essences, the progress log, ranking pins and NA matches. It can't be undone.</p>
    <p class="sf-safe">Nothing else is touched. Other browsers and computers keep their own lists${HOSTED ? "" : ", so if a friend gave you this file, their list stays safe on their computer"}.</p>
    <ol class="sf-steps">
      <li><span>Keep a copy, just in case.</span> <button type="button" class="btn sm" data-action="export">Download a backup</button></li>
      <li><label class="sf-chk"><input type="checkbox" data-sf-prefs> Also reset settings: light / dark, fonts, frame rate, class affinity</label></li>
      <li><label class="sf-word">Type <b>${SF_WORD}</b> to confirm <input type="text" data-sf-word autocomplete="off" autocapitalize="characters" spellcheck="false" data-autofocus></label></li>
    </ol>
    <div class="fill-act"><button type="button" class="btn danger solid" data-action="sf-go" disabled>Delete everything in this browser</button><button type="button" class="btn ghost" data-action="pc-close">Cancel</button></div>
  </div>`;
}
async function startFresh(prefs) {
  S.readOnly = true;
  try { Object.keys(timers).forEach((k) => clearTimeout(timers[k])); } catch (e) {}
  try {
    const rm = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith("spirit-origin-list") && (prefs || !PREF_KEYS.includes(k))) rm.push(k); }
    rm.forEach((k) => localStorage.removeItem(k));
    localStorage.setItem("spirit-origin-list:v1", JSON.stringify({servants: [], parties: [], guests: [], savedAt: new Date().toISOString()}));
  } catch (e) {}
  try { if (typeof store !== "undefined") { store.servants = []; store.parties = []; store.guests = []; } } catch (e) {}
  try {
    const db = typeof imgStore !== "undefined" ? await imgStore.open() : null;
    if (db) await new Promise((res) => { const t = db.transaction("img", "readwrite"); t.objectStore("img").clear(); t.oncomplete = res; t.onerror = res; t.onabort = res; });
  } catch (e) {}
  location.reload();
}

/* ---------- the dialogs share Past Chaldea's panel ---------- */
const pcRenderDetail14 = pcRenderDetail;
pcRenderDetail = function () {
  if (pcOpen && pcOpen.v15) {
    const sc = pcDlg.querySelector(".pcd-panel"), top = sc ? sc.scrollTop : 0;
    pcDlg.innerHTML = {news: newsHTML, fresh: freshHTML, traits: traitPanelHTML}[pcOpen.v15]();
    const p2 = pcDlg.querySelector(".pcd-panel"); if (p2 && pcOpen.keep) p2.scrollTop = top;
    return;
  }
  return pcRenderDetail14();
};
function v15Show(kind, extra) {
  if (pcDlg.hidden) pcBack = document.activeElement;
  pcOpen = Object.assign({v15: kind}, extra || {});
  pcRenderDetail();
  pcDlg.hidden = false; document.documentElement.classList.add("pcd-on");
  const shell = document.querySelector(".shell"); if (shell) shell.inert = true;
  const f = pcDlg.querySelector("[data-autofocus]") || pcDlg.querySelector(".pcd-x"); if (f) f.focus({preventScroll: true});
}
/* ---------- on the page ---------- */
const renderDossier14 = renderDossier;
renderDossier = function (force) {
  const r = renderDossier14(force);
  const d = document.getElementById("dossier");
  if (d && !S.editing && !S.readOnly && !d.querySelector("#servant-form")) {
    const s = S.servants.find((v) => v.id === shownId());
    if (s) {
      const lv = d.querySelector('[data-action="bump"][data-f="level"]'), sec = lv && lv.closest(".d-sec");
      if (sec && !sec.querySelector(".ql")) sec.insertAdjacentHTML("beforeend", quickHTML(s));
      const x = traitDiff(s), trs = d.querySelector(".sp-info");
      if (x && trs && !trs.querySelector(".tr-one") && !trKeep().has(x.sig)) {
        const el = document.createElement("div"); el.className = "fill-one tr-one";
        el.innerHTML = `<p>Compared with ${RGN}'s data for <b>${esc(x.a.n)}</b>: ${diffLines(x).map((l) => `<span class="tr-l"><i>${esc(l[0])}</i> ${esc(l[1])}</span>`).join(" ")}</p><button type="button" class="btn sm primary" data-action="tr-one" data-id="${esc(s.id)}">Fix</button><button type="button" class="btn ghost sm" data-action="tr-keep" data-k="${esc(x.sig)}">Keep mine</button>`;
        const h = trs.querySelector(".sec-head"); if (h) h.insertAdjacentElement("afterend", el); else trs.prepend(el);
      }
    }
  }
  return r;
};
let introDone = false;
function maybeIntro() {
  if (introDone || S.dbState !== "ok" || !S.loaded.servants) return;
  introDone = true;
  if (lsGet(INTRO_KEY)) return;
  // someone who already has servants here knows the page
  if (S.servants.length || (S.parties || []).length) { lsSet(INTRO_KEY, "seen"); return; }
  setTimeout(() => { if (pcDlg.hidden && !S.servants.length && MG.step == null) mtStart(); }, 350);
}
const renderAll14 = renderAll;
renderAll = function () { renderAll14(); renderTraitNote(); maybeIntro(); syncNewsDot(); };

/* ---------- Home: what's new, the guide and starting fresh ---------- */
function homeNewsHTML() {
  const c = CHANGES[0];
  return `<section class="d-sec hm-block hm-b-news"><h3>What's new <small>${esc(c.v)} · ${esc(c.d)}</small></h3>
    <ul class="hn-list">${c.i.slice(0, 4).map((t) => `<li>${t}</li>`).join("")}</ul>
    <div class="hn-act"><button type="button" class="btn ghost sm" data-action="news">All updates</button><button type="button" class="btn ghost sm" data-action="tour">Guide</button>${S.readOnly ? "" : `<button type="button" class="btn ghost sm" data-action="sf-open">Start fresh…</button>`}</div></section>`;
}
const renderHome14 = renderHome;
renderHome = function () {
  renderHome14();
  const g = document.querySelector("#home .hm-grid");
  if (g && !g.querySelector(".hm-b-news")) g.insertAdjacentHTML("beforeend", homeNewsHTML());
};

/* ---------- pressing things ---------- */
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("[data-action]"); if (!b) return;
  const a = b.dataset.action;
  if (a === "news") { const m = document.getElementById("export-menu"); if (m) m.hidden = true; withPart("news", () => { v15Show("news"); newsSeen(); }); return; }
  if (a === "sf-open") { const m = document.getElementById("export-menu"); if (m) m.hidden = true; const w = document.getElementById("btn-export"); if (w) w.setAttribute("aria-expanded", "false"); v15Show("fresh"); return; }
  if (a === "sf-go") { const w = pcDlg.querySelector("[data-sf-word]"), p = pcDlg.querySelector("[data-sf-prefs]"); if (!w || w.value.trim().toUpperCase() !== SF_WORD) return; b.disabled = true; b.textContent = "Clearing…"; startFresh(!!(p && p.checked)); return; }
  if (a === "ql-lv") { const v = Number(b.dataset.v); if (v >= 1 && v <= 120) quickSet("lv", v); return; }
  if (a === "ql-sk") { quickSet("sk"); return; }
  if (a === "tr-open") { trSel = null; v15Show("traits"); return; }
  if (a === "tr-fixall") { fixMany(trCands()); return; }
  if (a === "tr-go") { fixMany(trCands().filter((x) => trSel && trSel.has(x.s.id))); return; }
  if (a === "tr-one") { const x = traitDiff(S.servants.find((v) => v.id === b.dataset.id)); if (x) fixMany([x]); return; }
  if (a === "tr-later") { lsSet(TRN_KEY, trCands().map((x) => x.sig).sort().join("~")); renderTraitNote(); return; }
  if (a === "tr-keep") {
    const k = trKeep(); k.add(b.dataset.k); lsSet(TRK_KEY, JSON.stringify(Array.from(k).slice(-400)));
    const one = b.closest(".tr-one"); if (one) one.remove();
    if (pcOpen && pcOpen.v15 === "traits") { pcOpen.keep = true; pcRenderDetail(); }
    renderTraitNote(); toast("Kept yours."); return;
  }
});
document.addEventListener("input", (e) => {
  const t = e.target; if (!t || !t.dataset || t.dataset.sfWord == null) return;
  const go = pcDlg.querySelector('[data-action="sf-go"]'); if (go) go.disabled = t.value.trim().toUpperCase() !== SF_WORD;
});
document.addEventListener("keydown", (e) => {
  const t = e.target; if (e.key !== "Enter" || !t || !t.dataset || t.dataset.sfWord == null) return;
  const go = pcDlg.querySelector('[data-action="sf-go"]'); if (go && !go.disabled) go.click();
});
document.addEventListener("change", (e) => {
  const t = e.target; if (!t || !t.dataset || t.dataset.trsel == null || !trSel) return;
  if (t.checked) trSel.add(t.dataset.trsel); else trSel.delete(t.dataset.trsel);
  const go = pcDlg.querySelector('[data-action="tr-go"]'), n = trSel.size;
  if (go) { go.disabled = !n; go.textContent = "Fix " + plural(n, "servant"); }
});
syncNewsDot();


