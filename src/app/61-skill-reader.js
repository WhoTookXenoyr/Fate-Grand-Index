/* ================= 0.53.0-beta: skills written by hand are read, and the whole deck is shown =================
   Noyr: a skill he writes himself ("Grants 1 Waterside Battlefield Buster+") got "written by hand, so it can't be
   counted" under it, and no damage. That line is gone. An effect written by hand is read from its words:

   - what it is: Buster / Arts / Quick up, ATK up, NP Strength up, critical damage up, special attack against a trait,
     Damage Plus, enemy DEF down, card resistance down, or plain "damage up" (counted like a special attack that always
     applies). "Buster+", "Buster up", "Buster performance", "boosts Buster cards" all read as Buster up.
   - how much: a number in the words ("by 30%", "20% → 30%", "+500 damage"); else the effect's own Lv 1 → Lv 10 boxes;
     else what the game usually gives for that kind of effect at that skill level. The last one is an estimate and the
     page says so, with the number it took, so it can be corrected by writing the number.
   - words that don't touch damage (NP Gain, stars, healing, Evade …) are named as such. Words it finds nothing in are
     shown as "no damage effect found in these words", with what to write.
   A condition in the words ("on a Waterside field", "50% chance", "when HP is low") is counted as met, and said.

   The damage block shows the whole deck, card by card, with what the skill gives each of them, the Extra attack and
   the Noble Phantasm; the table under it has every row, changed or not; and "All skills together" adds the three up. */
const SR_LABEL = {atk: "ATK up", np: "NP Strength up", crit: "Critical damage up", pow: "Special attack", dmg: "Damage up", dp: "Damage Plus", def: "Enemy DEF down"};
// what the game usually gives [Lv 1, Lv 10]: to yourself, and to the party
const SR_TYPICAL = {atk: [[20, 30], [10, 20]], card: [[30, 50], [10, 20]], np: [[20, 30], [10, 20]], crit: [[50, 100], [20, 40]], pow: [[30, 50], [30, 50]], dmg: [[20, 30], [10, 20]], dp: [[200, 500], [200, 500]], def: [[10, 20], [10, 20]], res: [[10, 20], [10, 20]]};
const SR_UTIL = [[/\bnp\b[^.]*\b(?:gain|generation|refund)|\bnp gain/, "NP Gain"], [/\bnp\b[^.]*\b(?:gauge|charge)|charge\w* [^.]*\bnp\b|\bgauge\b/, "NP charge"], [/overcharge/, "Overcharge"], [/\bstars?\b/, "Critical Stars"],
  [/critical (?:rate|chance)|crit (?:rate|chance)/, "critical rate"], [/\bheal|\bhp\b|\bregen/, "HP"], [/invinc/, "Invincible"], [/\bevade|\bevasion|\bdodge/, "Evade"], [/\bguts\b/, "Guts"], [/sure ?hit/, "Sure Hit"],
  [/ignore def/, "Ignore DEF (only matters against a DEF buff)"], [/\bdef(?:en[cs]e)?\b/, "DEF"], [/debuff|immun|cleanse|remove/, "debuffs"], [/cooldown/, "cooldowns"], [/taunt|target focus/, "Target Focus"],
  [/stun|charm|sleep|seal|poison|curse|burn|death/, "a status on the enemy"], [/\batk\b|\battack\b/, "ATK down"]];
