/* Fate/Grand Librorum: the story reader.
   Plays a scene script from Atlas Academy the way the game does: backgrounds, figures with their faces, names, typed
   text, choices, music and sounds. parse() turns the script into a list of steps, and the player walks through it.
   The same steps make the plain-text view and the log. Tags we don't know are skipped, so an unknown effect never
   stops a scene. */
(() => {
"use strict";
const ST = "https://static.atlasacademy.io/NA/", API = "https://api.atlasacademy.io/raw/NA/svtScript";
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const num = (s, d) => { const n = parseFloat(s); return Number.isFinite(n) ? n : d; };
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
      if ((m = /^？(\d+)(?:，([^：]*))?：(.*)$/.exec(l))) {
        const picks = [];
        while ((m = /^？(\d+)(?:，([^：]*))?：(.*)$/.exec((lines[i] || "").trim()))) {
          i++;
          picks.push({t: pieces(m[3], o), go: (m[2] || "").trim().split(/\s+/).filter(Boolean)[0] || "", then: block((x) => /^？(\d+|！)/.test(x))});
        }
        if (/^？！/.test((lines[i] || "").trim())) i++;
        if (!only || (only === "masterFemale") === !!o.female) out.push({k: "pick", picks: picks});
        only = ""; continue;
      }
      if (/^？！/.test(l)) { i++; continue; }
      if ((m = /^\[selectionUse\s+(master(?:Fem|M)ale)/.exec(l))) { only = m[1]; i++; continue; } // the next choice is for one Master only
      if (l[0] === "＠") {
        let who = l.slice(1).trim(), slot = "";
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
        const parts = buf.split(/\[(?:k|page|q)\]/), rest = parts.pop();
        parts.forEach((p) => { const ps = pieces(p.replace(/\n/g, "[r]"), o); if (ps.some((x) => (x.t && x.t.trim()) || x.dash || x.pic)) out.push({k: "say", who: who, slot: slot, ps: ps}); else ps.forEach((x) => x.cmd && out.push({k: "cmd", a: x.cmd})); });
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
function html(ps) {
  return ps.filter((p) => !p.cmd).map((p) => {
    if (p.br) return "<br>";
    const st = (p.c ? "color:" + p.c + ";" : "") + (SIZES[p.s] ? "font-size:" + SIZES[p.s] : "");
    if (p.pic) return `<img class="word" src="${ST}Marks/${esc(p.pic)}.png" alt="(words nobody can read)">`;
    if (p.dash) return `<span class="line" style="width:${Math.min(16, p.dash * 1.1)}em;${st}"></span>`;
    const t = p.ruby ? `<ruby>${esc(p.t)}<rt>${esc(p.ruby)}</rt></ruby>` : esc(p.t);
    return st ? `<span style="${st}">${t}</span>` : t;
  }).join("");
}

const POS = [[-256, 0], [0, 0], [256, 0], [-438, 0], [438, 0], [-512, 0], [512, 0]];
const at = (s) => { if (s == null) return null; if (/,/.test(s)) { const [x, y] = s.split(","); return [num(x, 0), num(y, 0)]; } return POS[+s] || [0, 0]; };

/* open({title, scripts: [url], opts, lore(name) -> html or "", onDone, next: {title, go} | null, onClose}) */
function open(R) {
  const root = document.getElementById("reader"), before = document.activeElement, O = R.opts;
  root.innerHTML = `<div class="stage" aria-hidden="true"><div class="cam"><div class="bg" data-bg="0"></div><div class="bg" data-bg="1" style="opacity:0"></div><div class="figs"></div></div><div class="fr"></div><div class="veil"></div></div>
    <div class="dlg gone"><button type="button" class="nm"></button><div class="tx" aria-live="polite"></div></div>
    <div class="rbar"><b>${esc(R.title)}</b><button type="button" data-r="auto" aria-pressed="false">Auto</button><button type="button" data-r="log">Log</button><button type="button" data-r="text">Read as text</button><button type="button" data-r="hide">Hide text</button><button type="button" data-r="sound" aria-pressed="${!!O.sound}">Sound</button><button type="button" data-r="skip">Skip scene</button><button type="button" data-r="close">Close</button></div>`;
  root.hidden = false; root.className = ""; document.body.classList.add("reading"); root.tabIndex = -1; root.focus({preventScroll: true});
  const $ = (s) => root.querySelector(s), stage = $(".stage"), cam = $(".cam"), figs = $(".figs"), veil = $(".veil"), fr = $(".fr"), dlg = $(".dlg"), nm = $(".nm"), tx = $(".tx");
  let dead = false, wake = null, fast = false, auto = false, wide = 1, log = [], who = "", bgi = 0, typing = null, panel = null, inChoice = false;
  const slots = {}, meta = {}, snd = {bgm: null, bgmName: "", se: {}}, runs = {id: 0};
  const fit = () => {
    const w = innerWidth, h = innerHeight, tall = w / h < 1.1;
    // fill the window; on a tall phone, show the picture's middle above the text instead of cutting it to a strip
    const s = tall ? Math.max(w / 760, h * .62 / 626) : Math.max(w / 1344, h / 626);
    wide = s; stage.style.transform = `scale(${s}) translate(-50%,${tall ? "-68%" : "-50%"})`;
  };
  fit(); addEventListener("resize", fit);
  const sleep = (ms) => fast || dead ? Promise.resolve() : new Promise((r) => { const t = setTimeout(done, ms); function done() { clearTimeout(t); if (wake === done) wake = null; r(); } wake = done; });
  const click = () => new Promise((r) => { if (dead) return r(); let t = 0; const done = () => { clearTimeout(t); if (wake === done) wake = null; r(); }; wake = done; if (auto) t = setTimeout(done, 1100 + tx.textContent.length * 34); });

  /* sound */
  const play = (url, loop, vol) => { const a = new Audio(url); a.loop = loop; a.volume = vol; a.muted = !O.sound; a.play().catch(() => {}); return a; };
  const fadeOut = (a, s) => { if (!a) return; const v = a.volume, t0 = performance.now(); const f = () => { const k = (performance.now() - t0) / (s * 1000 || 1); if (k >= 1) { a.pause(); return; } a.volume = Math.max(0, v * (1 - k)); setTimeout(f, 40); }; f(); };
  const hush = () => { fadeOut(snd.bgm, .4); snd.bgm = null; snd.bgmName = ""; Object.values(snd.se).forEach((a) => a.pause()); snd.se = {}; };

  /* figures */
  async function metas(ids) {
    const want = ids.filter((x) => !meta[x]); if (!want.length) return;
    want.forEach((x) => { meta[x] = {faceX: 384, faceY: 149, offsetX: 0, offsetY: 0, extendData: {}}; });
    for (let k = 0; k < want.length; k += 30) {
      try { (await (await fetch(API + "?" + want.slice(k, k + 30).map((x) => "charaId=" + x).join("&"))).json()).forEach((m) => { meta[m.id] = m; }); } catch (e) { /* the usual face place stands in */ }
    }
  }
  const slot = (id) => { if (!slots[id]) { const el = document.createElement("div"); el.className = "fig"; el.innerHTML = '<div class="bd"></div><div class="fc"></div>'; figs.append(el); slots[id] = {el: el, x: 0, y: 0, sc: 1, on: false, name: ""}; } return slots[id]; };
  const place = (f, t) => { f.el.style.transitionDuration = (fast ? 0 : t || 0) + "s"; f.el.style.transform = `translate(${f.x - (f.kind === "chara" && meta[f.id] ? meta[f.id].offsetX || 0 : 0)}px,${-f.y}px) scale(${f.sc})`; };
  const vis = (f, o, t) => { f.on = o > 0; f.el.style.transitionDuration = (fast ? 0 : t || 0) + "s"; void f.el.offsetWidth; f.el.style.opacity = o; };
  const face = (f, n) => {
    f.face = n; const el = f.el.querySelector(".fc"), m = meta[f.id]; if (!m || f.kind !== "chara") { el.style.cssText = "display:none"; return; }
    if (!n) { el.style.cssText = "display:none"; return; }
    const e = m.extendData || {}, r = e.faceSizeRect, w = r ? r.x : e.faceSize || 256, h = r ? r.y : e.faceSize || 256, per = Math.max(1, Math.floor(1024 / w));
    el.style.cssText = `left:${m.faceX}px;top:${m.faceY}px;width:${w}px;height:${h}px;background-image:url("${f.url}");background-position:${-((n - 1) % per) * w}px ${-(768 + Math.floor((n - 1) / per) * h)}px`;
  };
  const setFig = (id, kind, ref, name) => {
    const f = slot(id); f.kind = kind; f.id = ref; f.name = name || ""; f.x = 0; f.y = 0; f.sc = 1;
    f.url = kind === "chara" ? `${ST}CharaFigure/${ref}/${ref}_merged.png` : kind === "scene" ? `${ST}Back/back${ref}.png` : `${ST}Image/${ref}/${ref}.png`;
    f.el.className = "fig" + (kind === "chara" ? "" : " pic"); f.el.style.transitionDuration = "0s"; f.el.style.opacity = 0; f.on = false;
    const b = f.el.querySelector(".bd"); b.style.backgroundImage = `url("${f.url}")`;
    if (kind !== "chara") { b.style.backgroundPosition = "center"; b.style.backgroundSize = kind === "scene" ? "1024px 626px" : "contain"; }
    face(f, 0); place(f, 0);
  };
  const lit = (id) => { for (const k in slots) slots[k].el.classList.toggle("off", !!id && k !== id && slots[k].kind === "chara" && k !== "com"); };
  const bg = (n, t) => { const a = root.querySelector(`[data-bg="${bgi}"]`), b = root.querySelector(`[data-bg="${bgi = 1 - bgi}"]`); b.style.backgroundImage = `url("${ST}Back/back${n}_1344_626.png"),url("${ST}Back/back${n}.png")`; const d = fast ? "0s" : (t || 0) + "s"; a.style.transitionDuration = b.style.transitionDuration = d; b.style.opacity = 1; a.style.opacity = 0; };
  const curtain = (o, color, t) => { veil.style.background = color === "white" ? "#fff" : "#000"; veil.style.transition = `opacity ${fast ? 0 : t}s linear`; void veil.offsetWidth; veil.style.opacity = o; };
  const shake = (el, s) => { if (fast || matchMedia("(prefers-reduced-motion:reduce)").matches) return; el.animate([0, 7, -7, 5, -5, 0].map((x) => ({translate: x + "px " + x / 2 + "px"})), {duration: 220, iterations: Math.max(1, Math.min(8, Math.round((s || .4) / .22)))}); };

  async function run(a) {
    const c = a[0], f = a[1] && slots[a[1]];
    switch (c) {
      case "scene": bg(a[1], num(a[2], 0)); break;
      case "charaSet": case "charaChange": { const was = c === "charaChange" && f ? {x: f.x, y: f.y, on: f.on, sc: f.sc} : null; setFig(a[1], "chara", a[2], a[4]); if (was) { const g = slots[a[1]]; g.x = was.x; g.y = was.y; g.sc = was.sc; place(g, 0); if (was.on) vis(g, 1, num(a[5], .2)); } break; }
      case "masterSet": setFig(a[1], "chara", O.female ? a[3] : a[2], O.name); break;
      case "masterScene": bg(O.female ? a[2] : a[1], num(a[3], 0)); break;
      case "imageSet": case "verticalImageSet": case "horizontalImageSet": setFig(a[1], "image", a[2]); break;
      case "sceneSet": setFig(a[1], "scene", a[2]); break;
      case "charaFace": case "charaFaceFade": if (f) face(f, +a[2] || 0); break;
      case "charaCrossFade": if (f) { const g = f; g.id = a[2]; g.url = `${ST}CharaFigure/${a[2]}/${a[2]}_merged.png`; g.el.querySelector(".bd").style.backgroundImage = `url("${g.url}")`; await metas([a[2]]); face(g, +a[3] || 0); place(g, 0); } break;
      case "charaFadein": case "overlayFadein": if (f) { const p = at(a[3]); if (p) { f.x = p[0]; f.y = p[1]; } place(f, 0); vis(f, 1, num(a[2], .2)); } break;
      case "charaFadeinFSL": case "charaFadeinFSR": case "charaFadeinFSSideL": case "charaFadeinFSSideR": if (f) { const p = at(a[3]) || [0, 0]; f.x = p[0]; f.y = p[1]; place(f, 0); vis(f, 1, num(a[2], .2)); } break;
      case "charaPut": case "charaPutFSL": case "charaPutFSR": if (f) { const p = at(a[2]) || [0, 0]; f.x = p[0]; f.y = p[1]; place(f, 0); vis(f, 1, 0); } break;
      case "charaFadeout": case "overlayFadeout": if (f) vis(f, 0, num(a[2], .2)); break;
      case "charaFadeTime": if (f) vis(f, num(a[3], 1), num(a[2], .2)); break;
      case "charaClear": if (f) vis(f, 0, 0); break;
      case "charaMove": case "charaMoveEase": case "charaMoveFSL": case "charaMoveFSR": if (f) { const p = at(a[2]) || [0, 0]; f.x = p[0]; f.y = p[1]; place(f, num(a[3], .3)); } break;
      case "charaMoveReturn": case "charaMoveReturnFSL": case "charaMoveReturnFSR": case "charaAttack": if (f && !fast) { const p = at(a[2]) || [0, 0]; f.el.animate([{translate: "0 0"}, {translate: `${p[0] - f.x}px ${f.y - p[1]}px`}, {translate: "0 0"}], {duration: num(a[3], .3) * 1000}); } break;
      case "charaScale": if (f) { f.sc = num(a[2], 1); place(f, 0); } break;
      case "charaMoveScale": if (f) { f.sc = num(a[2], 1); place(f, num(a[3], .3)); } break;
      case "charaDepth": if (f) f.el.style.zIndex = 20 - num(a[2], 0); break;
      case "charaLayer": break;
      case "charaFilter": if (f) f.el.classList.toggle("sil", a[2] === "silhouette"); break;
      case "charaTalk": if (a[1] === "off" || a[1] === "on" || a[1] === "depthOn" || a[1] === "depthOff") lit(""); else lit(a[1]); break;
      case "charaShake": if (f) shake(f.el, num(a[5], .4)); break;
      case "messageShake": shake(dlg, .4); break;
      // someone on the communicator: a small screen above the scene
      case "communicationChara": case "communicationCharaLoop": { setFig("com", "chara", a[1]); await metas([a[1]]); const g = slots.com; g.el.classList.add("com"); g.x = -300; g.y = -10; g.sc = .8; face(g, +a[5] || 0); place(g, 0); vis(g, 1, .2); break; }
      case "communicationCharaFace": if (slots.com) face(slots.com, +a[1] || 0); break;
      case "communicationCharaClear": if (slots.com) vis(slots.com, 0, .2); break;
      case "shake": shake(cam, num(a[4], .4)); break;
      case "fadein": case "maskin": curtain(0, a[1], num(a[2], .5)); break;
      case "fadeout": case "maskout": gone(true); curtain(1, a[1], num(a[2], .5)); break;
      case "wipein": curtain(0, "black", num(a[2], .5)); break;
      case "wipeout": gone(true); curtain(1, "black", num(a[2], .5)); break;
      case "flashin": if (!fast) { curtain(.75, "white", 0); curtain(0, "white", .5); } break;
      case "wait": await sleep(/^[\d.]+$/.test(a[1] || "") ? num(a[1], 0) * 1000 : 450); break;
      case "wt": await sleep(num(a[1], 0) * 1000); break;
      case "bgm": case "jingle": if (a[1] && a[1] !== snd.bgmName) { fadeOut(snd.bgm, .6); snd.bgmName = a[1]; snd.bgm = play(`${ST}Audio/Bgm/${a[1]}/${a[1]}.mp3`, c === "bgm", .45 * num(a[3], 1)); } break;
      case "bgmStop": if (snd.bgm && (!a[1] || a[1] === snd.bgmName)) { fadeOut(snd.bgm, num(a[2], .5)); snd.bgm = null; snd.bgmName = ""; } break;
      case "se": case "seLoop": if (!fast) snd.se[a[1]] = play(`${ST}Audio/${/^ba/.test(a[1]) ? "Battle" : /^ad/.test(a[1]) ? "SE" : /^21/.test(a[1]) ? "SE_21" : "ResidentSE"}/${a[1]}.mp3`, c === "seLoop", .5); break;
      case "cueSe": if (!fast && a[2]) snd.se[a[2]] = play(`${ST}Audio/${a[1]}/${a[2]}.mp3`, false, .5); break;
      case "seStop": case "cueSeStop": if (snd.se[a[1]]) { fadeOut(snd.se[a[1]], num(a[2], .2)); delete snd.se[a[1]]; } break;
      case "seVolume": if (snd.se[a[1]]) snd.se[a[1]].volume = Math.max(0, Math.min(1, num(a[3], 1) * .5)); break;
      case "soundStopAll": case "soundStopAllFade": hush(); break;
      case "pictureFrame": case "pictureFrameTop": fr.style.backgroundImage = a[1] ? `url("${ST}Image/${a[1]}/${a[1]}.png")` : ""; break;
      case "cameraMove": { const p = at(a[2]) || [0, 0], s = num(a[3], 1); cam.style.transition = `transform ${fast ? 0 : num(a[1], .3)}s ease-out`; cam.style.transform = `scale(${s}) translate(${-p[0]}px,${p[1]}px)`; break; }
      case "cameraHome": cam.style.transition = `transform ${fast ? 0 : num(a[1], .3)}s ease-out`; cam.style.transform = ""; break;
      case "cameraFilter": cam.style.filter = a[1] === "gray" ? "grayscale(1)" : ""; break;
      case "messageOff": case "clear": gone(true); break;
    }
  }
  const gone = (v) => dlg.classList.toggle("gone", v);

  async function say(s) {
    who = s.who; log.push({who: s.who, h: html(s.ps)});
    if (fast) { for (const p of s.ps) if (p.cmd) await run(p.cmd); return; }
    nm.textContent = s.who; const has = !!(s.who && R.lore(s.who)); nm.classList.toggle("has", has); nm.tabIndex = has ? 0 : -1; if (has) nm.setAttribute("aria-label", s.who + ", open lore"); else nm.removeAttribute("aria-label");
    if (s.slot) lit(s.slot);
    tx.classList.remove("done"); tx.innerHTML = html(s.ps); gone(false);
    for (const p of s.ps) if (p.cmd && p.cmd[0] !== "wt") run(p.cmd);
    // the whole text is laid out at once and uncovered letter by letter, so words never jump to the next line
    const walk = document.createTreeWalker(tx, NodeFilter.SHOW_TEXT), nodes = []; while (walk.nextNode()) if (!walk.currentNode.parentElement.closest("rt")) nodes.push(walk.currentNode);
    if (O.speed > 0) {
      const parts = nodes.map((n) => { const h = document.createElement("span"); h.className = "h"; h.textContent = n.data; const full = n.data; n.data = ""; n.after(h); return {n: n, h: h, full: full}; });
      const total = parts.reduce((a, p) => a + p.full.length, 0);
      await new Promise((r) => {
        const t0 = performance.now(); let raf = 0;
        const show = (k) => { for (const p of parts) { const m = Math.max(0, Math.min(p.full.length, k)); if (p.n.data.length !== m) { p.n.data = p.full.slice(0, m); p.h.textContent = p.full.slice(m); } k -= p.full.length; } };
        const end = () => { cancelAnimationFrame(raf); show(1e9); typing = null; r(); };
        typing = end;
        const tick = () => { const k = Math.floor((performance.now() - t0) / 1000 * O.speed); if (k >= total || dead) return end(); show(k); raf = requestAnimationFrame(tick); };
        tick();
      });
    }
    if (dead || fast) return;
    tx.classList.add("done"); await click(); tx.classList.remove("done");
  }
  async function pick(s) {
    fast = false; inChoice = true;
    const box = document.createElement("div"); box.className = "pick";
    box.innerHTML = s.picks.map((p, i) => `<button type="button" data-p="${i}">${html(p.t)}</button>`).join(""); root.append(box);
    // someone tapping quickly through the text must not land on a choice they haven't read
    const ready = performance.now() + 450; setTimeout(() => { const b = box.querySelector("button"); if (box.isConnected && b) b.focus({preventScroll: true}); }, 450);
    const n = await new Promise((r) => { box.addEventListener("click", (e) => { const b = e.target.closest("[data-p]"); if (b && (performance.now() > ready || fast)) { e.stopPropagation(); r(+b.dataset.p); } }); s.drop = () => r(0); });
    s.drop = null; box.remove(); inChoice = false; root.focus({preventScroll: true}); log.push({me: true, h: html(s.picks[n].t)}); return s.picks[n];
  }
  async function walk(steps, all) {
    for (let k = 0; k < steps.length && !dead; k++) {
      const s = steps[k];
      if (s.k === "say") await say(s);
      else if (s.k === "pick") {
        if (fast === "end") continue;
        const p = await pick(s);
        const to = await walk(p.then, all) || p.go;
        if (to) { const j = steps.findIndex((x) => x.k === "cmd" && x.a[0] === "label" && x.a[1] === to); if (j >= 0) k = j; else return to; }
      } else {
        const c = s.a[0];
        if (c === "end") return "";
        const to = c === "branch" ? s.a[1] : c === "masterBranch" ? s.a[O.female ? 2 : 1] : "";
        if (to) { const j = steps.findIndex((x) => x.k === "cmd" && x.a[0] === "label" && x.a[1] === to); if (j >= 0) { if (j < k && ++runs.id > 50) continue; k = j; } else return to; }
        else await run(s.a);
      }
    }
    return "";
  }

  const gather = (steps, ids) => { steps.forEach((s) => { if (s.k === "pick") s.picks.forEach((p) => gather(p.then, ids)); else (s.k === "cmd" ? [s.a] : s.ps.filter((p) => p.cmd).map((p) => p.cmd)).forEach((a) => { if (a[0] === "charaSet" || a[0] === "charaChange" || a[0] === "charaCrossFade") ids.add(a[2]); if (/^communicationChara(Loop)?$/.test(a[0])) ids.add(a[1]); if (a[0] === "masterSet") { ids.add(a[2]); ids.add(a[3]); } }); }); return ids; };
  let all = [];
  // the pictures of the scene, fetched before it starts so that figures and places don't pop in late (6 seconds at most)
  async function preload() {
    const urls = new Set(), see = (a) => { if (/^chara(Set|Change|CrossFade)$/.test(a[0])) urls.add(`${ST}CharaFigure/${a[2]}/${a[2]}_merged.png`); else if (/^communicationChara(Loop)?$/.test(a[0])) urls.add(`${ST}CharaFigure/${a[1]}/${a[1]}_merged.png`); else if (a[0] === "scene") urls.add(`${ST}Back/back${a[1]}_1344_626.png`); };
    const dig = (steps) => steps.forEach((s) => { if (s.k === "cmd") see(s.a); else if (s.k === "pick") s.picks.forEach((p) => dig(p.then)); }); all.forEach(dig);
    await Promise.race([new Promise((r) => setTimeout(r, 6000)), Promise.all([...urls].map((u) => new Promise((r) => { const i = new Image(); i.onload = i.onerror = r; i.src = u; })))]);
  }
  async function start() {
    tx.textContent = "Fetching the scene\u2026"; gone(false);
    try {
      const texts = await Promise.all(R.scripts.map(async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(r.status); return r.text(); }));
      all = texts.map((t) => parse(t, O));
    } catch (e) { if (dead) return; gone(true); end("The scene didn't load", "Atlas Academy didn't answer. Check your connection and try again.", true); return; }
    await metas([...all.reduce((s, x) => gather(x, s), new Set())]);
    if (dead) return;
    if (O.text) { gone(true); return prose(); }
    await preload(); if (dead) return; gone(true);
    for (const steps of all) {
      if (dead) return;
      for (const k in slots) { slots[k].el.remove(); delete slots[k]; } cam.style.transform = ""; cam.style.filter = ""; fr.style.backgroundImage = "";
      await walk(steps, steps);
    }
    if (dead) return; finish();
  }
  const finish = () => { R.onDone(); hush(); gone(true); end("End of this section", R.title, false); };
  function end(h, p, bad) {
    shut(); const el = document.createElement("div"); el.className = "end";
    el.innerHTML = `<h2>${esc(h)}</h2><p>${esc(p)}</p><div class="acts">${!bad && R.next ? `<button type="button" class="btn go" data-r="next">Next: ${esc(R.next.title)}</button>` : ""}${bad ? '<button type="button" class="btn go" data-r="again">Try again</button>' : ""}<button type="button" class="btn" data-r="close">Back to the chapter</button></div>`;
    root.append(el); el.querySelector("button").focus();
  }
  function shut() { if (panel) { panel.remove(); panel = null; root.focus({preventScroll: true}); } }
  function side(cls, inner, style) { shut(); panel = document.createElement("aside"); panel.className = cls; if (style) panel.style.cssText = style; panel.innerHTML = '<button type="button" class="close" data-r="shut">Close</button>' + inner; root.append(panel); panel.querySelector(".close").focus(); }
  const flat = (steps) => steps.map((s) => s.k === "say" ? `${s.who ? `<dt>${esc(s.who)}</dt>` : ""}<dd>${html(s.ps)}</dd>` : s.k === "pick" ? s.picks.map((p) => `<dd class="me">${html(p.t)}</dd>${flat(p.then)}`).join("") : "").join("");
  function prose() { dlgStop(); side("log full paper", `<h2>${esc(R.title)}</h2><dl>${all.map(flat).join("")}</dl><div class="acts"><button type="button" class="btn go" data-r="done">Mark as read</button></div>`); panel.dataset.prose = 1; }
  function dlgStop() { hush(); }
  function close() {
    if (dead) return; dead = true; hush(); if (typing) typing(); if (wake) wake();
    removeEventListener("resize", fit); removeEventListener("keydown", key, true); root.onclick = null; root.hidden = true; root.innerHTML = ""; document.body.classList.remove("reading");
    if (before && before.isConnected) before.focus({preventScroll: true}); R.onClose();
  }
  const step = () => { if (root.classList.contains("hideui")) { root.classList.remove("hideui"); return; } if (inChoice || panel) return; if (typing) typing(); else if (wake) wake(); };
  root.onclick = (e) => {
    const b = e.target.closest("[data-r]"), k = b && b.dataset.r;
    if (!b) { if (e.target.closest(".log,.card,.end,.pick")) return; const n = e.target.closest(".nm.has"); if (n) { const l = R.lore(who); if (l) side("card paper", l.html, "--cl:" + l.cl); return; } if (panel && !panel.dataset.prose) return shut(); return step(); }
    if (k === "close") close();
    else if (k === "shut") { if (panel.dataset.prose) close(); else shut(); }
    else if (k === "auto") { auto = !auto; b.setAttribute("aria-pressed", auto); if (auto && wake && !typing) wake(); }
    else if (k === "sound") { O.sound = !O.sound; b.setAttribute("aria-pressed", O.sound); [snd.bgm, ...Object.values(snd.se)].forEach((a) => { if (a) { a.muted = !O.sound; if (O.sound && a.paused && a.loop) a.play().catch(() => {}); } }); R.onOpt("sound", O.sound); }
    else if (k === "hide") root.classList.add("hideui");
    else if (k === "log") { side("log paper", `<h2>So far</h2><dl>${log.map((l) => l.me ? `<dd class="me">${l.h}</dd>` : `${l.who ? `<dt>${esc(l.who)}</dt>` : ""}<dd>${l.h}</dd>`).join("")}</dl>`); panel.scrollTop = 1e9; }
    else if (k === "text") { if (all.length) prose(); }
    else if (k === "skip") { if (!all.length) return; fast = "end"; if (typing) typing(); if (wake) wake(); root.querySelectorAll(".pick [data-p='0']").forEach((x) => x.click()); }
    else if (k === "done") { dead = true; finishProse(); }
    else if (k === "next") { const n = R.next; close(); n.go(); }
    else if (k === "again") { const again = R; close(); open(again); }
  };
  function finishProse() { R.onDone(); shut(); end("End of this section", R.title, false); dead = false; }
  const key = (e) => {
    if (e.key === "Escape") { e.preventDefault(); if (panel && !panel.dataset.prose) shut(); else close(); return; }
    if (e.target.closest && e.target.closest("#reader button,#reader a") && (e.key === "Enter" || e.key === " ")) return;
    if (panel) return;
    if (e.key === " " || e.key === "Enter" || e.key === "ArrowRight") { e.preventDefault(); step(); }
  };
  addEventListener("keydown", key, true); start();
}
window.FGL_READER = {open: open, parse: parse, plain: plain};
})();
