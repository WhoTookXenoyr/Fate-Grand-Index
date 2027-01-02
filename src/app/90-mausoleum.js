/* ================= 0.98.2: Azrael's Mausoleum, in the JP Chaldea =================
   Item 7 of the road to 1.0 (Noyr approved the plan on 2 Jan 2027). JP opened the Mausoleum on 2 Aug 2026: every month
   a Hell Trial (an old event's challenge quest, made harder) with 15 missions, which pay Hell's Blue Flame, and a shop
   that takes the Flames and restocks every three months. NA has none of it, so the page is only in the JP Chaldea.
   - The data is RG.data.HT (tools/fetch_hell_trials.py and tools/gen_atlas.py): trials, oldest first, each with its
     waves (an enemy's hp is one number per HP bar), rules, drops and missions; shop, a set per three months; items.
     The data job brings a new month; its English is ours (data/hell_trials_en.json), and until it's written the month
     shows Atlas Academy's Japanese and says so.
   - What you've done is kept in HT_KEY: m, the missions ticked; b, how many of each shop thing you bought; adj, what
     makes the Flames come out right when you type how many you have. It syncs like the other remembered things.
   - Flames = what the ticked missions paid - what the shop took + adj. The mission for clearing all the others ticks
     itself. */
const HT = RG.id === "jp" && RG.data && RG.data.HT && Array.isArray(RG.data.HT.trials) && RG.data.HT.trials.length ? RG.data.HT : null;
const HT_KEY = "spirit-origin-list:v1:mausoleum", HT_FLAME = 80, HT_AZRAEL = 474;
// the game's Extra Missions for the Hell Trials: this many missions cleared, over every month, pays a Holy Grail
// (missions 12072 and 12073 of master mission 10001 in Atlas Academy's JP data)
const HT_GRAILS = [90, 180];
if (HT && typeof EXTRA_KEYS !== "undefined") { EXTRA_KEYS.mausoleum = HT_KEY; EXTRA_BY_KEY.set(HT_KEY, "mausoleum"); }
const HTU = {t: 0, shop: 0, was: false};
let htRaw = null, htObj = {m: {}, b: {}, adj: 0};
function htState() {
  const r = lsGet(HT_KEY);
  if (r !== htRaw) {
    htRaw = r;
    let v = null; try { v = JSON.parse(r || "{}"); } catch (e) {}
    const o = (x) => x && typeof x === "object" && !Array.isArray(x) ? x : {};
    v = o(v); htObj = {m: o(v.m), b: o(v.b), adj: Math.round(num(v.adj)) || 0};
  }
  return htObj;
}
const htSave = () => { htRaw = JSON.stringify(htObj); lsSet(HT_KEY, htRaw); };

/* ---------- counting ---------- */
const htNow = () => window.__htNow || Date.now() / 1000; // (the tests set the clock)
const htAll = (m) => m.k === 1; // "clear every other mission"
const htDone = (t, m) => htAll(m) ? t.ms.length > 1 && t.ms.every((x) => htAll(x) || htState().m[x.id]) : !!htState().m[m.id];
const htCount = (t) => t.ms.filter((m) => htDone(t, m)).length;
const htPays = (m) => m.g.reduce((n, g) => n + (g[0] === HT_FLAME ? g[1] : 0), 0);
const htSum = (t, done) => t.ms.reduce((n, m) => n + (htDone(t, m) === done ? htPays(m) : 0), 0);
const htBought = (x) => Math.min(x.max, Math.max(0, Math.round(num(htState().b[x.id])) || 0));
const htCalc = () => HT.trials.reduce((n, t) => n + htSum(t, true), 0) - HT.shop.reduce((n, s) => n + s.list.reduce((k, x) => k + htBought(x) * x.c, 0), 0);
// (never under 0: what you bought before ticking the missions that paid for it evens out once they're ticked)
const htHave = () => Math.max(0, htCalc() + htState().adj);
// the trial that's open now, or -1 when this page's data doesn't have the month yet
const htOpen = () => HT.trials.findIndex((t) => t.from <= htNow() && htNow() < t.to);
const htShopOpen = () => HT.shop.findIndex((s) => s.from <= htNow() && htNow() < s.to);

