/* ================= 0.92.0-beta: Mash's tutorial =================
   Noyr (30 Dec 2026): "completely upgrading the tutorial", with Mash as the guide (Space Ereshkigal is a spoiler), after a
   concept to click through. It replaces the five windows of text from v15:
   - The tour, for an empty list only: a first servant, their level and skills, one summon that is a ★4 servant for sure (the
     game's own first one is), and where the list is kept. It happens on the real pages: Mash stands in a dock at the bottom,
     nothing is blocked, and what to press gets a ring (.msh-hot). Someone who already has a list signs in or imports it.
   - After it Mash explains each page once, the first time it's opened (MT_TIPS). Ask Mash says it again. Settings turns the
     tips on and off; they start off for everyone who knew the site before.
   - Keep Mash spoiler-free: the hoodie and glasses (figure 98001000), no story. Mash asks one plain question at a time.
   MASH_KEY = {step, me, old, tips, seen}: a reload goes on where it was. Both Chaldeas share it, like the old guide's key. */
const MASH_KEY = "spirit-origin-list:v1:mash";
const MASH_PIC = {calm: "@@asset:mash-calm.webp@@", talk: "@@asset:mash-talk.webp@@", curious: "@@asset:mash-curious.webp@@", smile: "@@asset:mash-smile.webp@@", happy: "@@asset:mash-happy.webp@@"};
const MT_FIRST = [2, 11, 17, 31, 59, 51]; // Altria, Emiya, Cú Chulainn, Medea, Jeanne d'Arc, Sakata Kintoki: six classes, no surprises
const MT_FOURS = [10, 14, 30, 46];        // Chevalier d'Eon, Atalante, Martha, Carmilla
const MT_TAB = ["home", "past", "servants", "summon", "home"];
const MT_TIPS = {
  home: "This is Home. It sums up your roster, shows what's on in the game right now, and suggests what to upgrade next.",
  servants: "Everyone you've added lives here. Open a servant to change their level, skills or artwork. You can even make a servant of your own, in the Workshop.",
  story: "This follows the main story. Tell it which chapter you've reached, and it can suggest who to bring.",
  summon: "You can try a banner here with the real rates. No Saint Quartz is harmed, Senpai.",
  parties: "Build a team here and see its total HP and ATK. There's a slot for a friend's support too.",
  battle: "A practice fight for your own team. Nothing here changes your list, so please experiment!",
  ranking: "This puts your servants in order. You can also sort them into tiers yourself.",
  versus: "Pick two or three servants, and I'll put their numbers side by side.",
  mystic: "Your own uniforms, Senpai! All of them, with their three skills.",
  codes: "Small engravings for your servants' cards. This page lists every one and what it does, and counts the ones you have.",
  materials: "Write down the materials you have, and other pages can tell you what's still missing.",
  classscore: "This plans the Class Score grid and counts what each square costs.",
  past: "The full archive: every servant and Craft Essence. This is where you find the rest of your roster.",
  packs: "Card packs to open and collect, and to trade with other Masters. You need an account for this one.",
  friends: "Add a friend with their friend code to see their roster and borrow their supports.",
  settings: "You can change how the site looks here, switch between NA and JP, and save a backup of your list."
};
const MG = Object.assign({step: null, me: "", old: false, tips: false, seen: []}, (() => { try { return JSON.parse(lsGet(MASH_KEY) || "{}") || {}; } catch (e) { return {}; } })());
if (!Array.isArray(MG.seen)) MG.seen = [];
let mtTip = "", mtGot = null, mtBusy = false, mtDrawn = "";
const mtSave = () => lsSet(MASH_KEY, JSON.stringify({step: MG.step, me: MG.me, old: MG.old, tips: MG.tips, seen: MG.seen}));
const mtMe = () => S.servants.find((s) => s.id === MG.me && !s.wish);
const mtOff = () => S.readOnly || VIEWING();

