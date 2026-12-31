/* Fate/Grand Librorum: the story reader.
   Plays a scene script from Atlas Academy the way the game does. parse() turns the script into a list of steps, and the
   player walks through it: stage.js draws the pictures, and this file does the names, typed text, choices, music and
   sounds. The same steps make the plain-text view and the log. Tags we don't know are skipped, so an unknown effect
   never stops a scene. */
(() => {
"use strict";
const G = window.FGL_STAGE, num = G.num, API = "https://api.atlasacademy.io";
// what the reader can change while reading, and what it starts with
const START = {sound: true, vol: 55, bgm: 100, se: 100, vo: 100, speed: 48, size: 100, lead: 100, glass: 100, calm: false, zoom: 100, small: 75, fx: "more", help: true, ways: {}};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
// [a b "c d"] into words
const words = (s) => (s.match(/"[^"]*"|\S+/g) || []).map((w) => w.replace(/^"|"$/g, ""));

/* a line of talk, with its tags, into pieces: {t: text, c: colour, s: size} | {br} | {dash: n} | {ruby} | {cmd} */
function pieces(src, o) {
  const out = []; let color = "", size = "", i = 0;
  const add = (t) => { if (t) out.push({t: t, c: color, s: size}); };
  while (i < src.length) {
    const a = src.indexOf("[", i);
    if (a < 0) { add(src.slice(i)); break; }
    add(src.slice(i, a));
    let d = 0, b = a; for (; b < src.length; b++) { if (src[b] === "[") d++; else if (src[b] === "]" && --d === 0) break; }
    const tag = src.slice(a + 1, b); i = b + 1;
    let m;
    if (/^(r|sr|csr|lr)$/.test(tag)) out.push({br: tag});
    else if ((m = /^&([^:]*):([\s\S]*)$/.exec(tag))) pieces(o.female ? m[2] : m[1], o).forEach((p) => out.push(p.t != null ? {t: p.t, c: p.c || color, s: size} : p));
    else if ((m = /^#([^:]*):?([\s\S]*)$/.exec(tag))) out.push({ruby: m[2], t: m[1], c: color, s: size});
    else if (tag === "%1") add(o.name);
    else if (/^[0-9a-f]{6}$/i.test(tag)) color = "#" + tag;
    else if (tag === "-") { color = ""; }
    else if ((m = /^line\s+(\d+)/.exec(tag))) out.push({dash: +m[1], c: color});
    else if ((m = /^f\s+(\S+)/.exec(tag))) size = m[1] === "-" ? "" : m[1];
    else if ((m = /^servantName\s+[^:]*:([^:]*):?/.exec(tag))) add(m[1]);
    else if ((m = /^image\s+(\S+)/.exec(tag))) out.push({pic: m[1]}); // a word drawn as a picture
    else if (/^[a-z]/i.test(tag)) out.push({cmd: words(tag)});
  }
  return out;
}
const plain = (ps) => ps.map((p) => p.br ? " " : p.dash ? "\u2014" : p.pic ? "\u2026" : p.t || "").join("").replace(/\s+/g, " ").trim();

function parse(src, o) {
  const steps = [], lines = src.replace(/\r/g, "").replace(/^\ufeff/, "").split("\n");
  let i = 0;
  if (/^＄/.test(lines[0] || "")) i = 1;
  const block = (stop) => {
    const out = []; let only = "";
    while (i < lines.length) {
      const l = lines[i].trim();
      if (stop && stop(l)) return out;
      if (!l || l.startsWith("//")) { i++; continue; }
      let m;
      if ((m = /^？(\d+)(?:[,，]([^：]*))?：(.*)$/.exec(l))) {
        const picks = [];
        while ((m = /^？(\d+)(?:[,，]([^：]*))?：(.*)$/.exec((lines[i] || "").trim()))) {
          i++;
          // after the number: where to go on, or, when that's a number too, the name later scenes know this answer by
          const mark = (m[2] || "").trim().split(/[\s,，]+/)[0] || "", way = /^\d+$/.test(mark);
          picks.push({t: pieces(m[3], o), go: way ? "" : mark, way: way ? +mark : 0, then: block((x) => /^？(\d+|！)/.test(x))});
        }
        if (/^？！/.test((lines[i] || "").trim())) i++;
        if (!only || (only === "masterFemale") === !!o.female) out.push({k: "pick", picks: picks});
        only = ""; continue;
      }
      if (l[0] === "？") { i++; continue; } // the end of a choice, or a choice in a form we don't know
      if ((m = /^\[selectionUse\s+(master(?:Fem|M)ale)/.exec(l))) { only = m[1]; i++; continue; } // the next choice is for one Master only
      if (l[0] === "＠") {
        let who = l.slice(1).trim(), slot = "";
        if ((m = /=spot\[([^\]]*)\]/.exec(who))) { who = who.replace(m[0], ""); out.push({k: "cmd", a: ["charaTalk", m[1]]}); } // who stands in the light while this is said
        if ((m = /^([A-Z0-9]{1,2})：(.*)$/.exec(who))) { slot = m[1]; who = m[2]; }
        i++; out.push(...talk(plain(pieces(who, o)), slot)); continue;
      }
      if (l[0] === "[" && !/^\[(#|&|%|line|[0-9a-f]{6}\]|r\]|sr\]|servantName|image )/i.test(l)) {
        i++;
        // several commands can stand on one line; text after them is narration
        const ps = pieces(l, o);
        if (ps.some((p) => p.t && p.t.trim())) { out.push({k: "say", who: "", slot: "", ps: ps.filter((p) => !p.cmd)}); continue; }
        ps.forEach((p) => p.cmd && out.push({k: "cmd", a: p.cmd})); continue;
      }
      if (l[0] === "＄" || l[0] === "＃") { i++; continue; }
      out.push(...talk("", ""));
    }
    return out;
  };
  // the lines after a name, up to each [k]; [page] and a second [k] make a new box with the same speaker
  const talk = (who, slot) => {
    const out = []; let buf = "";
    while (i < lines.length) {
      const l = lines[i];
      if (/^\s*(＠|？)/.test(l)) break;
      i++; buf += (buf && !/\[(r|sr|csr|lr|k|page)\]\s*$/.test(buf) && l.trim() && !/^\s*\[k\]/.test(l) ? "\n" : "") + l.trim();
      if (/\[(k|page|q)\]/.test(l)) {
        const ends = buf.match(/\[(?:k|page|q)\]/g), parts = buf.split(/\[(?:k|page|q)\]/), rest = parts.pop();
        parts.forEach((p, n) => { const ps = pieces(p.replace(/\n/g, "[r]"), o); if (ps.some((x) => (x.t && x.t.trim()) || x.dash || x.pic)) out.push({k: "say", who: who, slot: slot, ps: ps, on: ends[n] === "[q]"}); else ps.forEach((x) => x.cmd && out.push({k: "cmd", a: x.cmd})); });
        buf = rest.trim(); if (!buf) break;
      }
    }
    if (buf) { const ps = pieces(buf.replace(/\n/g, "[r]"), o); if (ps.some((x) => (x.t && x.t.trim()) || x.pic)) out.push({k: "say", who: who, slot: slot, ps: ps}); else ps.forEach((x) => x.cmd && out.push({k: "cmd", a: x.cmd})); }
    return out;
  };
  steps.push(...block());
  return steps;
}

const SIZES = {"x-small": ".7em", small: ".84em", medium: "1em", large: "1.3em", "x-large": "1.6em"};
// with marks, every command inside the text leaves a spot, so the player runs it when the typing gets there
function html(ps, marks) {
  return ps.map((p, n) => {
    if (p.cmd) return marks ? `<i data-c="${n}"></i>` : "";
    if (p.br) return "<br>";
    const st = (p.c ? "color:" + p.c + ";" : "") + (SIZES[p.s] ? "font-size:" + SIZES[p.s] : "");
    if (p.pic) return `<img class="word" src="${G.ST}Marks/${esc(p.pic)}.png" alt="(words nobody can read)">`;
    if (p.dash) return `<span class="line" data-n="${p.dash}" style="width:${Math.min(16, p.dash * 1.1)}em;${st}"></span>`;
    const t = p.ruby ? `<ruby>${esc(p.t)}<rt>${esc(p.ruby)}</rt></ruby>` : esc(p.t);
    return st ? `<span style="${st}">${t}</span>` : t;
  }).join("");
}

/* ---------- sound: a master volume with music and effects under it, and silence that is really silent ---------- */
function mixer(O, tune) {
  const curve = (v) => Math.pow(Math.max(0, Math.min(100, v)) / 100, 1.6), on = new Set(), level = () => O.sound ? curve(O.vol) : 0;
  let music = null, timer = 0, ac = null;
  const song = (s) => { music = s; tune(s ? s.id : ""); };
  const turn = (s) => { const v = level() * curve(s.bgm ? O.bgm : s.id === "voice" ? O.vo : O.se) * s.base * s.v; s.a.volume = Math.max(0, Math.min(1, v)); s.a.muted = v <= 0; };
  // fades run on their own clock, so they also finish in a tab that isn't in front
  const step = () => { const now = performance.now(); let more = false; for (const s of on) if (s.ramp) { const r = s.ramp, k = Math.min(1, (now - r.t0) / r.ms); s.v = r.from + (r.to - r.from) * k; turn(s); if (k === 1) { s.ramp = null; if (r.stop) kill(s); } else more = true; } if (!more) { clearInterval(timer); timer = 0; } };
  const kill = (s) => { on.delete(s); s.a.pause(); s.a.removeAttribute("src"); s.a.load(); if (music === s) song(null); };
  const ramp = (s, to, sec, stop) => { if (!(sec > 0)) { s.ramp = null; s.v = to; if (stop) kill(s); else turn(s); return; } s.ramp = {t0: performance.now(), ms: sec * 1000, from: s.v, to: to, stop: stop}; if (!timer) timer = setInterval(step, 40); };
  /* a scene's sounds are fetched before it needs them, or they'd come late: a clock would burst and be heard two seconds
     later. Sixteen wait at a time; one that is played makes room for the next. */
  let ready = new Map(), queue = [];
  const more = () => { while (ready.size < 16 && queue.length) { const u = queue.shift(), a = new Audio(); a.preload = "auto"; a.src = u; ready.set(u, a); } };
  const primed = (u) => { const a = ready.get(u); if (!a) return new Audio(); ready.delete(u); more(); return a.error ? new Audio() : a; };
  const drop = () => { ready.forEach((a) => { a.removeAttribute("src"); a.load(); }); ready = new Map(); queue = []; };
  const at = (a) => /^se(Loop|Continue)?$/.test(a[0]) && a[1] ? window.FGL_OWN.snd[a[1]] || `${G.ST}Audio/${folder(a[1])}/${a[1]}.mp3` : /^(cueSe(Continue)?|tVoice)$/.test(a[0]) && a[2] ? `${G.ST}Audio/${a[1]}/${a[2]}.mp3` : a[0] === "tVoiceUser" ? at(mine(a)) : "";
  const mine = (a) => ["tVoice", ...a.slice(O.female ? 3 : 1).slice(0, 2)]; // a line that names the Master exists twice
  // all = the sound commands of a scene in their order; the first n are worth waiting for
  function prime(all, n) {
    drop(); if (!level()) return Promise.resolve(); const first = new Set(all.slice(0, n).map(at)); queue = [...new Set(all.map(at))].filter(Boolean); more();
    return Promise.all([...first].map((u) => ready.get(u)).filter(Boolean).map((a) => new Promise((r) => { if (a.readyState > 3) r(); else a.oncanplaythrough = a.onerror = () => r(); })));
  }
  function play(id, url, base, loop, v, sec, bgm) {
    const s = {id: id, bgm: !!bgm, a: primed(url), base: base, v: sec > 0 ? 0 : v, ramp: null}; on.add(s); s.a.loop = loop; s.a.preload = "auto"; turn(s);
    s.end = new Promise((r) => { s.a.onended = s.a.onerror = () => { on.delete(s); r(); }; s.a.onpause = () => r(); }); if (!s.a.src) s.a.src = url; s.a.play().catch(() => {}); if (sec > 0) ramp(s, v, sec); return s;
  }
  const byId = (id) => [...on].filter((s) => s !== music && s.id === id);
  const folder = (id) => /^\d\d_/.test(id) ? "SE_" + id.slice(0, 2) : /^ba/.test(id) ? "Battle" : /^(ar|co|su|wo)/.test(id) ? "ResidentSE" : "SE";
  function effect(id, dir, loop, v, sec) {
    if (!loop && !level()) return;
    const now = performance.now(), one = [...on].filter((s) => s !== music && !s.a.loop);
    if (byId(id).some((s) => loop || now - s.at < 90)) return; // the same sound twice at once is only louder
    if (one.length > 7) ramp(one[0], 0, .15, true);
    play(id, window.FGL_OWN.snd[id] || `${G.ST}Audio/${dir}/${id}.mp3`, .6, loop, v, sec).at = now;
  }
  const said = (id) => { const m = /^(\d+)_(\d+)_(\w+)$/.exec(id); return /^NP_/.test(id) ? `NoblePhantasm_${id.split("_")[1]}/${id}` : m ? `${/^B/.test(m[3]) ? "Servants" : "ChrVoice"}_${m[1]}/${m[2]}_${m[3]}` : ""; };
  const speak = (path) => { [...on].filter((s) => s.id === "voice").forEach((s) => ramp(s, 0, .1, true)); if (path && level()) play("voice", `${G.ST}Audio/${path}.mp3`, .9, false, 1, 0); };
  /* the script's sound commands. Says true when it was one. */
  function run(a) {
    switch (a[0]) {
      case "bgm": case "jingle": if (!a[1]) return true; if (music && music.id === a[1]) { ramp(music, num(a[3], 1), num(a[2], 0)); return true; } { const m = music; if (m) { music = null; ramp(m, 0, .5, true); } } song(play(a[1], `${G.ST}Audio/Bgm/${a[1]}/${a[1]}.mp3`, .5, a[0] === "bgm", num(a[3], 1), Math.max(.15, num(a[2], 0)), true)); return true;
      case "bgmStop": case "bgmStopEnd": if (music) { const m = music; song(null); ramp(m, 0, Math.max(.08, num(a[2], .3)), true); } return true;
      case "se": case "seLoop": effect(a[1], folder(a[1] || ""), a[0] === "seLoop", num(a[3], 1), num(a[2], 0)); return true;
      case "cueSe": if (a[2]) effect(a[2], a[1], false, num(a[4] != null ? a[4] : a[3], 1), a[4] != null ? num(a[3], 0) : 0); return true;
      case "seStop": case "cueSeStop": { const id = byId(a[1]).length ? a[1] : a[2], t = id === a[1] ? a[2] : a[3]; byId(id).forEach((s) => ramp(s, 0, Math.max(.05, num(t, .1)), true)); return true; }
      case "seVolume": case "cueSeVolume": byId(a[1]).forEach((s) => ramp(s, num(a[3], 1), num(a[2], 0))); return true;
      /* sounds that go on while you read: the same as the others, but the last word is the number of their own channel */
      case "seContinue": case "seContinueStop": case "seContinueVolume": case "cueSeContinue": case "cueSeContinueStop": case "cueSeContinueVolume": { const cue = a[0][0] === "c", l = a.slice(1), dir = cue ? l.shift() : "", id = l.shift() || ""; l.pop(); if (/Stop$/.test(a[0])) byId(id).forEach((s) => ramp(s, 0, Math.max(.05, num(l[0], .1)), true)); else if (/Volume$/.test(a[0])) byId(id).forEach((s) => ramp(s, num(l[1], 1), num(l[0], 0))); else if (id) effect(id, dir || folder(id), false, num(l[1], 1), num(l[0], 0)); return true; }
      case "voice": speak(said(a[1] || "")); return true;
      case "tVoice": speak(`${a[1]}/${a[2]}`); return true;
      case "tVoiceUser": return run(mine(a));
      case "voiceStop": speak(""); return true;
      case "soundStopAll": case "soundStopAllEnd": hush(0); return true;
      case "soundStopAllFade": hush(num(a[1], .5)); return true;
    }
    return false;
  }
  /* a video's own sound: it plays over the music, and in the game it is about twice as loud */
  let film = null; const reel = (v) => { film = v; if (v) turn({a: v, base: 1, v: 1}); };
  const hush = (sec) => { song(null); [...on].forEach((s) => ramp(s, 0, sec, true)); };
  /* the two clicks: "choice" when you pick an answer, "tap" for the other buttons (chimes.js has both) */
  function click(kind) {
    const v = level() * curve(O.se); if (!v || !window.FGL_CHIME) return;
    try { ac = ac || new AudioContext(); ac.resume(); window.FGL_CHIME.play(ac, ac.destination, kind, ac.currentTime + .005, v * .93); } catch (e) { /* no sound here, no harm */ }
  }
  /* the sound of a title card. It gives back what ends it; a card that is tapped away takes its sound along */
  let ringing = null;
  function chord(kind) {
    const v = level() * curve(O.se); if (!v || !window.FGL_CHIME) return () => {};
    try { ac = ac || new AudioContext(); ac.resume(); const end = window.FGL_CHIME.play(ac, ac.destination, kind, ac.currentTime + .01, v * .93); ringing = kind; return () => { ringing = null; end(); }; } catch (e) { return () => {}; }
  }
  return {run: run, voice: () => [...on].some((s) => s.id === "voice" && !s.ramp), hush: hush, click: click, chord: chord, prime: prime, drop: drop, reel: reel, turn: () => { on.forEach(turn); if (film) turn({a: film, base: 1, v: 1}); }, ended: (id, ms) => { const l = id === "voice" ? [...on].filter((s) => s.id === "voice") : byId(id); return Promise.race([Promise.all(l.map((s) => s.end)), new Promise((r) => setTimeout(r, l.length ? ms : 0))]); }, now: () => [...on].map((s) => [s.id, s.a.volume, s.a.muted]).concat(ringing ? [["card " + ringing, 1, false]] : [])};
}

let songs = null, songsOf = false; // the titles of the game's songs, fetched once, when somebody opens the sound settings
const title = async (id) => { const jp = /\/JP\/$/.test(G.ST); if (!songs || songsOf !== jp) songsOf = jp, songs = fetch(API + (jp ? "/export/JP/nice_bgm_lang_en.json" : "/export/NA/nice_bgm.json")).then((r) => r.json()).then((l) => new Map(l.map((b) => [b.fileName, String(b.name || "").replace(/\s*\n\s*/g, " ")]))).catch(() => { songs = null; return new Map(); }); return (await songs).get(id) || ""; };
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICON = {star: svg('<path d="M12 4.500l2.300 4.800 5.200.700-3.800 3.600.900 5.200L12 16.300l-4.600 2.500.900-5.200L4.500 10l5.200-.700z"/>'), fx: svg('<path d="M10 4l1.900 5.100L17 11l-5.100 1.900L10 18l-1.900-5.100L3 11l5.100-1.900z"/><path d="M18.500 3v4M16.500 5h4M18.500 16v4M16.500 18h4"/>'), prev: svg('<path d="M14.500 5.500L8 12l6.500 6.500"/>'), ahead: svg('<path d="M9.500 5.500L16 12l-6.500 6.500"/>'), full: svg('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'), wide: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7.500 5v14M16.500 5v14"/>'), small: svg('<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>'), set: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.200"/><circle cx="9" cy="17" r="2.200"/>'), disc: svg('<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="2"/><path d="M12 6.500a5.500 5.500 0 0 1 5.500 5.500M12 17.500A5.500 5.500 0 0 1 6.500 12"/>'), on: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.500 9.5zM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11"/></svg>', off: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.500 9.5zM16 9.500l5 5M21 9.500l-5 5"/></svg>'};

/* open({title, scripts: [url], names: [title of each scene], card: {part, era, war, label, name} for the title cards, from: {s, n, c}, opts, lore(name) -> html or "", onSpot({s, n, c, of}),
   onScene(s), onDone(all), next: {title, go} | null, onClose, back: what the last button says, over: {title, text, pic} for the end,
   cleared(quest) and has(card) say whether you've been there or own it, for scenes outside the story: they talk about it if so})
   words(text) -> [{at, n, k}] the hard words in a line, word(k) -> their card; away: {ms, was, url} how long ago you read, the
   chapter it was in, and the scene before this one; kept(s, n) and keep(line): the lines you want to find back.
   A spot is a place in the section: scene s, its line n, and the answers c given on the way there; of is how many lines there are. */
function open(R) {
  R = {onSpot() {}, onScene() {}, words: () => [], word: () => "", kept: () => false, keep: null, ...R};
  G.region(R.jp ? "JP" : "NA");
  const root = document.getElementById("reader"), before = document.activeElement, O = {...START, ...R.opts};
  root.innerHTML = `<div class="screen"><div class="stage" aria-hidden="true"></div>
    <div class="dlg gone"><button type="button" class="nm"><span></span></button><div class="tx" aria-live="polite"><div class="ln"><span class="ink"></span></div></div></div><button type="button" class="grip" tabindex="-1" aria-hidden="true" title="Drag to change the size" hidden></button></div>
    <div class="rbar"><b>${esc((R.names || [])[R.from ? R.from.s : 0] || R.title)}</b><div class="ctl step"><button type="button" data-r="prev" title="Previous text (left arrow)" disabled>${ICON.prev}Prev</button><button type="button" data-r="ahead" title="Next text (right arrow)">Next${ICON.ahead}</button></div><div class="ctl"><button type="button" data-r="auto" aria-pressed="false">Auto</button><button type="button" data-r="log">Log</button><button type="button" data-r="text">Read as text</button><button type="button" data-r="hide">Hide text</button></div><div class="ctl vol"><button type="button" class="ic" data-r="sound"></button><input type="range" data-o="vol" min="0" max="100" step="1" aria-label="Volume"></div><div class="ctl"><button type="button" class="ic" data-r="set" aria-label="Sound and text settings" title="Sound and text settings">${ICON.set}</button><button type="button" class="ic" data-r="fx"></button><button type="button" class="ic" data-r="wide"></button><button type="button" class="ic" data-r="full"${document.fullscreenEnabled ? "" : " hidden"}></button></div><div class="ctl"><button type="button" data-r="skip">Skip scene</button><button type="button" data-r="close">Close</button></div><div class="said" role="status"></div></div>`;
  root.lang = R.jp ? "ja" : ""; if (R.jp) root.querySelector(".rbar").lang = "en"; else root.removeAttribute("lang");
  root.hidden = false; root.className = ""; document.body.classList.add("reading"); root.tabIndex = -1; root.focus({preventScroll: true});
  const $ = (s) => root.querySelector(s), box = $(".stage"), dlg = $(".dlg"), nm = $(".nm"), nmt = $(".nm span"), bx = $(".tx"), tx = $(".ink"), spk = $('[data-r="sound"]'), big = $('[data-r="full"]'), scr = $(".screen"), grip = $(".grip"), wide = $('[data-r="wide"]');
  let song = ""; const stage = G.make(box, O), snd = mixer(O, (id) => { song = id; playing(); }); O.onFilm = (v) => snd.reel(v);
  let dead = false, wake = null, skip = false, auto = false, log = [], who = "", typing = null, panel = null, inChoice = false, drop = null, parked = false;
  const jumps = {n: 0};
  // where you are in this scene, and the way back to a spot: everything up to that line happens at once, out of sight and quietly
  let now = 0, said = 0, of = 0, picked = [], rush = 0, again = [], tune = null; const loops = new Map();
  /* one text back or forward. trail has every line so far, so Prev knows the spot of the one before; it goes there the way a saved
     spot does. Next rushes through what happens before the next text, live: in sight, and with the music following along. */
  const tried = new Map(); let trail = [], goal = null, live = false, atLine = false; const LAST = 1e9, bPrev = $('[data-r="prev"]'), bNext = $('[data-r="ahead"]');
  const behind = () => { let k = trail.length - 1; if (atLine) k--; while (k >= 0 && trail[k].on) k--; return trail[k] || (now > 0 && (!trail.length || trail[0].s === now) ? {s: now - 1, n: LAST, c: []} : null); };
  const steps1 = () => { bPrev.disabled = !all.length || !!goal || !behind(); bNext.disabled = !all.length || inChoice || !!rush; };

  function fit() {
    const W = innerWidth, H = innerHeight, tall = W / H < .95, z = tall ? 1 : O.zoom / 100;
    // smaller than the window: 16:9 like the game, with black around it
    const h = Math.round(H * z), w = z < 1 ? Math.round(Math.min(W * z, h * 16 / 9)) : W, f = stage.fit(w, h, tall);
    scr.style.width = w + "px"; scr.style.height = h + "px"; grip.hidden = z === 1; wide.hidden = tall; wide.setAttribute("aria-pressed", z < 1);
    wide.title = z < 1 ? "Fill the window (T)" : "Theater, a smaller picture (T)"; wide.setAttribute("aria-label", wide.title);
    // --u is one unit of the stage; on a phone the words grow past it to stay readable
    root.style.setProperty("--u", (tall ? Math.max(f.s, w / 620) : Math.max(f.s, .62)) + "px"); root.classList.toggle("tall", tall); squeeze();
  }
  // an answer too long for its bar is narrowed to fit on one line, like the game does; on a phone it gets a second line
  function squeeze() {
    root.querySelectorAll(".pick span").forEach((n) => { n.style.transform = ""; n.className = "one"; const r = (n.parentElement.clientWidth * .873) / n.getBoundingClientRect().width; if (r < 1) { if (r < .6 || root.classList.contains("tall") || n.querySelector("br")) n.className = ""; else n.style.transform = `scaleX(${r})`; } });
  }
  wide.innerHTML = ICON.wide; fit(); addEventListener("resize", fit);

  /* waiting. A click ends a wait for the reader; the script's own waits run their time, like in the game, so a quick
     click never brings the next line or a choice up in the middle of the action. Skipping and closing end both. */
  let held = null;
  const pause = (ms, until, hold) => skip || dead || rush ? Promise.resolve() : new Promise((r) => { let t = 0; const done = () => { clearTimeout(t); if (wake === done) wake = null; if (held === done) held = null; r(); }; if (hold) held = done; else wake = done; if (ms != null) t = setTimeout(done, ms); if (until) until.then(done); });
  const hold = (ms, until) => pause(ms, until, true);
  // Auto waits while you read a note
  // on Auto a line that is spoken stays until it's been said
  const click = async () => { const v = auto && snd.voice(); await pause(auto && !v ? 1100 + tx.textContent.length * 34 : null, v && snd.ended("voice", 25000).then(() => new Promise((r) => setTimeout(r, 450)))); while (auto && panel && !skip && !dead && !rush) await hold(250); };

  /* sound and text settings: every change works at once and is remembered */
  function sync() {
    const v = O.sound ? O.vol : 0; spk.innerHTML = v ? ICON.on : ICON.off; spk.setAttribute("aria-label", v ? "Mute" : "Unmute"); spk.title = v ? "Mute" : "Unmute";
    root.querySelectorAll("[data-o]").forEach((n) => { const x = n.dataset.o === "vol" ? v : O[n.dataset.o]; n.value = x; n.style.setProperty("--v", (x - n.min) / (n.max - n.min) * 100 + "%"); const o = n.parentElement.querySelector("output"); if (o) o.textContent = x + "%"; });
    root.querySelectorAll("[data-seg] button").forEach((b) => b.setAttribute("aria-pressed", String(O[b.parentElement.dataset.seg]) === b.value));
    root.querySelectorAll(".side [data-r=sound]").forEach((b) => { b.textContent = v ? "Mute" : "Unmute"; });
    const own = O.fx === "more", no = O.calm || lone.matches, fxb = $('[data-r="fx"]'); fxb.innerHTML = ICON.fx; fxb.disabled = no; fxb.setAttribute("aria-pressed", own && !no); fxb.setAttribute("aria-label", "Enhanced effects"); fxb.title = no ? "Enhanced effects need shaking and flashes" : own ? "Enhanced effects are on. Click for effects like FGO (E)" : "Effects like FGO. Click for Enhanced (E)";
    root.style.setProperty("--ts", O.size / 100); root.style.setProperty("--tl", O.lead / 100); root.style.setProperty("--tg", O.glass / 100); snd.turn();
  }
  const put = (k, v) => { O[k] = v; R.onOpt(k, v); };
  const slide = (e) => { const k = e.target.dataset.o; if (!k) return; put(k, +e.target.value); if (k === "vol") put("sound", O.vol > 0); if (k === "zoom") { if (O.zoom < 100) put("small", O.zoom); fit(); } sync(); };
  root.oninput = slide;
  // our own effects or the game's, with one click; a word on the screen says which, as phones have no tooltips
  let hush = 0; const lone = matchMedia("(prefers-reduced-motion:reduce)"), swap = () => { if (O.calm || lone.matches) return; put("fx", O.fx === "more" ? "game" : "more"); stage.refresh(); sync(); awake(); note(O.fx === "more" ? "Enhanced effects" : "Effects like FGO"); };
  const note = (t) => { const s = $(".said"); s.textContent = t; s.classList.add("in"); clearTimeout(hush); hush = setTimeout(() => s.classList.remove("in"), 1700); };
  const theater = () => { put("zoom", O.zoom < 100 ? 100 : O.small); fit(); sync(); };
  // the corner of a smaller picture can be dragged
  grip.onpointerdown = (e) => { e.preventDefault(); grip.setPointerCapture(e.pointerId); grip.onpointermove = (m) => { put("zoom", Math.max(40, Math.min(100, Math.round((m.clientY - innerHeight / 2) / innerHeight * 200)))); if (O.zoom < 100) put("small", O.zoom); fit(); sync(); }; };
  grip.onpointerup = grip.onpointercancel = () => { grip.onpointermove = null; };
  const mute = () => { put("sound", !O.sound || !O.vol); if (O.sound && !O.vol) put("vol", 40); sync(); };
  const playing = async () => { const n = panel && panel.querySelector(".now b"); if (!n) return; const id = song; n.textContent = id ? "\u2026" : "Nothing right now"; if (!id) return; const t = await title(id); if (n.isConnected && id === song) n.textContent = t || "A song without a name"; };
  const range = (k, t, a, b) => `<label>${t}<output></output><input type="range" data-o="${k}" min="${a}" max="${b}" step="${k === "vol" || k === "bgm" || k === "se" || k === "vo" || k === "zoom" ? 1 : 5}"></label>`;
  const seg = (k, t, l) => `<div class="lb">${t}</div><div class="seg" role="group" aria-label="${t}" data-seg="${k}">${l.map(([v, n]) => `<button type="button" value="${v}">${n}</button>`).join("")}</div>`;
  function settings() {
    side("side", `<section><h2>Sound <button type="button" class="btn" data-r="sound"></button></h2><div class="now">${ICON.disc}<div><small>Now playing</small><b></b></div></div>${range("vol", "Master volume", 0, 100)}${range("bgm", "Music", 0, 100)}${range("se", "Sound effects", 0, 100)}${range("vo", "Voices", 0, 100)}</section>
      <section><h2>Text</h2>${seg("speed", "Text speed", [[28, "Slow"], [48, "Normal"], [95, "Fast"], [0, "Instant"]])}${range("size", "Text size", 70, 150)}${range("lead", "Line spacing", 80, 150)}${range("glass", "Text box opacity", 0, 100)}${seg("help", "Explain hard words", [[true, "On"], [false, "Off"]])}${seg("calm", "Shaking and flashes", [[false, "On"], [true, "Off"]])}</section>
      <section><h2>Effects</h2>${seg("fx", "Fights and weather", [["more", "Enhanced"], ["game", "Like FGO"]])}<p class="hint">Enhanced is ours: everybody stands in the light of the place they’re in, blows hit harder, sparks stay behind, and it really snows where it’s snowy. Every section opens with its title, too. Like FGO is the game’s own look. E switches between them.</p></section>
      <section class="pic"><h2>Picture</h2>${range("zoom", "Picture size", 40, 100)}<p class="hint">Below 100% there’s black around it. T switches between that and the whole window.</p></section>
      <button type="button" class="btn wide" data-r="reset">Restore defaults</button>`);
    sync(); playing();
  }

  /* fullscreen, with the buttons out of the way while the mouse rests */
  const isFull = () => document.fullscreenElement === root, showFull = () => { big.innerHTML = isFull() ? ICON.small : ICON.full; big.title = isFull() ? "Leave fullscreen (F)" : "Fullscreen (F)"; big.setAttribute("aria-label", big.title); awake(); };
  const full = () => { if (isFull()) document.exitFullscreen(); else if (document.fullscreenEnabled) root.requestFullscreen({navigationUI: "hide"}).catch(() => {}); };
  let nap = 0; const awake = () => { root.classList.remove("idle"); clearTimeout(nap); if (isFull()) nap = setTimeout(() => { if (isFull() && !panel) root.classList.add("idle"); }, 2200); };
  root.onpointermove = awake; document.addEventListener("fullscreenchange", showFull); showFull(); sync();

  const gone = (v) => dlg.classList.toggle("gone", v);
  const CHAN = {charafade: "charaFade", charafadetimeloop: "charaFade", cameraroll: "cameraRoll"};
  async function run(a) {
    if (skip || dead) return;
    a = real(a); const c = a[0];
    if (rush) {
      if (live && !/^(se|cueSe|t?[vV]oice(User)?)$/.test(c) && snd.run(a)) return;
      if (/^(bgm|jingle)$/.test(c)) tune = a[1] ? a : tune; else if (/^(bgmStop|soundStopAll)/.test(c)) { tune = null; if (c !== "bgmStop" && c !== "bgmStopEnd") loops.clear(); }
      else if (c === "seLoop") loops.set(a[1], a); else if (c === "seStop" || c === "cueSeStop") { loops.delete(a[1]); loops.delete(a[2]); }
      else if (c === "talkNameBack") dlg.classList.toggle("dark", !!a[1]);
      else if (!/^(t?wt|wait|messageOff|clear|messageShake|se|cueSe|seVolume|cueSeVolume|t?[vV]oice(User)?|voiceStop)$/.test(c)) { if (c === "criMovie" || c === "movie") return; await stage.run(a); stage.settle(true); }
      return;
    }
    if (c === "wt" || c === "twt") return hold(num(a[1], 0) * 1000);
    if (c === "wait") {
      const w = a[1] || "", on = CHAN[w.toLowerCase()] || w.replace(/FS(Side)?[LR]$/, "");
      if (w === "touch") return click();
      if (w === "time" || w === "fastPlayDraw") return hold(num(a[2], 1) * 1000);
      if (/^[\d.]+$/.test(w)) return hold(num(w, 0) * 1000);
      if (/^(se|cueSe)$/.test(w)) return hold(null, snd.ended(a[a.length - 1], 6000));
      if (/^t?[vV]oice$/.test(w)) return pause(null, snd.ended("voice", 20000));
      if (/effect/i.test(w) && !/special/i.test(w)) { const on1 = /^chara/.test(w); return hold(stage.left({effect: "effect", fowardEffect: "front", backEffect: "back", charaEffect: "chara", charaBackEffect: "charaBack"}[w], on1 && a[2], a[on1 ? 3 : 2]) || 300); }
      await hold(null, stage.wait(on, a[2])); return;
    }
    if (c === "messageOff") return gone(true);
    if (c === "clear") { nmt.textContent = ""; nm.classList.add("no"); tx.innerHTML = ""; return; }
    if (c === "messageShake") { if (!matchMedia("(prefers-reduced-motion:reduce)").matches) dlg.animate([0, 5, -5, 4, -4, 0].map((x) => ({translate: `${x}px ${x / 2}px`})), {duration: 200, iterations: Math.max(1, Math.min(6, Math.round(num(a[4], .4) / .2)))}); return; }
    if (c === "talkNameBack") { dlg.classList.toggle("dark", !!a[1]); return; }
    if (snd.run(a)) return;
    if (c === "criMovie" || c === "movie") { await hold(null, stage.run(a)); return; }
    await stage.run(a);
  }

  /* three scenes show their words as part of the picture: a long text that flies away between the stars, and pages of a
     visual novel. The script keeps those words for the log only, so the page takes them from there. */
  let leaf = null; const PAGE = /spacetext|visualnovel_text/;
  const tear = () => { if (leaf) { leaf.remove(); leaf = null; } };
  function page(steps, k) {
    tear(); if (skip || dead || rush) return; const own = (s) => s.k === "cmd" && s.a[0], from = steps.findIndex((s, n) => n > k && own(s) === "backlogStart"), to = steps.findIndex((s, n) => n > from && own(s) === "backlogEnd"), said1 = from < 0 || to < 0 ? [] : steps.slice(from, to).filter((s) => s.k === "say"); if (!said1.length) return;
    const far = /space/.test(steps[k].a[1]), wait = steps.slice(k, from).filter((s) => own(s) === "wt").reduce((t, s) => t + num(s.a[1], 0), 0), still = O.calm || lone.matches;
    leaf = document.createElement("div"); leaf.className = "leaf" + (far ? " far" : "") + (still ? " still" : ""); leaf.innerHTML = `<div>${said1.map((s) => `<p>${html(s.ps)}</p>`).join("")}</div>`; scr.insertBefore(leaf, dlg);
    if (far && !still) leaf.firstChild.style.animationDuration = Math.max(12, wait) + "s";
  }

  async function say(s, quiet) {
    said++; trail.push({s: now, n: said, c: picked.slice(), on: s.on || quiet});
    const line = {s: now, n: said, c: picked.slice(), who: s.who, h: html(s.ps), t: plain(s.ps)};
    if (quiet || rush && said < rush) { log.push(line); stage.speaker(s.slot, s.who); for (const p of s.ps) if (p.cmd) await run(p.cmd); return; }
    if (rush) land();
    if (dead || skip) return; R.onSpot({s: now, n: said, c: picked.slice(), of: of});
    log.push(line); who = s.who; atLine = true; steps1();
    nmt.textContent = s.who; { const en = R.alias && s.who ? R.alias(s.who) : ""; if (en) { const x = document.createElement("small"); x.lang = "en"; x.textContent = en; nmt.append(x); } } nm.classList.toggle("no", !s.who); const has = !!(s.who && R.lore(s.who)); nm.classList.toggle("has", has); nm.tabIndex = has ? 0 : -1; if (has) nm.setAttribute("aria-label", s.who + ", open lore"); else nm.removeAttribute("aria-label");
    stage.speaker(s.slot, s.who);
    bx.classList.remove("done"); tx.innerHTML = html(s.ps, true); gone(false);
    // the whole text is laid out at once and uncovered letter by letter, so words never jump to the next line
    const tour = document.createTreeWalker(tx, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT), parts = [];
    while (tour.nextNode()) { const n = tour.currentNode; if (n.nodeType === 3) { if (!n.parentElement.closest("rt")) parts.push({n: n, full: n.data}); } else if (n.dataset.c) parts.push({cmd: s.ps[n.dataset.c].cmd}); else if (n.matches("rt,.line,.word")) parts.push({el: n}); }
    let quick = !(O.speed > 0);
    // drawn dashes, picture words and the small words above others stay hidden too, or they'd give the line away
    const drawn = parts.filter((p) => p.el), cover = (p, k) => { p.el.style.clipPath = k < 1 ? `inset(-1em ${100 - k * 100}% -1em 0)` : ""; };
    drawn.forEach((p) => cover(p, 0));
    const words = parts.filter((p) => p.n), last = words[words.length - 1];
    words.forEach((p) => { p.h = document.createElement("span"); p.h.className = "h"; p.h.textContent = p.full; p.n.data = ""; p.n.after(p.h); });
    const all = () => { quick = true; drawn.forEach((p) => cover(p, 1)); words.forEach((p) => { p.n.data = p.full; p.h.remove(); }); };
    if (quick) all();
    // "wait until it's been said", at the end of a line, is for Auto: whoever reads faster than that needs one tap, not two
    const z = parts[parts.length - 1]; if (z && z.cmd && z.cmd[0] === "wait" && /^t?voice$/i.test(z.cmd[1])) parts.pop();
    for (const p of parts) {
      if (dead || skip) break;
      if (p.cmd) { if (quick && /^(t?wt|wait)$/.test(p.cmd[0]) || (p.cmd[0] === "wait" && p.cmd[1] === "touch" && !last)) continue; const w = typing; typing = () => { all(); if (wake) wake(); if (held) held(); }; await run(p.cmd); typing = w; continue; }
      if (quick) continue;
      const size = p.el ? +p.el.dataset.n * 2 || 1 : p.full.length;
      await new Promise((r) => {
        const t0 = performance.now(); let raf = 0; const end = () => { cancelAnimationFrame(raf); typing = null; r(); };
        typing = () => { all(); end(); };
        const tick = () => { const k = Math.floor((performance.now() - t0) / 1000 * O.speed); const over = k >= size || dead; if (p.el) { cover(p, over ? 1 : k / size); if (over) return end(); } else if (over) { p.n.data = p.full; p.h.remove(); return end(); } else { p.n.data = p.full.slice(0, k); p.h.textContent = p.full.slice(k); } raf = requestAnimationFrame(tick); };
        tick();
      });
    }
    typing = null; if (dead || skip) return; if (s.on) { await hold(250); atLine = false; return; }
    bx.classList.add("done"); explain(); if (R.away) again1(); await click(); snd.run(["voiceStop"]); bx.classList.remove("done"); atLine = false; if (!dead && !skip) steps1();
  }
  /* a word the story uses and nobody explains gets a dotted line, once the whole text is there. A tap (or W) tells what it is. */
  function explain() {
    if (!O.help) return; const tour = document.createTreeWalker(tx, NodeFilter.SHOW_TEXT), l = []; while (tour.nextNode()) if (!tour.currentNode.parentElement.closest("rt")) l.push(tour.currentNode);
    for (const n of l) for (const m of R.words(n.data).reverse()) { const w = n.splitText(m.at), e = document.createElement("span"); w.splitText(m.n); e.className = "gw"; e.dataset.w = m.k; e.tabIndex = 0; e.setAttribute("role", "button"); e.title = "What is that? (W)"; w.replaceWith(e); e.append(w); }
  }
  const tell = (e) => { if (!e) return; const y = dlg.getBoundingClientRect().top; side("tip", R.word(e.dataset.w), `bottom:${Math.round(innerHeight - y + 8)}px;max-height:${Math.round(y - 20)}px`); };
  /* back after hours or days: the last lines you read, before you go on */
  const ago = (ms) => { const h = ms / 36e5, d = Math.round(h / 24); return h < 14 ? "Earlier today" : d < 2 ? "Yesterday" : d < 14 ? `${d} days ago` : d < 60 ? `${Math.round(d / 7)} weeks ago` : `${Math.round(d / 30)} months ago`; };
  const told = (steps) => steps.flatMap((s) => s.k === "say" ? [{who: s.who, h: html(s.ps)}] : s.k === "pick" ? told(s.picks[0].then) : []);
  const getScript = async (u) => {
    const t = R.tl && R.tl(u);
    if (t) { try { const r = await fetch(t); if (r.ok) return [await r.text(), true]; } catch (e) { /* fall back to JP */ } }
    const r = await fetch(u); if (!r.ok) throw new Error(r.status); return [await r.text(), false];
  };
  async function again1() {
    const a = R.away; R.away = null; let l = log.slice(0, -1).slice(-5);
    if (!l.length && a.url) try { const [t] = await getScript(a.url); l = told(parse(t, O)).slice(-5); } catch (e) { /* then without */ }
    if (!l.length || dead || skip || panel || inChoice) return; let was = null;
    side("tip last", `<h2>Where were we?</h2><p class="src">${esc(ago(a.ms))}${a.was ? ", in " + esc(a.was) : ""}</p><dl>${l.map((x) => { const n = x.who && x.who !== was ? `<dt>${esc(x.who)}</dt>` : ""; was = x.who; return `${n}<dd>${x.h}</dd>`; }).join("")}</dl><button type="button" class="btn go" data-r="shut">Go on</button>`);
  }
  // back at the line where you stopped
  function land() { rush = 0; root.classList.remove("rush"); tx.textContent = ""; if (live) { live = false; stage.settle(true); return steps1(); } if (tune) snd.run([tune[0], tune[1], ".6", tune[3]]); loops.forEach((a) => snd.run(a)); loops.clear(); }
  async function pick(s) {
    // on the way back a question that comes round again gets its next answer, or it might come round forever
    if (rush && live) land(); // a choice is always yours
    if (rush) { const i = tried.get(s) || 0, n = s.picks[again[picked.length]] ? again[picked.length] : Math.min(i, s.picks.length - 1); tried.set(s, i + 1); picked.push(n); log.push({s: now, me: true, h: html(s.picks[n].t)}); return s.picks[n]; }
    await hold(null, stage.rest(3000)); await hold(350); if (skip || dead) return s.picks[0]; // first let the action play out
    inChoice = true; steps1();
    const el = document.createElement("div"); el.className = "pick";
    el.innerHTML = s.picks.map((p, i) => `<button type="button" data-p="${i}"><span>${html(p.t)}</span></button>`).join(""); scr.append(el); squeeze();
    // someone tapping quickly through the text must not land on a choice they haven't read
    const ready = performance.now() + 450; setTimeout(() => { const b = el.querySelector("button"); if (el.isConnected && b) b.focus({preventScroll: true}); }, 450);
    const n = await new Promise((r) => { drop = () => r(0); el.addEventListener("click", (e) => { const b = e.target.closest("[data-p]"); if (b && performance.now() > ready && !el.classList.contains("answered")) { e.stopPropagation(); snd.click("choice"); b.classList.add("chosen"); el.classList.add("answered"); setTimeout(() => r(+b.dataset.p), 140); } }); });
    drop = null; el.remove(); inChoice = false; root.focus({preventScroll: true}); if (skip || dead) return s.picks[n]; steps1(); picked.push(n); log.push({s: now, me: true, h: html(s.picks[n].t)}); return s.picks[n];
  }
  /* where a [branch…] leads: the label's name, or "" to go straight on. Flags belong to one scene. The answers later scenes ask
     about are kept in O.ways, as {quest: [answers]}; the game knows a quest by the first eight digits of its scenes. Quests of the
     main story count as finished here (you read in order), those of events don't. */
  let flags = {}, part = "";
  // [bScene 1579:quest,1058:quest,1060]: the first place whose quest is behind you, or else the last
  const real = (a) => a[0] !== "bScene" ? a : ["scene", a[1].split(",").map((x) => x.split(/[:\uff1a]/)).find(([, q]) => !q || !R.cleared || R.cleared(+q))[0], ...a.slice(2)];
  const quest = (id) => String(+id), took = (q, l) => (O.ways[quest(q)] || []).filter((w) => l.includes(w)).length, nums = (t) => String(t || "").split(",").map(Number);
  function branch(a) {
    const [c, to, x, y, how] = a, f = String(flags[x] === undefined ? false : flags[x]), same = (p, q) => p === q || (/^(0|false)$/.test(p) && /^(0|false)$/.test(q));
    if (c === "branch") return x === undefined || (y === undefined ? !/^(0|false)$/.test(f) : same(f, y)) ? to : "";
    if (c === "masterBranch") return a[O.female ? 2 : 1];
    if (c === "branchQuestClear" || c === "branchQuestNotClear") return (R.cleared ? R.cleared(+x) : +x < 9e7) === (c === "branchQuestClear") ? to : "";
    if (c === "branchNotHaveSvtEquip") return R.has && R.has(+x) ? "" : to;
    if (c === "branchRouteSelect" || c === "branchNotRouteSelect") return (took(x, nums(y)) > 0) === (c === "branchRouteSelect") ? to : "";
    if (c === "branchRouteSelectCount") { const n = nums(how).reduce((t, q) => t + took(q, nums(a[5])), 0); return (y === "ABOVE" ? n >= +x : y === "BELOW" ? n <= +x : n === +x) ? to : ""; }
    // how the game replays a scene from its archive: used only if none of your answers were kept
    if (c === "branchMaterial") return Object.keys(O.ways).length ? "" : to;
    return "";
  }
  // plays the steps; says the name of a label when the script jumps out of this part
  async function walk(steps) {
    const find = (to, from) => steps.findIndex((x, n) => n >= from && x.k === "cmd" && x.a[0] === "label" && x.a[1] === to);
    let inlog = false;
    for (let k = 0; k < steps.length && !dead && !skip; k++) {
      const s = steps[k]; let to = "", from = 0;
      if (s.k === "say") { jumps.n = 0; await say(s, inlog); }
      else if (s.k === "pick") { jumps.n = 0; const p = await pick(s); if (dead || skip) return ""; if (p.way) keep(s.picks, p.way); to = await walk(p.then) || p.go; }
      else if (s.a[0] === "end") return "";
      // what stands between these two is only for people who skipped the scene
      else if (s.a[0] === "input" && /^selectBranch/.test(s.a[1] || "")) { to = "selectBranch"; from = k + 1; if (find(to, from) < 0) to = ""; }
      // words that already stand in the picture go into the log and nowhere else
      else if (s.a[0] === "backlogStart") inlog = !!leaf || !!rush; else if (s.a[0] === "backlogEnd") inlog = false;
      else if (PAGE.test(s.a[1] || "")) { if (s.a[0] === "effect") page(steps, k); else tear(); await run(s.a); }
      else if (s.a[0] === "flag") flags[s.a[1]] = s.a[2];
      else if (/^(masterB|b)ranch/.test(s.a[0])) to = branch(s.a);
      else await run(s.a);
      if (to) { const j = find(to, from); if (j < 0) return to; if (j < k && ++jumps.n > 50) continue; k = j; }
    }
    return "";
  }
  const keep = (picks, way) => { const q = quest(part.slice(0, 8)), old = (O.ways[q] || []).filter((w) => !picks.some((p) => p.way === w)); O.ways = {...O.ways, [q]: [...old, way]}; R.onOpt("ways", O.ways); };

  let all = [], titled = false;
  const each = (steps, f, line) => steps.forEach((s) => { if (s.k === "cmd") { if (f) f(s.a); } else if (s.k === "say") { if (line) line(); if (f) s.ps.forEach((p) => p.cmd && f(p.cmd)); } else s.picks.forEach((p) => each(p.then, f, line)); });
  /* every scene of the game begins in the dark: the script puts its first picture up, waits, sometimes lets somebody talk,
     and only then says "fadein". So the curtain is closed from the start, in the color it will open in. */
  const curtain = (steps) => { let c = ""; each(steps, (a) => { if (!c && /^fade(in|Move)$/.test(a[0])) c = a[1] || "black"; }); if (c) stage.run(["fadeout", c, "0", "1"]); };
  /* the pictures of a scene, in the order it needs them. It starts once the first ones are in; the rest keep coming
     while you read, and stage.js waits for a picture that isn't there yet. */
  async function preload(steps) {
    const list = [], seen = new Set(), fx = new Set(); each(steps, (a) => { if (/^(chara(Back)?|foward|back)?Effect$/i.test(a[0])) fx.add(a[/^chara/.test(a[0]) ? 2 : 1]); const n = G.needs(real(a), O); if (n && !seen.has(n[0][0])) { seen.add(n[0][0]); list.push(n); } });
    if (window.FGL_FX) window.FGL_FX.warm(fx); let k = 0, got = 0; const first = Math.min(14, list.length); let ok; const enough = new Promise((r) => { ok = r; }); if (!first) ok();
    const talk = steps.findIndex((x) => x.k !== "cmd"), noisy = [], early = []; each(steps, (a) => { if (/^(se|seLoop|seContinue|cueSe|cueSeContinue|tVoice|tVoiceUser)$/.test(a[0])) noisy.push(a); }); each(talk < 0 ? steps : steps.slice(0, talk), (a) => { if (/^(se|seLoop|seContinue|cueSe|cueSeContinue|tVoice|tVoiceUser)$/.test(a[0])) early.push(a); });
    const heard = Promise.race([snd.prime(noisy, Math.min(8, early.length)), new Promise((r) => setTimeout(r, 5000))]);
    const next = async () => { while (k < list.length && !dead) { const n = list[k++]; await G.pic(n[0], n[1]); if (++got === first) ok(); if (got < first) tx.textContent = `Fetching the scene\u2026 ${Math.round(got / first * 100)}%`; } };
    for (let i = 0; i < 6; i++) next();
    await Promise.race([enough, new Promise((r) => setTimeout(r, 12000))]); if (!rush) await heard;
  }
  /* FGO opens every numbered section with a card of its own; the scripts don't mention it (cards.js draws them, chimes.js
     has their sound). Enhanced gives one to the prologues and interludes too. The pictures of the scene come in meanwhile.
     A section whose script brings a card, at whatever place, doesn't get a second. A tap goes on. */
  function opener(steps) {
    if (!R.card || titled || !window.FGL_CARDS || (O.fx !== "more" && !/^Section /.test(R.card.label || ""))) return null; const id = window.FGL_CARDS.name(), card = (c) => stage.run([c, id]);
    return (async () => { gone(true); for (const f of window.FGL_MOMENTS.slow("sectionCard")) f(); const pics = preload(steps); await card("fowardEffect"); const hush = snd.chord(window.FGL_CARDS.kind()); await pause(stage.left("front", null, id) || 6000); card("fowardEffectDestroy"); hush(); if (dead || skip) return; tx.textContent = "Fetching the scene\u2026"; const late = setTimeout(() => gone(false), 300); await pics; clearTimeout(late); })();
  }
  async function start() {
    nm.classList.add("no"); tx.textContent = "Fetching the scene\u2026"; gone(false);
    try {
      const got = await Promise.all(R.scripts.map(getScript)), texts = got.map((x) => x[0]);
      if (R.jp && got.every((x) => x[1])) { root.lang = "en"; }
      all = texts.map((t) => parse(t, O)); titled = texts.some((t) => /bit_(quest|chapter)start/.test(t));
    } catch (e) { if (dead) return; gone(true); end("The scene didn't load", "Atlas Academy didn't answer. Check your connection and try again.", true); return; }
    if (dead) return;
    if (O.text) { gone(true); return prose(); }
    const ids = []; all.forEach((x) => each(x, (a) => ids.push(G.figure(a, O)))); await G.metas(ids);
    let at = R.from || {s: 0};
    for (let n = at.s; n < all.length; n++) {
      if (dead || parked) return; const steps = all[n], back = goal; if (back) { goal = null; trail = trail.filter((x) => x.s < n); log = log.filter((x) => x.s < n); }
      now = n; said = 0; of = 0; picked = []; tune = null; live = atLine = false; loops.clear(); tried.clear(); each(steps, null, () => { of++; }); rush = n === at.s && at.n > 1 ? at.n : 0; again = at.c || []; root.classList.toggle("rush", rush > 0);
      if (!rush) R.onSpot({s: n, n: 0, c: [], of: of}); if (R.names) $(".rbar b").textContent = R.names[n];
      part = (/(\d+)\.txt/.exec(R.scripts[n]) || ["", ""])[1]; flags = {}; skip = false; snd.hush(0); stage.reset(); curtain(steps); tear(); window.FGL_CARD = R.card && {...R.card, more: O.fx === "more"}; fit(); nmt.textContent = ""; nm.classList.add("no"); dlg.classList.remove("dark"); steps1();
      const open1 = n === 0 && !rush && !back && !at.n && opener(steps); if (open1) await open1; else { if (!back) { tx.textContent = "Fetching the scene\u2026"; gone(false); } await preload(steps); } if (dead) return;
      if (!skip) { gone(!rush); await walk(steps); }
      if (rush === LAST && !live && !skip && !goal) { let k = trail.length - 1; while (k > 0 && trail[k].on) k--; if (trail[k] && trail[k].s === n) goal = {...trail[k]}; } // that was only to find its last text
      if (goal) { at = goal; n = at.s - 1; continue; }
      if (rush) land(); // the scene has become shorter since
      if (!dead && !parked) R.onScene(n); at = {s: -1};
    }
    if (!dead && !parked) finish();
  }
  const finish = () => { R.onDone(); snd.hush(.6); stage.dark(); gone(true); over(); };
  const over = () => R.over ? end(R.over.title, R.over.text, false) : end("End of this section", R.title, false);
  function end(h, p, bad) {
    shut(); const el = document.createElement("div"); el.className = "end";
    el.innerHTML = `<div class="panel">${!bad && R.over && R.over.pic ? `<img src="${esc(R.over.pic)}" alt="">` : ""}<h2>${esc(h)}</h2><p>${esc(p)}</p><div class="acts">${!bad && R.next ? `<button type="button" class="btn go" data-r="next">Next: ${esc(R.next.title)}</button>` : ""}${bad ? '<button type="button" class="btn go" data-r="again">Try again</button>' : ""}<button type="button" class="btn" data-r="close">${esc(R.back || "Back to the chapter")}</button></div></div>`;
    root.append(el); el.querySelector("button").focus();
  }
  function shut() { if (panel) { panel.remove(); panel = null; root.classList.remove("logging"); root.focus({preventScroll: true}); } }
  function side(cls, inner, style) { shut(); panel = document.createElement("aside"); panel.className = cls; if (style) panel.style.cssText = style; panel.innerHTML = '<button type="button" class="btn close" data-r="shut">Close</button>' + inner; root.append(panel); root.classList.toggle("logging", cls === "back"); panel.tabIndex = -1; panel.focus({preventScroll: true}); }
  const flat = (steps) => steps.map((s) => s.k === "say" ? `${s.who ? `<dt>${esc(s.who)}</dt>` : ""}<dd>${html(s.ps)}</dd>` : s.k === "pick" ? s.picks.map((p) => `<dd class="me">${html(p.t)}</dd>${flat(p.then)}`).join("") : "").join("");
  /* the log: a name once, then everything they say in quotes; your own answers in red */
  function backlog() {
    let was = null; side("back", `<dl aria-label="What was said so far">${log.map((l) => { const n = !l.me && l.who && l.who !== was ? `<dt>${esc(l.who)}</dt>` : ""; was = l.me ? was : l.who; return l.me ? `<dd class="me">Select<span>${l.h}</span></dd>` : `${n}<dd>${l.who ? "\u201c" : ""}${l.h}<span class="kw">${l.who ? "\u201d" : ""}${R.keep ? `<button type="button" class="kp" data-keep="${log.indexOf(l)}" aria-pressed="${R.kept(l.s, l.n)}" aria-label="Keep this line" title="Keep this line">${ICON.star}</button>` : ""}</span></dd>`; }).join("")}</dl>`);
    panel.scrollTop = panel.scrollHeight;
  }
  // a line worth finding back: with its star in the log, or K for the one on the screen
  function hold1(l) { if (!l || !R.keep || l.me) return false; const on = R.keep({s: l.s, n: l.n, c: l.c, who: l.who, t: l.t}); note(on ? "Line kept, it\u2019s in your collection" : "Line let go"); return on; }
  function prose() { stop(); parked = true; side("log full", `<h2>${esc(R.title)}</h2><dl>${all.map(flat).join("")}</dl><div class="acts"><button type="button" class="btn go" data-r="done">Mark as read</button></div>`); panel.dataset.prose = 1; }
  function close(stay) {
    if (dead) return; dead = true; clearTimeout(nap); document.removeEventListener("fullscreenchange", showFull); if (stay !== true && isFull()) document.exitFullscreen(); snd.hush(0); snd.drop(); stage.close(); if (typing) typing(); if (wake) wake(); if (held) held(); if (drop) drop();
    removeEventListener("resize", fit); removeEventListener("keydown", key, true); root.onclick = root.oninput = root.onwheel = root.onpointermove = root.onpointerdown = null; root.hidden = true; root.innerHTML = ""; document.body.classList.remove("reading"); G.forget();
    if (before && before.isConnected) before.focus({preventScroll: true}); R.onClose();
  }
  /* skipping goes quiet at once and plays nothing of what it passes, like the game */
  const stop = () => { skip = true; snd.hush(0); snd.drop(); stage.dark(); gone(true); if (typing) typing(); if (wake) wake(); if (held) held(); if (drop) drop(); };
  const goBack = () => { const t = behind(); if (goal || panel || !t || $(".end")) return; goal = {...t}; stop(); };
  const goOn = () => { if (inChoice || panel || rush || skip || !all.length || $(".end")) return; root.classList.remove("hideui"); live = true; rush = said + 1; steps1(); if (typing) typing(); if (wake) wake(); if (held) held(); };
  const skipScene = () => { if (all.length && !skip && !$(".end")) stop(); };
  const step = () => { if (root.classList.contains("hideui")) { root.classList.remove("hideui"); return; } if (inChoice || panel) return; if (typing) typing(); else if (wake) wake(); };
  root.onclick = (e) => {
    const kp = e.target.closest("[data-keep]"); if (kp) { snd.click("tap"); kp.setAttribute("aria-pressed", hold1(log[+kp.dataset.keep])); return; }
    const hard = e.target.closest(".gw"); if (hard && !panel) { snd.click("tap"); return tell(hard); }
    const b = e.target.closest("[data-r]"), k = b && b.dataset.r, sg = e.target.closest("[data-seg] button"); if ((k || sg) && !/^(prev|ahead|sound)$/.test(k)) snd.click("tap");
    if (sg) { const x = sg.parentElement.dataset.seg; put(x, x === "calm" || x === "help" ? sg.value === "true" : x === "fx" ? sg.value : +sg.value); stage.refresh(); sync(); return; }
    if (!b) { if (e.target.closest(".log,.card,.tip,.side,.end,.pick,.ctl,.grip") || (e.target.closest(".back") && String(getSelection()))) return; const n = e.target.closest(".nm.has"); if (n) { const l = R.lore(who); if (l) side("card", l.html, "--cl:" + l.cl); return; } if (panel && !panel.dataset.prose) return shut(); return step(); }
    if (k === "close") close();
    else if (k === "shut") { if (panel.dataset.prose) close(); else shut(); }
    else if (k === "auto") { auto = !auto; b.setAttribute("aria-pressed", auto); if (auto && wake && !typing) { const w = wake; if (snd.voice()) snd.ended("voice", 25000).then(() => { if (auto && wake === w) w(); }); else w(); } }
    else if (k === "sound") mute();
    else if (k === "prev") goBack(); else if (k === "ahead") goOn();
    else if (k === "hide") root.classList.add("hideui");
    else if (k === "log") backlog();
    else if (k === "set") { if (panel && panel.classList.contains("side")) shut(); else settings(); }
    else if (k === "full") full(); else if (k === "wide") theater(); else if (k === "fx") swap();
    else if (k === "reset") { for (const x in START) if (x !== "ways") put(x, START[x]); fit(); stage.refresh(); sync(); }
    else if (k === "text") { if (all.length) prose(); }
    else if (k === "skip") skipScene();
    else if (k === "done") { R.onDone(true); shut(); over(); }
    else if (k === "next") { const n = R.next; close(true); n.go(); }
    else if (k === "again") { const again = R; close(true); open(again); }
    if (!dead && e.detail > 0 && b.closest(".ctl") && !panel) root.focus({preventScroll: true}); // so the space bar goes on with the story
  };
  // the answer the keyboard is on lights up only once a key was used
  root.onpointerdown = () => root.classList.remove("keys");
  const key = (e) => {
    root.classList.add("keys");
    if (e.key === "Escape") { e.preventDefault(); if (panel && !panel.dataset.prose) shut(); else close(); return; }
    if ((e.target.matches && e.target.matches("input")) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest && e.target.closest("#reader button,#reader a") && (e.key === "Enter" || e.key === " ")) return;
    if (!panel && e.target.closest && e.target.closest(".gw") && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); return tell(e.target.closest(".gw")); }
    const k = e.key.toLowerCase(); if (k === "m") return mute(); if (k === "f") return full(); if (k === "t") return theater(); if (k === "e") return swap();
    if (panel) { if (panel.classList.contains("tip") && (e.key === " " || e.key === "Enter")) { e.preventDefault(); shut(); } return; } if (k === "l") return backlog();
    if (k === "w") return tell($(".gw")); if (k === "k" && atLine) { hold1(log[log.length - 1]); return; }
    if (inChoice && /^arrow(up|down)$/.test(k)) { e.preventDefault(); const l = [...root.querySelectorAll(".pick button")], n = l.indexOf(document.activeElement); if (l.length) l[n < 0 ? 0 : (n + (k === "arrowup" ? l.length - 1 : 1)) % l.length].focus(); return; }
    if (e.key === "ArrowLeft") { e.preventDefault(); return goBack(); }
    if (e.key === "ArrowRight") { e.preventDefault(); return goOn(); }
    if (e.key === " " || e.key === "Enter") { e.preventDefault(); step(); }
  };
  root.onwheel = (e) => { if (e.deltaY < -20 && !panel && log.length && !$(".end")) backlog(); }; // scrolling up looks back
  addEventListener("keydown", key, true); start();
  return {look: () => ({...stage.look(), sounds: snd.now(), typing: !!typing, waiting: !!wake, held: !!held, choice: inChoice, who: who, over: !!$(".end")}), close: close};
}
window.FGL_READER = {open: open, parse: parse, plain: plain};
})();