// (0.78.0) … and the ones to look for before anything else, because their words also name a buff that counts:
// a third entry, true, is one that does raise damage but that these numbers leave out
const SR_FIRST = [
  // (0.87.1) the words of the game's own effects and of the F/GO wiki that used to be taken for ATK, a card or NP Strength
  [/\b(?:de)?buff-?\s?(?:on|when)-?\s?(?!an?\b|the\b)\w+|\bon-[\w-]+ (?:de)?buff/, "a delayed effect"],
  [/command cards?\b[^.]*\b(?:appear|unselectable|unavailable|selected|dealt|drawn)|(?:\bdeal|re-?deal|redistribut|shuffl|\bdraw|\block)\w*[^.]*\bcommand cards?\b|\breset\w* [^.]*\bdeck\b/, "Command Cards"],
  [/(?:remov|dispel)\w*[^.]*\banti-?enforcement/, "buffs taken off"], [/(?:ignor|pierc)\w*[^.]*\banti-?enforcement/, "Ignore Anti-Enforcement Defense"], [/anti-?enforcement def/, "Anti-Enforcement Defense"],
  [/\bnp change\b|chang\w* np from|chang\w* (?:in)?to [^.]*\bform\b/, "a change of form"], [/class (?:dis)?advantage|advantage against/, "class advantage", true],
  [/draws? (?:the )?attention|\bbe(?:ing)? targeted/, "Target Focus"], [/\bbuffs? (?:success|chance)/, "buff success rate"], [/\bremoval res/, "buff removal resistance"],
  [/\bnp (?:gain|generat\w*|regen\w*|refund)\b/, "NP Gain"],
  [/\b(?:effects?|buffs?|debuffs?)\b[^.]*\bbelow\b/, "a heading for the lines below"], [/\benem[^.]*\b(?:charge|np gauge)\b/, "enemy charge"], [/sacrific/, "Sacrifice"], [/delayed (?:de)?buff|\bon-?np-?(?:activat|use)\w* (?:de)?buff/, "a delayed effect"], [/overcharge|np charge by \d levels?/, "Overcharge"],
  [/\b(?:np|noble phantasm)\b[^.]*\b(?:damage|dmg|strength)\b[^.]*\bboost\b/, "NP Strength boost (it multiplies NP Strength up)", true],
  [/extra (?:attack|card)s?\b/, "Extra Attack up", true],
  [/number of hits|hit count|double[^.]*\bhits\b/, "hit count"], [/change[^.]*\bcards?\b|(?:np|noble phantasm) (?:card )?type|type change/, "card type change"],
  [/\b(?:damage|dmg)\b[^.]*\b(?:taken|received)\b|damage cut|damage reduction|less damage|special def/, "Damage Cut"], [/(?:np|noble phantasm|crit\w*) (?:attack |atk |damage |strength )*resist/, "damage resistance"],
  [/(?:ignor|pierc)\w*[^.]*\binvinc/, "Ignore Invincible"], [/(?:ignor|pierc)\w*[^.]*\bdef(?:en[cs]e)?\b/, "Ignore DEF (only matters against a DEF buff)"],
  [TAKES_OFF, "buffs taken off"], [/\b(?:remov|dispel)\w* [^,;.&+]{0,20}\[(?!demerit)[^\]]+\] (?:status|state)/, "a status taken off"], [/\b(?:charm|death|stun|poison|curse|burn|sleep|terror|fear|confusion|petrif\w*|pigify|seal|mental|status)\]? (?:debuff )?res(?:ist\w*)?\b/, "debuff resistance"], [/debuff\w* (?:res|success|immun|rate|chance)|(?:remov|cleans|nullif)\w*[^.]*\bdebuffs?\b|immun/, "debuffs"], [/(?:remov|nullif|block)\w*[^.]*\bbuffs?\b/, "buffs taken off"], [/\bguts\b|\breviv\w*|(?:can ?not|can't) (?:die|be (?:killed|defeated))/, "Guts"],
  [/taunt|target focus|aggro|draws? [^.]*\battacks?\b/, "Target Focus"], [/cool ?downs?/, "cooldowns"]];
// (0.87.4) a line that lays a battlefield: "Grants field City, Burning or Forest Battlefield" (a Burning one is no Burn)
const SR_FIELD = /^\W*(?:(?:also|then|further) )*(?:grant|add|appl|chang|turn|set|make|transform|flood)\w* (?:(?!\b(?:if|on|against|self|ally|allies|party|enem\w*)\b)[^.;+])*?\b(?:battle)?fields?\b/;
const SR_STATUS = /\b(?:curse|burn|poison|stun|charm|sleep|letharg|terror|fear|confus|paraly|petrif|freez|pig|death|immobili|bleed|skill seal|np seal|seals?)/;
const SR_STAT = /\b(?:atk|attack|def|defen[cs]e|buster|arts|quick|crit\w*|np|power)\b/;
const SR_FOE_ANY = /^(?:(?:all|one|the|your|own|single|target|any|every|each|an?)\s+)*(?:enem\w*|foes?|targets?|yourself|self|allies|ally|party|them|everyone)$/i;
// (0.87.1) a line's when, for how many attacks, and its asides: "when taking attack", "before dealing Quick Card damage",
// "for 3 attacks", "(Cannot ignore Evade)". They name a stat or a card without giving it.
const SR_VERB = "increas|decreas|reduc|rais|lower|boost|weaken|grant|gain|appl|charg|restor|recover|inflict|remov|deal|give";
const SR_WHEN = [
  /\((?:cannot|can't|can not|ignores|unstackable|max)\b[^)]*\)/g, /\bthe lower\b[^,;&]*?\b(?:hp|gauge)\b[^,;&]*/g,
  new RegExp("(?<!-)\\b(?:when(?:ever)?|while|before|after|upon|during)\\b[^,;:&.\"“”()]*?(?=\\s+by\\s+[+\\d]|\\s+(?:to )?(?:" + SR_VERB + ")(?:e?s|e|ies|y)?\\b(?! (?:damage|with))|[,;:&.\"“”()]|$)", "g"),
  /\b(?:for )?\d+ (?:attacks?|hits?)\b/g, /\b(?:\d+(?:\.\d+)?\s*%\s*)?(?:(?:very )?(?:high|low|small) )?chance (?:▲ )?to\b/g];
const srBare = (c) => SR_WHEN.reduce((x, re) => x.replace(re, " "), c).replace(/\s+/g, " ");
// what a sentence can be read as and still leave its value to be named by the value's name
const SR_VAGUE = /^(?:a heading|a delayed effect|a status of its own)/;
const srCap = (c) => c.charAt(0).toUpperCase() + c.slice(1).toLowerCase();
// the words → clauses; "Buster & Arts" stays one thing
function srClauses(txt) {
  const t = fxCore(txt).replace(/\s+/g, " ").replace(/\bC\. ?(?=Stars?\b)/gi, "Critical ").trim()
    .replace(/[,;]?\s*\b(?:but|at the cost of)\s+/gi, "; [demerit] ")
    .replace(/,\s*(?=(?:own |your )?(?:atk|attack|def|defen[cs]e|np|crit\w*)\b)/gi, " & ")
    .replace(/\b(buster|arts|quick)\s*(?:,\s*(?:and|or)\b|&|\band\b|\bor\b|,|\/)\s*(?=(?:buster|arts|quick)\b)/gi, "$1/")
    // ("Increase Arts Card effectiveness or Critical Strength or NP Strength": each is an effect it can give)
    .replace(/\s+or\s+(?=(?:increas|decreas|reduc|restor|grant|gain|appl|charg)\w*\b)/gi, "; ")
    .replace(/\s+or\s+(?=(?:critical (?:strength|damage)|np (?:strength|damage)|noble phantasm (?:strength|damage)|atk)\b(?! buff))/gi, " & ");
  const cls = t.split(/\s*(?:&|;|\s\+\s(?!\d)|\band\b|\.\s|\n|,\s*(?=(?:and\s+)?(?:increase|decrease|reduce|grant|gain|apply|charge|deal|restore|remove|inflict|boost|raise|lower)))\s*/i).map((x) => x.trim()).filter((x) => /[a-z]/i.test(x));
  // "Decrease ATK & DEF by 20%": the verb is for both, and so is the number
  const verbs = /\b(?:increas|decreas|reduc|rais|lower|boost|weaken|grant|(?<!\bnp )gain|appl|charg|restor|recover|inflict|remov|deal|give|get|change|extend)\w*|\b(?:up|down)\b|[+−-]\s?\d|\+/i;
  const shared = cls.map(() => false);
  for (let i = 1; i < cls.length; i++) {
    const m = /^\W*(?:demerit\W*)?(?:(?:also|then|slightly|greatly) )*((?:in|de)creas\w*|reduc\w*|rais\w*|lower\w*|boost\w*|weaken\w*)\b/i.exec(cls[i - 1]);
    if (m && !verbs.test(cls[i])) { cls[i] = m[1] + " " + cls[i]; shared[i] = true; }
  }
  for (let i = cls.length - 1; i > 0; i--) {
    const by = shared[i] && /\bby\s+\d.*$/i.exec(cls[i]);
    if (by && !/\d\s*%/.test(cls[i - 1])) cls[i - 1] += " " + by[0];
  }
  return cls;
}
// the number in a clause: [Lv 1, Lv 10], or null
function srVals(cl, flat) {
  const c = String(cl).replace(/\d+(?:\.\d+)?\s*%\s*chance/gi, " ");
  let m = /(\d+(?:\.\d+)?)\s*%?\s*(?:-|–|—|~|→|->|\bto\b)\s*(\d+(?:\.\d+)?)\s*%/.exec(c);
  if (m) return [Number(m[1]), Number(m[2])];
  m = /(\d+(?:\.\d+)?)\s*%/.exec(c);
  if (m) return [Number(m[1]), Number(m[1])];
  if (flat) {
    m = /(\d{2,6})\s*(?:-|–|—|~|→|->|\bto\b)\s*(\d{2,6})/.exec(c); if (m) return [Number(m[1]), Number(m[2])];
    m = /(\d{2,6})(?!\s*(?:%|turns?|times?))/.exec(c); if (m) return [Number(m[1]), Number(m[1])];
  }
  return null;
}
// one clause → {k, card, cards, vs, label, util, why} (k: atk, card, np, crit, pow, dmg, dp, def, res; or util / none)
function srKind(cl) {
  const said = " " + cl.toLowerCase().replace(/\bart (?=atk|cards?\b)/g, "arts ") + " ", c = srBare(said);
  if (!/[a-z]{2}/.test(c)) return {k: "util", label: "a heading for the lines below"};
  const cards = Array.from(new Set((c.match(/\b(buster|arts|quick)\b/g) || []).map(srCap)));
  const down = /\b(?:down|decreas\w*|reduc\w*|lower\w*|weaken\w*|shred\w*)\b|[a-z]\s?-(?=[\s\d)])/.test(c);
  const foe = /\benem|\bfoe|\btarget\b|\bopponent/.test(c);
  const own = /\b(?:your|yourself|own|self|allies|allies'|ally|ally's|party|demerit)\b/.test(said) && !/\benem|\bfoe/.test(c);
  const upish = /\bup\b|\+|increas|boost|rais|enhanc|amplif|buff|strengthen|more\b|bonus|grant|gain|appl/.test(c);
  const vsish = /\bagainst\b|\bvs\b|special (?:attack|atk|damage)|damage to (?!your|self|all|one|the\b|part|an?\b|them|enem)/.test(c);
  // (what's inflicted is that status, whatever else the line names: "inflicts Death to self (Ignores Guts)")
  if (!vsish && /\binflicts?\b/.test(c) && SR_STATUS.test(c)) return {k: "util", label: own ? "a status on your side" : "a status on the enemy"};
  // (not "apply Sure Hit only when in [Near Water] or [Void Space] fields", which names an effect of its own)
  if (SR_FIELD.test(c) && !SR_STAT.test(c) && !SR_FIRST.concat(SR_UTIL).some((r) => r[0].test(c))) return {k: "util", label: "a battlefield"};
  const first = SR_FIRST.find((r) => r[0].test(c)); if (first) return {k: "util", label: first[1], nc: !!first[2]};
  // a status ("500% Chance to inflict Curse with 100 damage to yourself"), unless it's what a special attack is against
  const bare = c.replace(/\[[^\]]*\]/g, " ");
  if (!vsish && SR_STATUS.test(bare) && (/\binflict/.test(bare) || !SR_STAT.test(bare))) return {k: "util", label: own ? "a status on your side" : "a status on the enemy"};
  if (/\bdef(?:en[cs]e)?\b/.test(c) && down && own) return {k: "util", label: "DEF down on your side"};
  if (/\bdef(?:en[cs]e)?\b/.test(c) && down && !/\batk\b|\battack\b/.test(c)) return {k: "def", label: SR_LABEL.def};
  if (cards.length && /resist/.test(c) && (down || foe)) return {k: "res", cards: cards, label: cards.join(" & ") + " resistance down"};
  if (/\b(?:atk|attack|damage|buster|arts|quick)\b[^,;]{0,12}\bres(?:ist\w*)?\b/.test(c)) return {k: "util", label: "damage resistance"};
  if (/crit/.test(c)) {
    if (/damage|strength|power|\bup\b|\+|boost|perform|effective/.test(c) && !/rate|chance|\bstars?\b/.test(c)) return down ? {k: "util", label: "Critical damage down"} : {k: "crit", cards: cards.length && cards.length < 3 ? cards : null, label: SR_LABEL.crit};
    return {k: "util", label: /\bstars?\b/.test(c) ? "Critical Stars" : "critical rate"}; }
  // (0.87.1) the gauge: "Charges own NP gauge", "Increase NP for one ally", and a value called "NP+"
  if (/\bnp\b/.test(c) && !/\bnp\b\]?,? (?:(?:buster|arts|quick) )?(?:damage|dmg|strength|power|attack|atk|gain|gen|regen|refund|resist|up\b|seal|overcharge|cards?|type|boost|effect|perform)/.test(c) && !/noble phantasm|overcharge|\bseal/.test(c)
    && (/\bcharg|gauge/.test(c) || /\bnp\s*[+-]/.test(c) || /\b(?:increas|gain|grant|restor|recover|absorb|fill|refill|give|decreas|reduc|drain|lose|losing)\w*\b[^.]*\bnp\b/.test(c)))
    return {k: "util", label: /\b(?:decreas|reduc|lower|drain|los(?:e|ing))\w*\b[^.]*\bnp\b|\bnp gauge\b[^.]*\b(?:down|decreas\w*|reduced)\b/.test(c) || /\bnp\s*-/.test(c) ? "NP gauge down" : "NP charge"};
  if (/\bnp\b(?: gauge)?(?: by)?\s*\+?\s*\d+(?:\.\d+)?\s*%|\d\s*%\s*(?:of )?(?:their |your |own )?np\b(?!\s*(?:damage|dmg|strength|power))/.test(c) && !/(?:damage|dmg|strength|power|\bup)\b/.test(c)) return {k: "util", label: "NP charge"};
  if (/\b(?:np|noble phantasm) (?:damage|dmg|strength|power)/.test(c) && down) return {k: "util", label: "NP Strength down"};
  if (/\b(?:np|noble phantasm)\b/.test(c) && !/gain|gauge|charge|generat|regen|refund|overcharge|seal/.test(c) && /strength|damage|power|\bup\b|\+|boost|increas|enhanc/.test(c)) return {k: "np", label: SR_LABEL.np};
  if (/\bagainst\b|\bvs\.?\s|special (?:attack|atk|damage)|super ?effective|power mod|damage (?:to|against)\b/.test(c)) {
    const b = /\[(?!demerit)([^\]]{1,40})\]/i.exec(cl) || /(?:against|vs\.?|damage to)\s+(?:(?:enem\w*|foes?|targets?|servants?)\s+(?:with|under|inflicted with|affected by|suffering from|(?:who|that) (?:are|have))\s+)?(?:all |the |an? )?([a-z][a-z' -]{1,30}?)(?:\s+(?:enem\w*|foes?|targets?|servants?|class\w*|trait\w*)\b|\s*\(|\s+by\b|\s+for\b|\s+[+\d]|,|$)/i.exec(cl);
    const vs = b ? b[1].trim() : "";
    // ("damage to all enemies" is nobody in particular)
    if (!SR_FOE_ANY.test(vs)) return {k: "pow", vs: vs, label: "Special attack" + (vs ? " against " + vs : "")};
  }
  if (/damage plus|flat damage|divinity|\b(?:extra|additional|bonus)\b[^%]*\bdamage\b|\+\s*\d{2,}\s*(?:flat\s*)?damage|damage (?:by|\+|of)\s*\d{2,}(?!\s*%|\d)/.test(c) && !/%/.test(c)) return {k: "dp", label: SR_LABEL.dp};
  if (cards.length && !/\bstars?\b|gather|absor|resist|\bnp gain|gauge/.test(c) && (upish || down || /%|perform|effective/.test(c))) return down ? {k: "util", label: cards.join(" & ") + " down"} : {k: "card", cards: cards, label: cards.join(" & ") + " up"};
  if (/\b(?:atk|attack)\b/.test(c) && !down && /\bfor (?:one|an|all|a single) enem|enem\w*'?s?'? (?:atk|attack)\b/.test(c)) return {k: "util", label: "enemy ATK up"};
  if (/\batk\b|\battack\b/.test(c) && !down && (upish || /%|\batk\b/.test(c))) return {k: "atk", label: SR_LABEL.atk};
  if (/\bdamage\b|\bpower\b|\bmight\b/.test(c) && upish && !down && !/\bcut\b|taken|received|\breduc/.test(c)) return {k: "dmg", label: SR_LABEL.dmg};
  const u = SR_UTIL.find((r) => r[0].test(c));
  return u ? {k: "util", label: u[1]} : {k: "none"};
}
// a hand-written effect at a skill level → [{k, card, v, v1, v10, label, src: "text" | "values" | "typical", notes: []}]
function srRead(f, lv) {
  const txt = String((f && f.txt) || "").trim(), name = String((f && f.l) || "").trim();
  // (0.87.4) "City and Burning Battlefield" is one battlefield line, and being given a status called [Soul Power] isn't power
  const src = fieldNoBurn(txt || name).replace(/\b((?:grant|gain|add|appl)\w* (?:[\w']+ ){0,4}\[(?!np\b|attack|atk)[^\]:]*\b)power\]/gi, "$1mark] status");
  if (!src) return [];
  const all = " " + fxCore(src).toLowerCase() + " ";
  const others = /other allies|allies except|except (?:for )?(?:your)?self|all allies other than/.test(all), party = /all allies|\bparty\b|every ally|allies'/.test(all);
  const chance = /(\d+(?:\.\d+)?)\s*%\s*chance/i.exec(src);
  const cond = /\bif\b|\bwhen\b|\bwhile\b|\bfield\b|battlefield|\bonly\b|\bduring\b|\bbefore\b|\bafter\b|\bupon\b|\bon (?:a|the)\b/i.test(src);
  // ("based on the number of [Curse] stacks", "1 Curse Stack NP Strength+": the number is for one of them)
  const per = /\bper\b(?! turn)|\bfor (?:each|every)\b(?! turn)|\b(?:based on|depending on|according to) (?:the )?(?:number|amount)\b/i.test(src), turnly = /\b(?:each|every|per) turn\b/i.test(src);
  const stack = /\b(?:grants?|gains?|appl(?:y|ies)|adds?|stacks?)\s+(\d)\s+(?!turns?\b|times?\b)/i.exec(src), n = stack ? clamp(Number(stack[1]), 1, 9) : 1;
  const out = [];
  let cls = srClauses(src).map((cl) => Object.assign(srKind(cl), {cl: cl}));
  // (an aside of its own, "(Unstackable)", says nothing beside the rest)
  if (cls.length > 1) cls = cls.filter((x) => /[a-z]{2}/i.test(srBare(x.cl.toLowerCase())) || /^\W*(?:when|while|if|after|before|during|upon)\b/i.test(x.cl) && cls.every((y) => y === x || y.k === "none"));
  // a part that only says when ("When on a Burning field, …") is a condition, not an effect
  cls = cls.filter((x) => !(/^(?:when|if|while|during|on|in|at|after|before|once)\b/i.test(x.cl) && (x.k === "util" || x.k === "none")) || cls.length === 1);
  // nothing in the sentence, but the value's name says it ("Buster Up" with the boxes filled). When the sentence does
  // say what it is ("Increases party's NP gauge."), its value's name ("NP+") isn't a second effect
  if (!cls.some((x) => x.k !== "none" && !(x.k === "util" && SR_VAGUE.test(x.label))) && name && txt) { const k2 = Object.assign(srKind(name), {cl: name}); if (k2.k !== "none" && k2.k !== "util") cls = [k2].concat(cls.filter((x) => x.k === "util")); }
  const counted = cls.filter((x) => x.k !== "none" && x.k !== "util");
  const own = num(f.v1) != null && num(f.v10) != null ? [num(f.v1), num(f.v10)] : null;
  const needs = counted.filter((x) => !srVals(x.cl, x.k === "dp")).length;
  counted.forEach((x) => {
    const flat = x.k === "dp", notes = [];
    let pair = srVals(x.cl, flat), from = "text";
    // the Lv 1 → Lv 10 boxes are this effect's number when the words carry none (and only one part needs one)
    if (!pair && own && needs === 1 && (flat ? f.u !== "%" : (f.u || "%") === "%")) { pair = own; from = "values"; }
    // (several stacks of an unnamed amount: each one the smaller, party-sized amount)
    if (!pair) { pair = SR_TYPICAL[x.k][party || others || n > 1 ? 1 : 0]; from = "typical"; }
    let v = num(skVals(pair[0], pair[1])[clamp(lv, 1, 10) - 1]) || 0;
    if (n > 1) { v *= n; notes.push("× " + n + " stacks"); }
    if (chance) notes.push("works " + chance[1] + "% of the time: counted as if it does");
    else if (cond) notes.push("counted as if its condition is met");
    if (per) notes.push("counted once, as if there's one of what it counts"); else if (turnly) notes.push("counted as one turn's worth");
    // ("special attack when field is [Waterside Battlefield]" is about the field, not about who it hits)
    if (x.k === "pow" && (x.vs || !cond)) notes.push("only against " + (x.vs || "its target"));
    if (x.k === "crit") notes.push("on criticals");
    (x.cards || [""]).forEach((card) => out.push({k: x.k, card: card, v: v, v1: pair[0] * n, v10: pair[1] * n, label: x.k === "crit" ? (card ? card + " critical damage up" : x.label) : x.cards ? card + (x.k === "res" ? " resistance down" : " up") : x.label, src: from, notes: notes.slice(), others: others, u: flat ? "" : "%"}));
  });
  cls.filter((x) => x.k === "util").forEach((x) => { if (!out.some((o) => o.k === "util" && o.label === x.label)) out.push({k: "util", label: x.label, nc: !!x.nc}); });
  // a line that only introduces the next ones, or gives a state of your own making ("Option 2: Grants party [Zonnebloem] status")
  if (!out.length && (/:\s*$/.test(src) || /\boptions?\b[^.]*\bbelow\b/i.test(src))) out.push({k: "util", label: "a heading for the lines below"});
  if (!out.length && /\[[^\]]+\]\s*(?:status|state|field)\b/i.test(src) && /\b(?:add|grant|appl|give|gain|inflict|chang|turn|set)\w*/i.test(src)) out.push({k: "util", label: "a status of its own"});
  if (!out.length) out.push({k: "none", label: src});
  return out;
}
// … into the buffs of 58-workshop-damage.js
function srInto(B, f, lv) {
  srRead(f, lv).forEach((r) => {
    if (r.k === "util" && r.nc) { const m = r.label + ": not in these numbers"; if (!B.left.includes(m)) B.left.push(m); return; }
    if (r.k === "util" && /^a heading/.test(r.label)) return;
    if (r.k === "util") { B.plain.push(r.label); return; }
    if (r.k === "none") { B.left.push("“" + (r.label.length > 60 ? r.label.slice(0, 57) + "…" : r.label) + "”: no damage effect found in these words. Write what it raises, like “Buster up 30%”, “ATK +20%”, “NP damage up” or “damage against [Dragon] +50%”"); return; }
    if (r.others) { B.left.push(r.label + ": it goes to the other allies, not to this servant"); return; }
    if (r.k === "card" || r.k === "res") B.card[r.card] += r.v;
    else if (r.k === "def") B.atk += r.v;
    else if (r.k === "dmg") B.pow += r.v;
    else if (r.k === "crit" && r.card) B.critBy[r.card] += r.v;
    else B[r.k] += r.v;
    B.used.push({t: r.label, v: r.v, u: r.u, k: r.k === "res" ? "card" : r.k === "def" ? "atk" : r.k === "dmg" ? "pow" : r.k, card: r.card || "", read: true, est: r.src === "typical", range: r.v1 === r.v10 ? "" : r.v1 + r.u + " → " + r.v10 + r.u,
      note: r.notes.join("; ")});
  });
}

// @part workshop
/* ---------- the block under a skill: read as …, the deck, the table ---------- */
let WSD_ALL = false; // the three skills together
function wsdSum(k, lv3) {
  const B = wsdBuffs({fx: []}, 10);
  k.sk.forEach((s, i) => { const b = wsdBuffs(s, lv3[i]); ["atk", "np", "crit", "pow", "dp"].forEach((q) => { B[q] += b[q]; }); CARDS.forEach((c) => { B.card[c] += b.card[c]; B.critBy[c] += b.critBy[c]; });
    b.used.forEach((u) => B.used.push(Object.assign({}, u, {sk: i + 1}))); b.left.forEach((x) => B.left.push(x)); b.plain.forEach((x) => { if (!B.plain.includes(x)) B.plain.push(x); }); });
  return B;
}
// the Extra attack: the card after three of this servant's cards (× 2; no card buff touches it)
function wsdExtra(k, B, crit, eff) {
  const A = wsdBase(k);
  return A.atk * 0.23 * 1 * 2 * A.cls * (1 + B.atk / 100) * (1 + B.pow / 100) * (eff || 1) + A.dp + B.dp;
}
wsSkDmgHTML = function () {
  const k = wsSeen(), si = W.sk, lv3 = [0, 1, 2].map((i) => clamp(W.copy ? num(W.copy.skills[i]) || 10 : 10, 1, 10)), lv = lv3[si], npLv = clamp(W.copy ? num(W.copy.np) || 1 : 1, 1, 5);
  const A = wsdBase(k), Z = wsdZero(), B = WSD_ALL ? wsdSum(k, lv3) : wsdBuffs(k.sk[si], lv);
  // the equipped Mystic Code's damage skills, on top (62-mystic-codes.js)
  if (typeof mcDmgInto === "function") mcDmgInto(B);
  const tabs = `<div class="ws-dmg-bar"><div class="seg sm ws-dmg-scope" role="group" aria-label="Which skills"><button type="button" data-wsd="one" aria-pressed="${!WSD_ALL}">This skill</button><button type="button" data-wsd="all" aria-pressed="${WSD_ALL}">All skills together</button></div>${typeof mcPickHTML === "function" ? `<div class="ws-dmg-mc">${mcPickHTML("wsd-mc", "ws-mini")}</div>` : ""}</div>`;
  if (!WSD_ALL && !k.sk[si].fx.length && !(typeof mcOn === "function" && mcOn())) return tabs + `<p class="muted">Add an effect and its damage shows here.</p>`;
  const val = (u) => (u.v >= 0 ? "+" : "−") + String(Math.round(Math.abs(u.v) * 100) / 100) + u.u;
  const used = B.used.map((u) => `<li class="${u.est ? "est" : ""}${u.read ? " read" : ""}${u.mc ? " mc" : ""}">${u.sk ? `<span class="n">S${u.sk}</span>` : ""}${u.mc ? `<span class="n">MC</span>` : ""}${esc(u.t)} <b>${esc(val(u))}</b>${u.est ? ` <small class="assumed">estimate: no number written, so the usual ${esc(u.range || val(u))} for this kind of effect</small>` : ""}${u.note ? ` <small>${esc(u.note)}</small>` : ""}</li>`).join("");
  const plain = B.plain.length ? `<p class="ws-dmg-left">Also in ${WSD_ALL ? "these skills" : "this skill"}, without a hand in damage: ${B.plain.map(esc).join(", ")}.</p>` : "";
  const left = B.left.length ? `<p class="ws-dmg-left warn">${B.left.map(esc).join(" · ")}</p>` : "";
  // the deck, card by card
  const chips = (card, np, extra) => {
    const c = [];
    if (card && B.card[card]) c.push(card + " +" + Math.round(B.card[card] * 100) / 100 + "%");
    if (B.atk) c.push("ATK +" + Math.round(B.atk * 100) / 100 + "%");
    if (np && B.np) c.push("NP +" + Math.round(B.np * 100) / 100 + "%");
    if (B.pow) c.push("special +" + Math.round(B.pow * 100) / 100 + "%");
    const cr = np ? 0 : B.crit + (card ? B.critBy[card] : 0);
    if (cr) c.push("critical +" + Math.round(cr * 100) / 100 + "%");
    if (B.dp) c.push("+" + fmt(B.dp) + " flat");
    return c;
  };
  const tile = (cls, img, name, a, b, ch, sub) => `<li class="ws-dk c-${cls}${b !== a ? " hit" : ""}"><span class="ws-dk-card">${img ? `<img src="${img}" alt="">` : `<i>EX</i>`}<b>${esc(name)}</b></span>
    <span class="ws-dk-num">${b !== a ? `<s>${fmt(a)}</s> <strong>${fmt(b)}</strong> <em>${b > a ? "+" : "−"}${(Math.abs(b - a) / Math.max(1, a) * 100).toFixed(1).replace(/\.0$/, "")}%</em>` : `<strong>${fmt(a)}</strong> <em class="same">unchanged</em>`}</span>
    <span class="ws-dk-buffs">${ch.length ? ch.map((x) => `<i>${esc(x)}</i>`).join("") : `<i class="none">${esc(sub || "nothing here touches it")}</i>`}</span></li>`;
  const letters = String(k.deck || "").toUpperCase().split("").map((l) => ({Q: "Quick", A: "Arts", B: "Buster"})[l]).filter(Boolean);
  const r = Math.round;
  const deck = letters.map((c) => tile(c.toLowerCase(), CARD_IMG[c], c, r(wsdCard(k, c, Z, false)), r(wsdCard(k, c, B, false)), chips(c, false)));
  deck.push(tile("extra", "", "Extra", r(wsdExtra(k, Z)), r(wsdExtra(k, B)), chips("", false).filter((x) => !/^critical/.test(x)), "card buffs don't reach the Extra attack"));
  const np0 = wsdNp(k, npLv, Z);
  if (np0) deck.push(tile(k.np.card.toLowerCase() + " np", CARD_IMG[k.np.card], "NP" + npLv, r(np0), r(wsdNp(k, npLv, B)), chips(k.np.card, true)));
  // the table: every row
  const cell = (fn) => { const a = fn(Z), b = fn(B); return a == null ? null : {a: r(a), b: r(b)}; };
  const rows = [];
  if (np0) rows.push({k: "np", card: k.np.card, t: k.np.card + " NP", cells: [cell((x) => wsdNp(k, npLv, x)), null, A.eff ? cell((x) => wsdNp(k, npLv, x, A.eff)) : null, null]});
  CARDS.filter((c) => letters.includes(c)).forEach((c) => rows.push({k: c, card: c, t: c + " card", cells: [cell((x) => wsdCard(k, c, x, false)), cell((x) => wsdCard(k, c, x, true)), A.eff ? cell((x) => wsdCard(k, c, x, false, A.eff)) : null, A.eff ? cell((x) => wsdCard(k, c, x, true, A.eff)) : null]}));
  rows.push({k: "extra", card: "Extra", t: "Extra attack", cells: [cell((x) => wsdExtra(k, x)), null, A.eff ? cell((x) => wsdExtra(k, x, false, A.eff)) : null, null]});
  const c2 = (c) => !c ? `<td class="none">–</td>` : c.b === c.a ? `<td class="same">${fmt(c.a)}</td>` : `<td><span class="was">${fmt(c.a)}</span><b>${fmt(c.b)}</b><i>${c.b > c.a ? "+" : "−"}${fmt(Math.abs(c.b - c.a))}${c.a ? " (" + (c.b > c.a ? "+" : "−") + (Math.abs(c.b - c.a) / c.a * 100).toFixed(1).replace(/\.0$/, "") + "%)" : ""}</i></td>`;
  const any = rows.some((x) => x.cells.some((c) => c && c.b !== c.a));
  return `${tabs}
    ${used ? `<p class="ws-dmg-h">Counted</p><ul class="ws-dmg-used">${used}</ul>` : `<p class="muted">${WSD_ALL ? "Nothing in these skills" : "Nothing in this skill"} changes this servant's own damage.</p>`}
    <p class="ws-dmg-h">The deck <small>${esc(String(k.deck || ""))}, one card on its own, a normal hit</small></p>
    <ul class="ws-deck">${deck.join("")}</ul>
    <div class="ws-dmg-scroll"><table class="ws-ntab ws-dmg-t"><thead><tr><th></th><th>Hit</th><th>Critical</th><th>Effective</th><th>Effective critical</th></tr></thead>
    <tbody>${rows.map((x) => `<tr class="c-${x.card.toLowerCase()}" data-k="${x.k}"><th>${CARD_IMG[x.card] ? `<img src="${CARD_IMG[x.card]}" alt="">` : ""}${esc(x.t)}${x.k === "np" ? ` <small>NP${npLv}</small>` : ""}</th>${x.cells.map(c2).join("")}</tr>`).join("")}</tbody></table></div>
    <p class="ws-dmg-note">Without ${WSD_ALL ? "the skills" : "the skill"}, then with ${WSD_ALL ? "them" : "it"}${typeof mcOn === "function" && mcOn() ? " and the Mystic Code's (" + esc(mcOn().n) + ", Lv " + mcLv() + ")" : ""}, at skill level ${WSD_ALL ? lv3.join(" / ") : lv}. ATK ${fmt(A.atk)} (max level, with the passives, no Craft Essence), a neutral enemy, the average roll, one card on its own. The Extra attack is the one after three of this servant's cards (× 2).${A.eff ? ` Effective: a class ${esc(k.cls)} beats (× ${A.eff}).` : ""}${any ? "" : ""}</p>${plain}${left}`;
};
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("[data-wsd]"); if (!b) return;
  WSD_ALL = b.dataset.wsd === "all";
  const el = b.closest('[data-live="skdmg"]'); if (el) el.innerHTML = wsSkDmgHTML();
});
/* ---------- under the hand-written effect itself: what it was read as ---------- */
function srLineHTML(f, lv) {
  const R = srRead(f, lv); if (!R.length) return "";
  // (a single effect without a hand in damage still shows the number typed for it: "NP charge 20% → 30%")
  const v1 = num(f.v1), v10 = num(f.v10), u = f.u || "%", at = R.length === 1 && v1 != null && v10 != null ? " " + (u === "%" ? (v1 === v10 ? v1 : v1 + "% → " + v10) + "%" : (v1 === v10 ? v1 : v1 + " → " + v10) + " " + u) : "";
  const parts = R.map((r) => r.k === "util" ? /^a heading/.test(r.label) ? esc(r.label) : `${esc(r.label + at)} (${r.nc ? "not counted" : "no damage"})` : r.k === "none" ? `<span class="warn">no damage effect found</span>` : `<b>${esc(r.label)} ${r.v1 === r.v10 ? esc(r.v1 + r.u) : esc(r.v1 + r.u + " → " + r.v10 + r.u)}</b>${r.src === "typical" ? ` <span class="assumed">estimate</span>` : ""}`);
  return `<p class="ws-read">Read as: ${parts.join(", ")}</p>`;
}
WS_LIVE.srline = (d) => { try { const m = /^(?:sets\.\d+\.)?sk\.(\d)\.fx\.\d+$/.exec(d.p || ""); if (!m) return ""; const f = wsAt(d.p); return f && f.e === "own" ? srLineHTML(f, clamp(W.copy ? num(W.copy.skills[m[1]]) || 10 : 10, 1, 10)) : ""; } catch (e) { return ""; } };
// for the tests
window.__fgiSkillRead = (txt, o) => srRead(Object.assign({e: "own", txt: txt}, o || {}), (o && o.lv) || 10);
const fgiSkillDmg61 = window.__fgiSkillDmg;
window.__fgiSkillDmg = (si, all) => { const o = fgiSkillDmg61(si); if (all) { const lv3 = [0, 1, 2].map((i) => clamp(W.copy ? num(W.copy.skills[i]) || 10 : 10, 1, 10)); o.buffs = wsdSum(wsSeen(), lv3); } o.extra = (B) => wsdExtra(W.k, B || o.buffs); return o; };
window.__fgiSkillIcon = {rows: (s, info) => skillRowIcons(s, info), lines: (s, t, info) => { const o = Object.assign({}, info, {effect: t}); return skillLinesHTML(s, o, skillRowIcons(s, o)); }, left: (info) => fxNoRow(info), guess: rowGuess,
  naLeft: () => { const out = []; ATLAS_S.forEach((x) => (x.sk || []).forEach((k) => (k.u || []).concat([k]).forEach((q) => { const i = skFromAtlas(q), L = effectLines(i.effect); fxNoRow(i).forEach((v, n) => out.push([x.n, L[n], v, q.v.map((r) => [r[0], rowGuess(r[0])])])); }))); return out; }, label: rowLabel,
  // (0.85.0) every NA skill as a roster servant would have it: how many values and skills don't get the game's own icon
  naRows: () => { const bad = []; let n = 0; ATLAS_S.forEach((x) => { const s = {id: "t", name: x.n, cls: x.c, atlas: x.no, rarity: x.r}; (x.sk || []).forEach((k, i) => (k.u || []).concat([k]).forEach((q) => {
    const info = skFromAtlas(q), r = skillRowIcons(s, info); n++;
    q.v.forEach((v, j) => { if (r[j].k !== v[4]) bad.push([x.n, q.n, v[0], v[4], r[j].k]); }); const ic = servantSkillIcon(s, i, info, 0); if (q.ic && ic !== q.ic) bad.push([x.n, q.n, "skill", q.ic, ic]); })); }); return {n: n, bad: bad}; },
  // every NA Noble Phantasm the same way: rows without the game's own icon, and what stays in the text
  naNps: () => { const bad = [], left = [], none = []; let n = 0; ATLAS_S.forEach((x) => npsOf(x).forEach((q) => { n++;
    const s = {id: "t", name: x.n, cls: x.c, atlas: x.no, rarity: x.r}, rw = (r) => ({label: r[0], vals: r[1]}), V = {effect: q.e.join("\n"), oc: q.oc.join("\n"), rows: q.r.map(rw), ocRows: q.o.map(rw)}, ics = npIcons(s, V);
    [["r", q.r], ["o", q.o]].forEach((g) => g[1].forEach((r, i) => { const k = ics[g[0]][i].k; if (r[2] && k !== r[2]) bad.push([x.n, r[0], r[2], k]); if (!k) none.push([x.n, r[0]]); }));
    const all = q.r.concat(q.o).map((r) => ({label: r[0]})); q.e.concat(q.oc).forEach((l) => fxNoRow({effect: l, scales: all, np: true}).forEach((v) => left.push([x.n, l, v, all.map((r) => r.label)])));
  })); return {n: n, bad: bad, left: left, none: none}; },
  np: (s, V) => { const x = npIcons(s, V); return {r: x.r.map((i) => i.k), o: x.o.map((i) => i.k), effect: x.text(V.effect), oc: x.text(V.oc)}; },
  naPs: () => { const bad = []; let n = 0; ATLAS_S.forEach((x) => (x.ps || []).forEach((p) => { n++; const k = passiveIcon({id: "t", name: x.n, cls: x.c, atlas: x.no, rarity: x.r}, {name: p.n, effect: p.e.join("\n")}); if (p.ic && k !== p.ic) bad.push([x.n, p.n, p.ic, k]); })); return {n: n, bad: bad}; },
  // everything a servant shows, as their page draws it: [number, name, kind, its name, the lines, [value, icon]…, the text's HTML]
  // (skills and Noble Phantasms in every version, and passives), to hold against the game's own icons
  all: () => { const out = []; ATLAS_S.forEach((x) => {
    const s = {id: "t", name: x.n, cls: x.c, atlas: x.no, rarity: x.r}, rw = (r) => ({label: r[0], vals: r[1], ic: r[2]});
    (x.sk || []).forEach((k) => (k.u || []).concat([k]).forEach((q) => { const i = skFromAtlas(q), r = skillRowIcons(s, i); out.push([x.no, x.n, "sk", q.n, q.e, r.map((y, j) => [i.scales[j].label, y.k]), skillLinesHTML(s, i, r)]); }));
    npsOf(x).forEach((q) => { const V = {effect: q.e.join("\n"), oc: q.oc.join("\n"), rows: q.r.map(rw), ocRows: q.o.map(rw)}, c = npIcons(s, V); out.push([x.no, x.n, "np", q.n, q.e.concat(q.oc), V.rows.map((y, j) => [y.label, c.r[j].k]).concat(V.ocRows.map((y, j) => [y.label, c.o[j].k])), c.text(V.effect) + c.text(V.oc)]); });
    (x.ps || []).forEach((p) => out.push([x.no, x.n, "ps", p.n, p.e, [], skillLinesHTML(s, {effect: p.e.join("\n")}, [])]));
  }); return out; },
  of: (lines, name) => skillIconOf(lines, name), line: (t) => guessIcon(t),
  // how many of NA's own skills get the icon the game gives them: [right, all]
  na: () => { let ok = 0, n = 0; ATLAS_S.forEach((x) => (x.sk || []).forEach((k) => [k].concat(k.u || []).forEach((q) => { if (!q.ic) return; n++; if (skillIconOf(q.e, "") === q.ic) ok++; }))); return [ok, n]; }};
// @end part