const mtEl = document.createElement("div");
mtEl.id = "mash"; mtEl.className = "msh"; mtEl.hidden = true;
mtEl.innerHTML = `<img class="msh-pic" alt="" width="360" height="610"><section class="msh-box" tabindex="-1" aria-label="Mash"><h2>Mash</h2><div class="msh-dots" aria-hidden="true"></div><p class="msh-say" aria-live="polite"></p><div class="msh-acts"></div></section>`;
const mtAsk = document.createElement("button");
mtAsk.type = "button"; mtAsk.className = "msh-ask"; mtAsk.hidden = true; mtAsk.dataset.action = "msh-ask"; mtAsk.innerHTML = `<i class="msh-face" aria-hidden="true"><img src="${MASH_PIC.smile}" alt=""></i><span>Ask Mash</span>`; mtAsk.setAttribute("aria-label", "Ask Mash");
document.body.append(mtEl, mtAsk);

// not where the tour is: another page, or (step 2) another servant's page or none
const mtAway = () => S.tab !== MT_TAB[MG.step] || (MG.step === 2 && (isWide() ? shownId() : S.selected) !== MG.me);

/* ---------- what Mash says: [face, words, [[label, action, primary]]] ---------- */
function mtLine() {
  const skip = ["Skip", "skip"], s = mtMe();
  if (MG.step === 0) return S.servants.length
    ? ["smile", "Good to see you again, Senpai. Shall I explain each page when you open it?", [["Yes, please", "tips", 1], ["No, thank you", "quiet"]]]
    : ["smile", "Welcome to Fate/Grand Index! I'm Mash Kyrielight, and I'll show you around. Is this your first time here, Senpai?", [["Yes, show me around", "pick", 1], ["I already have a list", "old"], ["Just let me look", "skip"]]];
  if (MG.step == null) return mtTip ? [mtTip === "home" || mtTip === "summon" ? "smile" : "talk", MT_TIPS[mtTip], [["Got it", "ok", 1], ["No more tips", "quiet"]]] : null;
  if (mtAway()) return ["curious", "Feel free to look around, Senpai. I'll wait right here.", [["Back to the tour", "back", 1], skip]];
  if (MG.step === 1) return ["talk", "Let's start with someone you have in the game. Who should we add first? Your favourite is a perfectly good reason.", [skip]];
  if (MG.step === 2) {
    const n = s ? nmText(s) : "";
    if (mtHot() === "ql-lv") return ["happy", n + " is on your list, and the page takes on their colours. Now press Max level, and watch HP and ATK.", [["Leave the level", "summon"], skip]];
    if (mtHot() === "ql-sk") return ["talk", "HP and ATK follow the level by themselves. Skills work the same way: one press sets all three.", [["Leave the skills", "summon"], skip]];
    return ["smile", "All set! You can change any of this later, one level at a time if you like.", [["Next: a summon", "summon", 1], skip]];
  }
  if (MG.step === 3) return mtGot
    ? ["happy", `It's ${mtGot.n}! From now on the simulator uses the game's real rates. Shall I add them to your list?`, [["Add to my list", "keep", 1], ["Not now", "safe"]]]
    : ["curious", "Now the exciting part. Press Summon! Just like in the game, your first one is a ★4 servant for sure.", [skip]];
  if (MG.old) return ["smile", "Welcome back, then! How would you like to bring your servants in?", (HOSTED && API.on ? [["Sign in", "signin", 1]] : []).concat([["Import a file", "import", HOSTED && API.on ? 0 : 1], ["Go back", "start"]])];
  if (HOSTED && API.on && API.user) return ["smile", "You're signed in, so your list also syncs to your account. Your other devices will have it too.", [["Wonderful", "end", 1]]];
  if (HOSTED && API.on) return ["calm", "One last thing, Senpai: where should I keep your list? With an account it also syncs to your other devices. Without one it stays in this browser. You can still sign in later.", [["Sign in or make an account", "signin", 1], ["Keep it in this browser", "end"]]];
  return ["calm", "One last thing, Senpai. Your list stays in this browser, so please make a backup with Export now and then.", [["I will", "end", 1]]];
}
// the thing to press on a servant's page, while there's still something to do there
function mtHot() {
  const s = mtMe(); if (!s) return "";
  if ((num(s.level) || 0) < (CAPS[num(s.rarity)] || 0)) return "ql-lv";
  return Array.isArray(s.skills) && s.skills.every((v) => num(v) >= 10) ? "" : "ql-sk";
}
function mtSpot() {
  document.querySelectorAll(".msh-hot").forEach((e) => e.classList.remove("msh-hot"));
  if (MG.step == null || mtEl.hidden || mtAway()) return;
  const e = MG.step === 2 && mtHot() ? document.querySelector(`#dossier [data-action="${mtHot()}"]`) : MG.step === 3 && !mtGot ? document.querySelector(".msh-rite .msh-card") : null;
  if (!e) return;
  e.classList.add("msh-hot");
  const k = MG.step + mtHot(); if (mtSpot.k !== k) { mtSpot.k = k; setTimeout(() => { const h = document.querySelector(".msh-hot"); if (h && mtSpot.k === k) h.scrollIntoView({block: "nearest", behavior: RM.matches ? "auto" : "smooth"}); }, MG.step === 2 && mtHot() === "ql-lv" ? 1300 : 60); } // (their page and its colours are seen first)
}
function mtDraw() {
  // (a servant list that arrived while Mash asked how to bring it in: signed in, or imported)
  if (MG.step === 4 && MG.old && S.servants.length) { mtEnd(); return; }
  // (a servant added from the archive itself, not from Mash's six)
  if (MG.step === 1) { const s = S.servants.find((x) => !x.wish); if (s) { MG.step = 2; MG.me = s.id; mtSave(); } }
  if (MG.step === 2 && !mtMe()) { MG.step = 1; mtSave(); }
  const l = mtOff() ? null : mtLine(), root = document.documentElement;
  mtEl.hidden = !l; root.classList.toggle("msh-on", !!l);
  mtAsk.hidden = !!l || mtOff() || !MG.tips || !MT_TIPS[S.tab];
  document.querySelectorAll("nav.tabs .tab").forEach((t) => t.classList.toggle("msh-new", MG.tips && MG.step == null && t.dataset.tab !== S.tab && !!MT_TIPS[t.dataset.tab] && !MG.seen.includes(t.dataset.tab)));
  document.querySelectorAll('#view-settings [data-action="msh-tips"]').forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.v === "1") === !!MG.tips)));
  if (l) {
    const k = JSON.stringify(l);
    if (k !== mtDrawn) {
      const had = mtEl.contains(document.activeElement);
      mtEl.querySelector(".msh-pic").src = MASH_PIC[l[0]];
      mtEl.querySelector(".msh-say").textContent = l[1];
      mtEl.querySelector(".msh-acts").innerHTML = l[2].map(([t, a, p]) => `<button type="button" class="btn ${p ? "primary" : "ghost"}" data-action="msh-go" data-v="${a}">${esc(t)}</button>`).join("");
      mtEl.querySelector(".msh-dots").innerHTML = MG.step > 0 && !MG.old ? [1, 2, 3, 4].map((i) => `<i${i <= MG.step ? ` class="on"` : ""}></i>`).join("") : "";
      if (had) (mtEl.querySelector(".msh-acts .primary") || mtEl.querySelector(".msh-box")).focus({preventScroll: true});
    }
    mtDrawn = k;
    root.style.setProperty("--msh-h", mtEl.querySelector(".msh-box").offsetHeight + 28 + "px");
  } else mtDrawn = "";
  mtSpot();
}
// a page opened: its line, the first time
let mtTab = "";
function mtSync() {
  if (S.tab !== mtTab) {
    mtTab = S.tab; mtTip = "";
    if (MG.step == null && MG.tips && !mtOff() && MT_TIPS[S.tab] && !MG.seen.includes(S.tab)) { mtTip = S.tab; MG.seen.push(S.tab); mtSave(); }
  }
  mtDraw();
}