/* ---------- who fits a mission ---------- */
// w: c classes, t a trait, a an attribute, m an alignment, n a name, np [card, kind], fx an effect of a skill or the NP
// (on: "foe" on enemies, "party" on everyone, "ally" on anyone of yours), any: one of these is enough
function htFits(a, w) {
  if (w.any) return w.any.some((x) => htFits(a, x));
  if (w.c && !w.c.includes(a.c)) return false;
  if (w.t && !(a.t || []).includes(w.t)) return false;
  if (w.a && a.a !== w.a) return false;
  if (w.m && !(a.m || []).includes(w.m)) return false;
  if (w.n && !a.n.includes(w.n)) return false;
  if (w.np && !(a.np && (!w.np[0] || a.np.cd === w.np[0]) && (!w.np[1] || a.np.tg === w.np[1]))) return false;
  if (w.fx) {
    const re = new RegExp(w.fx), all = (a.sk || []).flatMap((k) => k.e || []).concat(a.np ? (a.np.e || []).concat(a.np.oc || []) : []);
    return all.some((e) => {
      if (!re.test(e)) return false;
      const foe = /enem(y|ies)|^Remove all buffs$/i.test(e); // (Rule Breaker's line doesn't say whose)
      if (w.on === "foe") return foe;
      if (foe && w.on || /Decrease|Down\b|Demerit/i.test(e)) return false;
      return w.on !== "party" || /\b(allies|allies'|party)\b/i.test(e);
    });
  }
  return true;
}
const htWho = (w) => owned().filter((s) => { const a = atlasOf(s); return a && htFits(a, w); }).sort((x, y) => num(y.level) - num(x.level) || num(y.rarity) - num(x.rarity));

/* ---------- words and pictures ---------- */
const htImg = (p) => p ? "https://static.atlasacademy.io/" + p : "";
const htItem = (id) => HT.items[id] || ["Item " + id, ""];
const htIc = (id, n, cls) => `<span class="ht-it${cls ? " " + cls : ""}" title="${esc(htItem(id)[0])}"><img src="${esc(htImg(htItem(id)[1]))}" alt="${esc(htItem(id)[0])}" loading="lazy" decoding="async">${n != null ? `<b>×${fmt(n)}</b>` : ""}</span>`;
const htFl = (n) => `<span class="ht-fl"><img src="${esc(htImg(htItem(HT_FLAME)[1]))}" alt="Blue Flames" decoding="async">${fmt(n)}</span>`;
const htMonth = (t, long) => new Date((t.from + 9 * 3600) * 1000).toLocaleDateString("en-GB", {month: long ? "long" : "short", year: "numeric", timeZone: "UTC"});
const htWhen = (s) => new Date(s * 1000).toLocaleString("en-GB", {weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"});
function htLeft(to) { const h = Math.max(0, (to - htNow()) / 3600); return h >= 48 ? plural(Math.floor(h / 24), "day") + " left" : h >= 1 ? plural(Math.floor(h), "hour") + " left" : "less than an hour left"; }
const htTitle = (t) => t.t || t.jn;

/* ---------- the trial ---------- */
function htFoeHTML(f) {
  const sum = f.hp.reduce((a, b) => a + b, 0), cls = (c) => CLASS_LOGO[c] ? `<img class="ht-cl" src="${CLASS_LOGO[c]}" alt="${esc(c)}" title="${esc(c)}">` : "";
  const who = f.no ? `<button type="button" class="linkish" data-action="pc-open" data-no="${f.no}">${esc(f.sn)}</button>` : f.r !== "servant" && f.sn !== f.n ? esc(f.sn) : "";
  return `<li class="ht-foe"><img class="ht-face" src="${esc(htImg(f.f))}" alt="" loading="lazy" decoding="async">
    <div class="ht-fb"><b>${cls(f.c)}${esc(f.n)}</b><small>${[who, "Lv " + f.lv, esc(f.a), f.ct ? `NP every ${f.ct} turns` : ""].filter(Boolean).join(" · ")}</small>
      <div class="ht-hp" role="img" aria-label="${f.hp.length > 1 ? f.hp.length + " HP bars: " : "HP: "}${f.hp.map(fmt).join(", ")}">${f.hp.map((h) => `<i style="flex-grow:${h}"><span>${fmt(h)}</span></i>`).join("")}</div>
      ${f.hp.length > 1 ? `<small class="ht-sum">${fmt(sum)} HP in all</small>` : ""}
      ${f.forms ? `<small class="ht-forms">Then ${f.forms.map((x) => `${cls(x[1])}${esc(x[0])}`).join(", ")}</small>` : ""}</div></li>`;
}
// many small enemies (September has 20): one line per kind
function htWaveHTML(w, i, n) {
  const big = w.filter((f) => w.length < 9 || f.r !== "normal"), small = w.filter((f) => !big.includes(f)), kinds = new Map();
  small.forEach((f) => { const k = f.n.replace(/ [A-Z]$/, ""); kinds.set(k, (kinds.get(k) || []).concat(f)); });
  return `<div class="ht-wave">${n > 1 ? `<h4>Battle ${i + 1}</h4>` : ""}<ul class="ht-foes">${big.map(htFoeHTML).join("")}</ul>
    ${kinds.size ? `<ul class="ht-small" aria-label="Smaller enemies">${[...kinds].map(([k, l]) => `<li><img class="ht-face" src="${esc(htImg(l[0].f))}" alt="" loading="lazy" decoding="async"><span><b>${esc(k)} ×${l.length}</b><small>${esc(l[0].c)} · ${fmt(Math.min(...l.map((f) => f.hp[0])))} to ${fmt(Math.max(...l.map((f) => f.hp[0])))} HP</small></span></li>`).join("")}</ul>` : ""}</div>`;
}
function htTrialHTML(t) {
  const open = HT.trials.indexOf(t) === htOpen(), list = (h, l) => l && l.length ? `<h4>${h}</h4><ul class="ht-acts">${l.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "";
  return `<section class="d-sec ht-trial"><div class="ht-th"><h3>${esc(htTitle(t))}</h3>
      <p>${t.src ? `From <b>${esc(t.src)}</b>` : ""}${t.t ? " · " : ""}${t.t ? `<span lang="ja">${esc(t.jn)}</span>` : ""}</p>
      <p class="ht-dates">${open ? `<b class="ht-on">Open now</b> until ${esc(htWhen(t.to))}, ${htLeft(t.to)}` : `${t.from > htNow() ? "Opens" : "Was open"} ${esc(htWhen(t.from))}${t.from > htNow() ? "" : " to " + esc(htWhen(t.to))}`}</p></div>
    ${t.rules ? "" : `<p class="ht-ja">This month isn't in English yet, so its text is the game's Japanese.</p>`}
    <div class="ht-cols"><div><h4 class="ht-h">The enemies <small>${esc(t.lv)}</small></h4>${t.waves.map((w, i) => htWaveHTML(w, i, t.waves.length)).join("")}</div>
      <div><h4 class="ht-h">What to know</h4>
        ${t.rules ? `<dl class="ht-rules">${t.rules.map((r) => `<div><dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd></div>`).join("")}</dl>${list("What they do", t.acts)}` : `<p class="ht-hint" lang="ja">${esc(t.hint)}</p>`}
        ${list("Always", ["Costs " + t.ap + " AP. You can't continue after a defeat, but you can try as often as you like.", "One Grand Servant of your own and one from support can join, with the Grand Score on.", "No two of the same servant."])}
        <h4>The first clear gives</h4><div class="ht-drops">${t.gift.concat(t.drops).map((g) => htIc(g[0], g[1])).join("")}</div></div></div></section>`;
}
function htMissionHTML(t, m) {
  const on = htDone(t, m), auto = htAll(m), who = m.w ? htWho(m.w) : null;
  return `<li class="ht-m${on ? " on" : ""}"><label><input type="checkbox" data-ht-m="${m.id}"${on ? " checked" : ""}${auto || S.readOnly ? " disabled" : ""}><span${t.rules ? "" : ' lang="ja"'}>${esc(m.n)}${auto ? " <small>(ticks itself)</small>" : ""}</span></label>
    <span class="ht-pay">${m.g.slice().sort((a, b) => (b[0] === HT_FLAME) - (a[0] === HT_FLAME)).map((g) => htIc(g[0], g[1])).join("")}</span>
    ${who ? who.length ? `<details class="ht-who" data-k="${m.id}"><summary>${plural(who.length, "servant")} of yours ${who.length === 1 ? "fits" : "fit"}</summary><div>${who.slice(0, 24).map((s) => `<button type="button" data-action="ht-go" data-id="${esc(s.id)}" title="${esc(s.name)}" aria-label="Open ${esc(s.name)}">${iconHTML(s)}</button>`).join("")}${who.length > 24 ? `<small>and ${who.length - 24} more</small>` : ""}</div></details>` : owned().length ? `<p class="ht-none">Nobody on your list fits this one yet.</p>` : "" : ""}</li>`;
}
function htMissionsHTML(t) {
  const n = htCount(t), all = n === t.ms.length;
  return `<section class="d-sec ht-ms"><div class="sec-head"><h3>Missions <small>${n} of ${t.ms.length} · ${fmt(htSum(t, true))} of ${fmt(htSum(t, true) + htSum(t, false))} Flames</small></h3>
      ${S.readOnly ? "" : `<button type="button" class="btn ghost sm" data-action="ht-all" data-v="${all ? 0 : 1}">${all ? "Untick all" : "Tick all"}</button>`}</div>
    <p class="ht-note">A mission only counts when you also clear the quest.${t.to <= htNow() ? " This month is over, so tick what you did back then." : ""}</p>
    <ol class="ht-list">${t.ms.map((m) => htMissionHTML(t, m)).join("")}</ol></section>`;
}

/* ---------- the shop ---------- */
function htShopHTML() {
  const cur = htShopOpen(), i = Math.min(HTU.shop, HT.shop.length - 1), s = HT.shop[i]; if (!s) return "";
  const have = htHave(), left = s.list.reduce((n, x) => n + (x.max - htBought(x)) * x.c, 0), total = s.list.reduce((n, x) => n + x.max * x.c, 0);
  // what's still to come before this set goes: the missions left this month, and a month's worth for each month after it
  const ti = htOpen(), t = HT.trials[ti];
  let say = "";
  if (i === cur) {
    const month = t ? htSum(t, false) : 0, full = t ? htSum(t, false) + htSum(t, true) : 0, more = t ? Math.max(0, Math.round((s.to - t.to) / (30.4 * 86400))) : 0, come = month + more * full;
    say = !left ? "You've bought everything in this set." : have >= left ? `Everything left costs ${fmt(left)}, and you have enough for all of it.`
      : t ? `Everything left costs ${fmt(left)}. You have ${fmt(have)}, and ${fmt(come)} more can still come before it restocks, ` + (have + come >= left ? "so you can get it all." : `so you'd be ${fmt(left - have - come)} short. Pick what matters most; Flames you don't spend stay yours.`)
      : `Everything left costs ${fmt(left)}. You have ${fmt(have)}.`;
  } else say = `This set is over. Put in what you bought, and your Flames come out right.`;
  const tab = (x, j) => `<button type="button" data-action="ht-shop" data-i="${j}" aria-pressed="${j === i}">${esc(htMonth(x))}${j === cur ? " <small>now</small>" : ""}</button>`;
  return `<section class="d-sec ht-shop"><div class="sec-head"><h3>Blue Flame shop <small>${i === cur ? `restocks ${esc(htWhen(s.to))}` : `${fmt(total)} Flames in all`}</small></h3>
      ${HT.shop.length > 1 ? `<div class="seg" role="group" aria-label="Which three months">${HT.shop.map(tab).join("")}</div>` : ""}</div>
    <p class="ht-note">${esc(say)}</p>
    <ul class="ht-goods">${s.list.map((x) => { const b = htBought(x), out = b >= x.max, n = htItem(x.to)[0];
      return `<li class="${out ? "out" : have >= x.c ? "can" : ""}">${htIc(x.to, null, "lg")}<span class="ht-gn"><b>${esc(n)}</b><small>${htFl(x.c)} each</small></span>
        <span class="ht-step" role="group" aria-label="${esc(n)}: bought"><button type="button" data-action="ht-buy" data-id="${x.id}" data-v="-1" aria-label="One fewer ${esc(n)}"${!b || S.readOnly ? " disabled" : ""}>−</button><b>${b}/${x.max}</b><button type="button" data-action="ht-buy" data-id="${x.id}" data-v="1" aria-label="Bought one ${esc(n)}"${out || S.readOnly ? " disabled" : ""}>+</button></span></li>`; }).join("")}</ul></section>`;
}

/* ---------- the page ---------- */
function htPageHTML() {
  const open = htOpen(), t = HT.trials[HTU.t], a = ATLAS_S.find((x) => x.no === HT_AZRAEL), n = HT.trials.reduce((k, x) => k + htCount(x), 0), goal = HT_GRAILS.find((g) => n < g);
  const last = HT.trials[HT.trials.length - 1];
  return `<section class="ht-hero">${a && a.im && a.im[0] ? `<img class="ht-az" src="${esc(aimg(a.im[0]))}" alt="" decoding="async">` : ""}<div>
      <h2>Azrael's Mausoleum</h2>
      <p>Every month brings a new Hell Trial: one hard quest and 15 missions. The missions pay Hell's Blue Flame, and the shop takes it. It opens once you've cleared The Beginning of After Time.</p>
      <dl class="ht-stats"><div><dt><label for="ht-have">Blue Flames you have</label></dt><dd><img src="${esc(htImg(htItem(HT_FLAME)[1]))}" alt="" decoding="async">${S.readOnly ? `<b>${fmt(htHave())}</b>` : `<input id="ht-have" type="text" inputmode="numeric" autocomplete="off" value="${fmt(htHave())}">`}</dd></div>
        ${open >= 0 ? `<div><dt>This month</dt><dd><b>${htCount(HT.trials[open])}</b> of ${HT.trials[open].ms.length} missions</dd></div><div><dt>Next trial</dt><dd><b>${htLeft(HT.trials[open].to).replace(/ left$/, "")}</b></dd></div>` : ""}
        <div><dt>${goal ? `Holy Grail at ${goal} missions` : "Both Holy Grails"}</dt><dd><b>${n}</b>${goal ? ` of ${goal} so far` : " missions, so they're yours"}</dd></div></dl></div></section>
    ${open < 0 && last.to <= htNow() ? `<p class="ht-ja" role="status">${esc(htMonth({from: Math.max(last.to, htNow() - 9 * 3600)}, true))}'s trial isn't on this page yet. It comes with the next game data update.</p>` : ""}
    <div class="ht-months" role="group" aria-label="Which month">${HT.trials.map((x, i) => { const c = htCount(x); return `<button type="button" data-action="ht-t" data-i="${i}" aria-pressed="${i === HTU.t}"><b>${esc(htMonth(x))}</b><span>${esc(htTitle(x))}</span><small>${i === open ? "Now · " : ""}${c === x.ms.length ? "All done" : `${c}/${x.ms.length}`}</small></button>`; }).reverse().join("")}</div>
    ${htTrialHTML(t)}${htMissionsHTML(t)}${htShopHTML()}
    <p class="ht-foot">The trials, missions and shop come from <a href="https://apps.atlasacademy.io/db/JP/war/1007" target="_blank" rel="noopener">Atlas Academy's JP data</a>. The Mausoleum isn't on NA, so the English is ours and the names may change once NA gets it. What you tick syncs with your account.</p>`;
}
function htRender() {
  const box = document.getElementById("mausoleum"); if (!box || !HT) return;
  const a = document.activeElement, inp = a && box.contains(a) ? a : null;
  const keep = !inp ? "" : inp.id ? "#" + inp.id : inp.dataset.htM ? `[data-ht-m="${inp.dataset.htM}"]` : inp.dataset.action ? `[data-action="${inp.dataset.action}"]` + ["i", "id"].map((k) => inp.dataset[k] != null ? `[data-${k}="${CSS.escape(inp.dataset[k])}"]` : "").join("") + (inp.dataset.action === "ht-buy" ? `[data-v="${inp.dataset.v}"]` : "") : "";
  const who = [...box.querySelectorAll(".ht-who[open]")].map((d) => d.dataset.k), row = box.querySelector(".ht-months"), x = row ? row.scrollLeft : 0;
  box.innerHTML = htPageHTML();
  who.forEach((k) => { const d = box.querySelector(`.ht-who[data-k="${k}"]`); if (d) d.open = true; });
  const r2 = box.querySelector(".ht-months"); if (r2) r2.scrollLeft = x;
  if (keep) { const el = box.querySelector(keep); if (el) el.focus({preventScroll: true}); }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("#mausoleum [data-action]"); if (!b || !HT) return;
  const a = b.dataset.action;
  if (a === "ht-t") { HTU.t = Number(b.dataset.i); htRender(); return; }
  if (a === "ht-shop") { HTU.shop = Number(b.dataset.i); htRender(); return; }
  if (a === "ht-go") { const t = document.getElementById("tab-servants"); if (t) t.click(); S.selected = b.dataset.id; S.lastSel = S.selected; renderList(); renderDossier(); return; }
  if (S.readOnly) return;
  if (a === "ht-all") {
    const t = HT.trials[HTU.t], o = htState(), was = JSON.stringify(o.m);
    t.ms.forEach((m) => { if (htAll(m)) return; if (b.dataset.v === "1") o.m[m.id] = 1; else delete o.m[m.id]; });
    htSave(); htRender();
    toastAction(b.dataset.v === "1" ? "All of " + htMonth(t, true) + "'s missions are ticked." : htMonth(t, true) + "'s missions are unticked.", "Undo", () => { htState().m = JSON.parse(was); htSave(); htRender(); });
    return;
  }
  if (a === "ht-buy") {
    const x = HT.shop.flatMap((s) => s.list).find((y) => y.id === Number(b.dataset.id)); if (!x) return;
    const o = htState(), n = Math.min(x.max, Math.max(0, htBought(x) + Number(b.dataset.v)));
    if (n) o.b[x.id] = n; else delete o.b[x.id];
    htSave(); htRender();
  }
});
document.addEventListener("change", (e) => {
  const t = e.target; if (!HT || !t || !t.closest || !t.closest("#mausoleum") || S.readOnly) return;
  const o = htState();
  if (t.dataset.htM) { if (t.checked) o.m[t.dataset.htM] = 1; else delete o.m[t.dataset.htM]; htSave(); htRender(); return; }
  if (t.id === "ht-have") { o.adj = Number(t.value.replace(/[^\d]/g, "").slice(0, 6) || 0) - htCalc(); htSave(); htRender(); }
});

/* ---------- in the menu, before Class Score; only in the JP Chaldea ---------- */
if (HT) {
  HTU.t = htOpen() >= 0 ? htOpen() : HT.trials.length - 1;
  HTU.shop = htShopOpen() >= 0 ? htShopOpen() : Math.max(0, HT.shop.length - 1);
  TABS.push("mausoleum");
  UI_IC.mausoleum = '<path d="M4 20.5h16M6 20.5v-9M18 20.5v-9M4.5 11.5h15L12 5.5z"/><path d="M12 19.5c-1.9 0-3-1.2-3-2.7 0-1.9 2-2.5 2.4-4.3 1.9.9 3.6 2.5 3.6 4.4 0 1.5-1.1 2.6-3 2.6z"/>';
  const nav = document.querySelector("nav.tabs"), before = document.getElementById("tab-materials") || document.getElementById("tab-classscore"), b = document.createElement("button");
  b.className = "tab"; b.setAttribute("role", "tab"); b.id = "tab-mausoleum"; b.dataset.action = "tab"; b.dataset.tab = "mausoleum"; b.setAttribute("aria-selected", "false");
  b.innerHTML = `<i class="tab-ic">${uiIcon("mausoleum")}</i><span class="tab-t">Mausoleum</span>`; b.title = "Azrael's Mausoleum";
  const navIn = before ? before.parentNode : nav; if (navIn) navIn.insertBefore(b, before || null);
  const sec = document.createElement("section");
  sec.id = "view-mausoleum"; sec.setAttribute("aria-labelledby", "tab-mausoleum"); sec.hidden = true; sec.innerHTML = `<div id="mausoleum" class="ht"></div>`;
  const at = document.getElementById("view-materials") || document.getElementById("view-battle"); if (at) at.before(sec); else document.querySelector(".shell").appendChild(sec);
  if ((location.hash || "").slice(1) === "mausoleum") S.tab = "mausoleum";
  if (typeof FOOT_TABS !== "undefined") {
    const i = FOOT_TABS.findIndex((x) => x[0] === "materials"); FOOT_TABS.splice(i >= 0 ? i : FOOT_TABS.length, 0, ["mausoleum", "Mausoleum"]);
    try { if (typeof foot !== "undefined" && foot) { foot.innerHTML = footHTML(); renderFoot(); } } catch (e) {}
  }
  if (typeof MT_TIPS !== "undefined") MT_TIPS.mausoleum = "A new Hell Trial waits here every month. Tick the missions you clear, and I'll keep count of your Blue Flames, Senpai.";
  const renderAll90 = renderAll;
  renderAll = function () { const r = renderAll90.apply(this, arguments); try { if (S.tab === "mausoleum") htRender(); } catch (e) { console.error(e); } return r; };
  const renderChrome90 = renderChrome;
  renderChrome = function () { const r = renderChrome90.apply(this, arguments); try { const on = S.tab === "mausoleum"; if (on && !HTU.was) htRender(); HTU.was = on; } catch (e) { console.error(e); } return r; };
  // (ticked on another device: shown when it arrives)
  if (typeof syncApply === "function") {
    const syncApply90 = syncApply;
    syncApply = function (d) { const r = syncApply90.apply(this, arguments); if (r === "extras" && d && d.id === "mausoleum" && S.tab === "mausoleum") setTimeout(htRender, 0); return r; };
  }
}
// for the tests
window.__fgiMausoleum = {on: () => !!HT, have: () => htHave(), state: () => JSON.parse(JSON.stringify(htState())), fits: (w) => ATLAS_S.filter((a) => htFits(a, w)).map((a) => a.n), render: () => htRender(),
  data: () => HT && {trials: HT.trials.map((t) => ({n: htTitle(t), ms: t.ms.length, pays: htSum(t, true) + htSum(t, false)})), shop: HT.shop.map((s) => s.list.reduce((n, x) => n + x.c * x.max, 0))}};
