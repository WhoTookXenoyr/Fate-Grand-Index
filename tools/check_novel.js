/* Holds a novel of Librorum (librorum/novel/<war>.txt) against the game's scripts at Atlas Academy:
     node tools/check_novel.js 100          what's wrong, and which lines the novel leaves out
     node tools/check_novel.js 100 --read   the whole book as text (who speaks in front of every quote), to proofread it
   Behind a proxy: NODE_USE_ENV_PROXY=1. The scripts aren't kept anywhere. */
const fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), [war, read] = process.argv.slice(2);
global.window = {FGL_STAGE: {num: (v, d) => isNaN(parseFloat(v)) ? d : parseFloat(v)}};
for (const f of ["reader.js", "novel.js"]) (0, eval)(fs.readFileSync(path.join(root, "librorum/src", f), "utf8"));
const N = window.FGL_NOVEL, R = window.FGL_READER, book = N.book(fs.readFileSync(path.join(root, "librorum/novel", war + ".txt"), "utf8"));
(async () => {
  const w = await (await fetch("https://api.atlasacademy.io/nice/NA/war/" + war)).json(), qs = w.spots.flatMap((s) => s.quests).filter((q) => q.type === "main"), url = {}, of = {};
  qs.forEach((q) => q.phaseScripts.forEach((p) => p.scripts.forEach((s) => { url[s.scriptId] = s.script; of[s.scriptId] = q.id; })));
  const scenes = {}, used = {}; let bad = 0; const wrong = (t) => { bad++; console.log("WRONG " + t); };
  await Promise.all(Object.keys(url).map(async (id) => { scenes[id] = N.script(R.parse(await (await fetch(url[id])).text(), {name: "Fujimaru", female: false}), R.plain); used[id] = new Map(); }));
  for (const c of book) {
    if (read) console.log(`\n\n## ${c.title}\n`);
    for (const p of c.parts) {
      if (p.rest) { if (read) console.log("***\n"); continue; }
      const s = scenes[p.scene]; if (!s) { wrong(`no scene ${p.scene}`); continue; }
      if (s.say.length !== p.lines) wrong(`${p.scene} has ${s.say.length} lines, not ${p.lines}`);
      const who = new Set(), t = N.paragraph(p, scenes, {miss: (x) => wrong(`${p.scene} ${x}: ${p.text.slice(0, 60)}`), seen: (k) => { used[p.scene].set(k, (used[p.scene].get(k) || 0) + 1); who.add(typeof k === "number" ? s.say[k - 1].who : "ME"); }});
      if (who.size > 1) console.log(`TWO SPEAKERS in ${p.scene}, ${[...who].join(" + ")}: ${p.text.slice(0, 90)}`);
      if (read) console.log((who.size ? `[${[...who].join("+")}] ` : "") + t.replace(/<\/?em>/g, "_") + "\n");
    }
  }
  const told = new Set(book.flatMap((c) => c.quests)); for (const q of new Set(Object.values(of))) if (!told.has(q)) wrong(`no chapter finishes quest ${q}`);
  let n = 0, all = 0; for (const id of Object.keys(scenes).sort()) { const out = scenes[id].say.map((x, i) => [i + 1, x]).filter(([k]) => !used[id].has(k)); all += scenes[id].say.length; n += out.length; if (!read) out.forEach(([k, x]) => console.log(`left out ${id} ${k} ${x.who}: ${x.t.slice(0, 70)}`)); }
  console.log(`${book.length} chapters, ${all - n} of ${all} lines told, ${bad} wrong`); process.exitCode = bad ? 1 : 0;
})();
