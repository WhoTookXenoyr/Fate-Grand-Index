/* Fate/Grand Librorum: a chapter of the story as a novel.
   librorum/novel/<war>.txt has the narration, which is our own. What the characters say is not in it: {12} stands for line 12 of
   a scene, and the reader's browser takes that line from the script at Atlas Academy, as the story reader does. This file reads
   both and puts them together; app.js makes the page. The signs are explained at the top of novel/100.txt. */
(() => {
"use strict";
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;"}[c]));
// typed quotes, dots and dashes as a book prints them
const print = (s) => s.replace(/\.{3,}/g, "\u2026").replace(/\u2026 \u2026(?=\S)/g, "\u2026 ").replace(/(^|[\s(\u2014\u201c\u2018_])"/g, "$1\u201c").replace(/"/g, "\u201d").replace(/(^|[\s(\u2014\u201c])'/g, "$1\u2018").replace(/'/g, "\u2019");
// inside somebody's own quotation marks the double ones become single
// (not "said" without a comma: a line that ends with a full stop gets one when the sentence goes on after it)
const SAID = /^ (?:said|(?:I|he|she|the (?:Director|mask|air)|Mash|Lev|Roman|Caster) (?:said|asked|added|whispered|murmured|hissed|yelled|observed|told|decided)|said|observed|cried)\b/i;
const inner = (s) => print(s).replace(/\u201c/g, "\u2018").replace(/\u201d/g, "\u2019");
const sentences = (s) => s.split(/(?<=[^\s.\u2026\u2014][.!?\u2026\u2014]+["')\u201d\u2019]?)(?<!\b(?:Dr|Mr|Ms|St)\.)\s+/);

/* the book: [{quests, title, pic, parts: [{scene, lines, text} | {rest: true}]}] */
function book(src) {
  const out = []; let scene = "", lines = 0;
  for (const raw of src.replace(/\r/g, "").split(/\n\s*\n|\n(?=@|==)|(?<=^|\n)(?=\/\/)|(?<=(?:^|\n)(?:@|==|\/\/)[^\n]*)\n/)) {
    const t = raw.trim(); let m; if (!t || t.startsWith("//")) continue;
    if ((m = /^==\s*([\d,]*)\s*\|\s*([^|]+?)\s*\|\s*(\d+)$/.exec(t))) out.push({quests: m[1].split(",").filter(Boolean).map(Number), title: m[2], pic: m[3], parts: []});
    else if ((m = /^@(\d+) (\d+)$/.exec(t))) { scene = m[1]; lines = +m[2]; }
    else if (!out.length) throw new Error("a paragraph before the first chapter");
    else if (t === "***") out[out.length - 1].parts.push({rest: true});
    else out[out.length - 1].parts.push({scene: scene, lines: lines, text: t.replace(/\s*\n\s*/g, " ")});
  }
  return out;
}

/* a scene's steps (reader.js, parse) as numbered lines and answers, in the order of the script */
function script(steps, plain) {
  const s = {say: [], pick: []};
  const go = (l) => l.forEach((x) => { if (x.k === "say") s.say.push({who: x.who, t: plain(x.ps)}); else if (x.k === "pick") { s.pick.push(x.picks.map((p) => plain(p.t))); x.picks.forEach((p) => go(p.then)); } });
  go(steps); return s;
}

const RUN = /(?:\{=?(?:c\d+\.\d+|\d+(?:-\d+|:\d+(?:-\d*)?)?),?\})+/g, ONE = /\{(=?)(?:c(\d+)\.(\d+)|(\d+)(?:-(\d+)|:(\d+)(-(\d*))?)?)(,?)\}/g;
/* one paragraph as HTML. miss(what) hears about lines that aren't there, seen(key) about each one used */
function paragraph(p, scenes, o) {
  const s = scenes[p.scene], miss = (o && o.miss) || (() => {}), seen = (o && o.seen) || (() => {}), held = [];
  const text = p.text.replace(RUN, (run, at) => {
    const l = []; let bare = false, comma = false;
    for (const m of run.matchAll(ONE)) {
      const [, eq, c, a, from, to, s1, dash, s2, com] = m; bare = bare || !!eq; comma = !!com; let got = [];
      if (c) { const t = s && s.pick[c - 1] && s.pick[c - 1][a]; if (t == null) miss(m[0]); else { got = [t]; seen("c" + c + "." + a); } }
      else for (let n = +from; n <= +(to || from); n++) { const x = s && s.say[n - 1]; if (!x) { miss(m[0]); continue; } seen(n); got.push(x.t); }
      if (s1) { const w = sentences(got.join(" ")); got = w.slice(s1 - 1, dash ? +s2 || w.length : +s1); if (!got.length) miss(m[0]); }
      l.push(...got);
    }
    if (!l.length) return "";
    let t = l.join(" ").replace(/^\(([^()]*)\)$/, "$1"); if (comma || SAID.test(p.text.slice(at + run.length))) t = t.replace(/([^.])\.$/, "$1,");
    held.push(bare ? print(t) : "\u201c" + inner(t) + "\u201d"); return "\u0001" + (held.length - 1) + "\u0002";
  });
  return esc(print(text)).replace(/_([^_]+)_/g, "<em>$1</em>").replace(/\u0001(\d+)\u0002/g, (m, n) => esc(held[n]));
}
// a scene that isn't the one we wrote for any more is told the plain way: who, and what
const bare = (s) => s.say.map((x) => `<p>${x.who ? `<b>${esc(x.who)}</b> ` : ""}${esc(print(x.t))}</p>`).join("");
function html(ch, scenes) {
  const told = new Set(); let fresh = true;
  return ch.parts.map((p) => {
    if (p.rest) { fresh = true; return '<hr>'; }
    const s = scenes[p.scene]; if (s && s.say.length !== p.lines) { if (told.has(p.scene)) return ""; told.add(p.scene); return bare(s); }
    const t = paragraph(p, scenes); if (!t) return ""; const c = fresh ? ' class="first"' : ""; fresh = false; return `<p${c}>${t}</p>`;
  }).join("");
}
window.FGL_NOVEL = {book: book, script: script, paragraph: paragraph, html: html};
})();