/* ---------- the steps ---------- */
function mtTo(tab) {
  if (S.editing) { dropFormArt(); S.editing = null; }
  if (S.tab === tab) return;
  S.tab = tab; if (tab !== "servants" && S.selected && !isWide()) { S.selected = null; renderList(); renderDossier(); }
  renderChrome(); syncPageTheme();
}
function mtStep(n, more) {
  Object.assign(MG, {step: n}, more || {}); if (n !== 3) mtGot = null; mtTip = ""; mtSave();
  if (n === 2 && mtMe()) { if (S.tab !== "servants" || S.selected !== MG.me) goServant(MG.me); } else mtTo(MT_TAB[n]);
  renderPast(); renderSummon(); renderHome(); window.scrollTo({top: 0}); mtSync();
}
function mtStart() { if (mtOff()) return; if (!pcDlg.hidden) pcClose(); mtStep(0, {old: false, me: ""}); const b = mtEl.querySelector(".msh-acts .btn"); if (b) b.focus({preventScroll: true}); }
// the tour is over, or skipped: from here Mash only speaks on a page's first visit
function mtEnd(quiet) {
  lsSet(INTRO_KEY, "seen"); mtGot = null; mtTip = "";
  Object.assign(MG, {step: null, me: "", old: false, tips: !quiet, seen: []}); mtTab = ""; mtSave();
  renderPast(); renderSummon(); mtSync();
}
// straight onto the list at Lv 1, like pcSummon but without its ceremony: the tour has a summon of its own
async function mtAdd(no) {
  const x = ATLAS_BY_NO.get(no); if (!x || S.readOnly) return null;
  const have = mineMap().get(no); if (have) return have;
  const o = atlasToServant(x); delete o.wish;
  Object.assign(o, {level: 1, npLevel: 1, skills: [1, "Locked", "Locked"], hp: x.hp[0], atk: x.atk[0], fouHp: 0, fouAtk: 0});
  o.id = slug(x.n, S.servants); o.order = nextOrder(S.servants);
  if (!(await writeDoc("servants", o))) return null;
  if (!S.servants.some((v) => v.id === o.id)) S.servants.push(o);
  mineCache = null; return o;
}
async function mtRoll() {
  if (mtBusy || mtGot || MG.step !== 3) return;
  const pool = MT_FOURS.map((n) => ATLAS_BY_NO.get(n)).filter((x) => x && !mineMap().get(x.no)); if (!pool.length) { mtStep(4); return; }
  mtBusy = true;
  try {
    const x = pool[Math.floor(Math.random() * pool.length)];
    if (SM.anim !== false) await playSummon(atlasToServant(x));
    if (MG.step === 3) { mtGot = x; renderSummon(); mtSync(); }
  } finally { mtBusy = false; }
}
async function mtDo(v) {
  if (v === "pick") mtStep(1);
  else if (v === "old") mtStep(4, {old: true});
  else if (v === "start") mtStep(0, {old: false});
  else if (v === "skip" || v === "end" || v === "tips") { const home = v !== "skip"; mtEnd(); if (home) { mtTo("home"); renderHome(); window.scrollTo({top: 0}); } }
  else if (v === "quiet") mtEnd(true);
  else if (v === "ok") { mtTip = ""; mtDraw(); }
  else if (v === "back") mtStep(MG.step);
  else if (v === "summon") mtStep(3);
  else if (v === "safe") mtStep(4, {old: false});
  else if (v === "keep") { if (mtBusy || !mtGot) return; mtBusy = true; try { const o = await mtAdd(mtGot.no); if (o) { toast(nmText(o) + " joined your roster!"); renderAll(); mtStep(4, {old: false}); } } finally { mtBusy = false; } }
  else if (v === "import") { const f = document.getElementById("f-import"); if (f) f.click(); }
  else if (v === "signin") { acctOpen("signin"); ACCT.after = () => { if (API.user && MG.step === 4 && !MG.old) mtDo("end"); else mtSync(); }; }
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest && e.target.closest("[data-action]"); if (!b) return;
  const a = b.dataset.action;
  if (a === "tour") { mtStart(); return; }
  if (a === "msh-go") { mtDo(b.dataset.v); return; }
  if (a === "msh-ask") { mtTip = S.tab; mtDraw(); const f = mtEl.querySelector(".msh-acts .btn"); if (f) f.focus({preventScroll: true}); return; }
  if (a === "msh-roll") { mtRoll(); return; }
  if (a === "msh-tips") { if (b.dataset.v === "1") { MG.tips = true; MG.seen = [S.tab]; } else MG.tips = false; mtSave(); mtDraw(); return; }
  if (a === "msh-first") { if (mtBusy) return; mtBusy = true; try { const o = await mtAdd(Number(b.dataset.no)); if (o) { MG.step = 2; MG.me = o.id; renderAll(); mtStep(2); } } finally { mtBusy = false; } }
});

/* ---------- on the pages ---------- */
const mtFace = (x) => esc(aimg((x.im || [])[0] || ""));
const renderPast87 = renderPast;
renderPast = function () {
  const r = renderPast87.apply(this, arguments), el = document.getElementById("past");
  if (MG.step === 1 && S.tab === "past" && el && S.dbState === "ok" && !mtOff()) {
    const l = MT_FIRST.map((n) => ATLAS_BY_NO.get(n)).filter(Boolean);
    el.insertAdjacentHTML("afterbegin", `<section class="d-sec msh-first" aria-labelledby="msh-first-h"><h3 id="msh-first-h">Your first servant</h3><p class="muted">Pick one of these six, or search for anyone below, open them and press Summon to roster.</p>
      <div class="msh-six">${l.map((x) => `<button type="button" class="msh-sv" data-action="msh-first" data-no="${x.no}"><span class="msh-im">${CLASS_LOGO[x.c] ? `<img class="msh-lg" src="${CLASS_LOGO[x.c]}" alt="">` : ""}<img class="msh-art" src="${mtFace(x)}" alt=""></span><b>${esc(x.n)}</b><small>${esc(x.c)}</small></button>`).join("")}</div></section>`);
    el.querySelectorAll(".msh-art").forEach((i) => i.addEventListener("error", () => i.remove(), {once: true}));
  }
  return r;
};
const renderSummon87 = renderSummon;
renderSummon = function () {
  const r = renderSummon87.apply(this, arguments), el = document.getElementById("summoning");
  if (MG.step === 3 && S.tab === "summon" && el && S.dbState === "ok" && !mtOff()) {
    const x = mtGot;
    el.insertAdjacentHTML("afterbegin", `<section class="d-sec msh-rite" aria-label="Your first summon"><div class="msh-card${x ? " up" : ""}"><img src="${CARD_BACK}" alt="">${x ? `<img class="msh-art" src="${mtFace(x)}" alt="">` : ""}</div>
      <div><h3>${x ? esc(x.n) : "Your first summon"}</h3><p class="muted">${x ? "★★★★ " + esc(x.c) : "It costs nothing, and it doesn't count on the banner below."}</p>${x ? "" : `<button type="button" class="btn primary" data-action="msh-roll">Summon</button>`}</div></section>`);
    const i = el.querySelector(".msh-rite .msh-art"); if (i) i.addEventListener("error", () => i.remove(), {once: true});
  }
  return r;
};
const renderDossier87 = renderDossier;
renderDossier = function () { const r = renderDossier87.apply(this, arguments); if (MG.step === 2) mtDraw(); return r; };
const renderChrome87 = renderChrome;
renderChrome = function () { const r = renderChrome87.apply(this, arguments); mtSync(); return r; };
const renderAll87 = renderAll;
renderAll = function () { const r = renderAll87.apply(this, arguments); if (S.dbState === "ok" && S.loaded.servants) mtSync(); return r; };
const acctPaint87 = acctPaint;
acctPaint = function () { const r = acctPaint87.apply(this, arguments); if (MG.step === 4) mtDraw(); return r; };
// Settings: under Help, beside the guide's button
(() => {
  const g = document.querySelector("#view-settings .set-guide"); if (!g) return;
  g.insertAdjacentHTML("afterend", `<div class="set-row set-mash"><div class="set-l"><b>Mash's tips</b><small>Mash explains a page the first time you open it.</small></div><div class="set-c" data-set="mash"><div class="seg set-seg" role="group" aria-label="Mash's tips"><button type="button" data-action="msh-tips" data-v="1">On</button><button type="button" data-action="msh-tips" data-v="0">Off</button></div></div></div>`);
})();
window.addEventListener("resize", () => { if (!mtEl.hidden) document.documentElement.style.setProperty("--msh-h", mtEl.querySelector(".msh-box").offsetHeight + 28 + "px"); });
window.__fgiMash = {get: () => Object.assign({tip: mtTip, got: mtGot && mtGot.no}, MG), tips: MT_TIPS}; // for the tests
