/* ================= v11: skill icons on every effect line ================= */
const ICON_COLS = 13, ICON_ROWS = 12;
const ICON_LIST = [["Artsdamageup","Arts damage up"],["Artsdmgboostup","Arts damage boost up"],["Artsdown","Arts down"],["Artsmini","Arts card"],["Artsresistdown","Arts resistance down"],["Artsresistup","Arts resistance up"],["Artsupstatus","Arts up"],["Attackdown","ATK down"],["Avoid","Evade"],["Bondbronze","Bond (bronze)"],["BondExp","Bond points up"],["Bondgold","Bond (gold)"],["Bondsilver","Bond (silver)"],["BuffBlock","Buff block"],["Buffregen","Buff every turn"],["BuffRemoval","Remove buffs"],["BuffWhenDefeat","Buff when defeated"],["Burn","Burn"],["Burnup","Burn damage up"],["Busterall","All cards Buster"],["Busterdamageup","Buster damage up"],["Busterdmgboostup","Buster damage boost up"],["Busterdown","Buster down"],["Bustermini","Buster card"],["Busterresistdown","Buster resistance down"],["Busterupstatus","Buster up"],["Changeclass","Class change"],["Charmstatus","Charm"],["ClassOverwriteAdvantageSaber","Class affinity change"],["Commandcardsseal","Command card seal"],["Convertantipurgedefense","Anti-Purge Defense"],["Critattackresdown","Crit attack resist down"],["Critchanceresdown","Crit chance resist down"],["Critchanceresup","Crit chance resist up"],["Critchndown","Crit chance down"],["Critchnup","Crit chance up"],["Critdamageresup","Crit damage resist up"],["Critdmgdown","Crit damage down"],["Critdmgresdown","Crit damage resist down"],["Critdmgup","Crit damage up"],["Criticalchanceresup","Crit rate resist up"],["Curse","Curse"],["CurseDmgUp","Curse damage up"],["Cursetoheal","Curse turns to heal"],["Damageabsorptionup","Damage absorb"],["DeathEvasion","Death evade"],["Debuffatk","Debuff on attack"],["Debuffatkonself","Debuff on attack (self)"],["Debuffimmune","Debuff immunity"],["Debuffregen","Debuff every turn"],["DebuffWhenDefeat","Debuff when defeated"],["Defenseup","DEF up"],["DelayedBuff","Delayed buff"],["DelayedDebuff","Delayed debuff"],["Desireforavenge","Vengeance"],["DmgResistDown","DEF down"],["DmgResistUp","Damage cut"],["Enemyfocus","Taunt"],["Eternalsleep","Eternal Sleep"],["Extraattackall","All cards Extra"],["Extraattackup","Extra Attack up"],["Extramini","Extra card"],["Facelessmoon","Faceless Moon"],["Forestfield","Forest field"],["GainStars","Gain stars"],["Grailbuff","Grail"],["GutsHpUp","Guts"],["Hitcountup","Hit count up"],["HpDrainEffect","HP drain"],["Hpregen","Heal / HP regen"],["Ignoredebuffres","Ignore debuff resist"],["Ignoredefense","Ignore DEF"],["Instakillimmunity","Instant-kill immunity"],["Instapowerdown","Death chance down"],["Instapowerup","Death chance up"],["Instaresistdown","Death resist down"],["Instaresistup","Death resist up"],["Invincible","Invincible"],["Livingflame","Living flame"],["Losestars","Lose stars"],["Magicbulleteffect","Magic bullet"],["Markofsin","Mark of sin"],["Maxhpdown","Max HP down"],["Maxhpup","Max HP up"],["Npcardtypechange","NP card type change"],["NpCharge","NP charge"],["Npchargedown","NP gain down"],["NpChargeDrain","NP drain"],["Npchargeup","NP gain up"],["NPCounter","NP counter"],["Npdamageresup","NP damage resist up"],["Npdamagetypechange","NP damage type change"],["Npdamageupboost","NP damage up boost"],["Npdefbuff","Buff when NP is used"],["Npgainturn","NP every turn"],["NPGainUpDmg","NP gain when hit up"],["NPIconMini","Noble Phantasm"],["NpMultiplyUpEffect","NP gain multiplier"],["NPOvercharge","Overcharge up"],["Nppowerdown","NP damage down"],["Nppowerup","NP damage up"],["Npseal","NP seal"],["Orderchangeeffect","Order change"],["Orderchangeseal","Order change seal"],["Pastalterationicon","Past alteration"],["Permartsup","Arts up (permanent)"],["Permquickup","Quick up (permanent)"],["Pig","Pig"],["Poison","Poison"],["Poisonup","Poison damage up"],["Powerdown","Damage down"],["Powerup","ATK / power up"],["Quickabsorpt","Quick star absorb"],["Quickall","All cards Quick"],["Quickcriticaldamageup","Quick crit damage up"],["Quickdamageup","Quick damage up"],["Quickdmgboostup","Quick damage boost up"],["Quickdown","Quick down"],["Quickmini","Quick card"],["Quickresistup","Quick resistance up"],["Quickseal","Quick seal"],["Quickupstatus","Quick up"],["Removaldebuffsuccessratedown","Debuff removal down"],["Removalresistdown","Removal resist down"],["Removalresistup","Debuff / removal resist up"],["Removedebuff","Remove debuffs"],["Resistancedown","Debuff resist down"],["RobinSubstitutionEffect","Substitute"],["Romantrait","Roman"],["S417_BattlePointGauge","Battle points"],["Sealattack","Attack seal"],["SkillIconMini","Skill"],["Skillrankup","Skill charge up"],["Skillreloading","Cooldown reduction"],["Skillseal","Skill seal"],["Sleep","Sleep"],["Specialinvincible","Special invincible"],["Specialinvinciblepierce","Ignore invincible"],["Specialpowerup","Special attack up"],["Stargaindown","Star drop down"],["Stargainturn","Stars every turn"],["Stargainup","Star drop up"],["Starrateresdown","Star gather down"],["Starrateresup","Star gather up"],["Startnp","Start with NP"],["Statusup","Debuff success up"],["Stunstatus","Stun"],["Sunlightfield","Sunlight field"],["Surehit","Sure hit"],["Tauntdown","Taunt down"],["Underworldprotecc","Underworld protection"],["Unknowngender","Unknown gender"],["Watersidefield","Waterside field"]];
const ICON_IDX = Object.create(null); ICON_LIST.forEach((x, i) => { ICON_IDX[x[0]] = i; });
// icons straight from the game's data (filled in by Past Chaldea): "B:300" is buff icon 300, "K:00300" skill icon 00300
const GAME_ICONS = new Map();
const GAME_ICON_BASE = "https://static.atlasacademy.io/" + RGN + "/";  // (0.62.0: JP's in the JP Chaldea, which has icons NA doesn't yet)
// (0.87.0: an icon only JP has yet comes from JP everywhere)
const gameIconUrl = (k) => ((GAME_ICONS.get(k) || [])[2] ? "https://static.atlasacademy.io/JP/" : GAME_ICON_BASE) + (k[0] === "B" ? "BuffIcons/bufficon_" : "SkillIcons/skill_") + k.slice(2) + ".png";
// (0.80.0) an icon of your own is its picture: "U:data:image/webp;base64,…", made small by myIconFrom below. It goes wherever
// the servant goes (sync, friends, backups, share codes), and nothing else than a small WebP or PNG is ever taken for one.
const MY_IC_MAX = 12000, MY_IC_RE = /^U:data:image\/(?:webp|png);base64,[A-Za-z0-9+/]{16,}={0,2}$/;
const isMyIcon = (k) => typeof k === "string" && k.length <= MY_IC_MAX && k.startsWith("U:") && MY_IC_RE.test(k);
const iconKnown = (k) => !!k && (ICON_IDX[k] != null || GAME_ICONS.has(k) || isMyIcon(k));
const ICON_LABEL = (k) => isMyIcon(k) ? myIconName(k) : ICON_IDX[k] != null ? ICON_LIST[ICON_IDX[k]][1] : GAME_ICONS.has(k) ? GAME_ICONS.get(k)[0] : k;
function iconStyle(k) {
  const i = ICON_IDX[k]; if (i == null) return "";
  const c = i % ICON_COLS, r = Math.floor(i / ICON_COLS);
  return `background-position:${(c / (ICON_COLS - 1) * 100).toFixed(4)}% ${(r / (ICON_ROWS - 1) * 100).toFixed(4)}%`;
}
const icHTML = (k, cls) => ICON_IDX[k] != null ? `<i class="ic${cls ? " " + cls : ""}" style="${iconStyle(k)}" aria-hidden="true"></i>`
  : GAME_ICONS.has(k) ? `<img class="ic gi${cls ? " " + cls : ""}" src="${gameIconUrl(k)}" alt="" loading="lazy" decoding="async">`
  : isMyIcon(k) ? `<img class="ic my${cls ? " " + cls : ""}" src="${k.slice(2)}" alt="" decoding="async">` : "";
const ICAUTO_KEY = "spirit-origin-list:v1:icauto";
let iconAuto = (() => { try { return localStorage.getItem(ICAUTO_KEY) !== "off"; } catch (e) { return true; } })();
// the line's own words are its name, so the same line keeps its icon wherever it shows up for that servant
const lnKey = (t) => String(t || "").toLowerCase().replace(/\s+/g, " ").replace(/[\s.!?;:,]+$/, "").trim().slice(0, 160);

/* ---------- a best guess from the words in the line ---------- */
// Each rule finds where an effect is named; the effect named first in the line wins, and ties go to the more specific rule.
const IC_DOWN = /\b(?:decreas|reduc|(?<!the )lower|drain|weaken|minus)|\bdown\b|(?:^|\s)[-−]\s?\d/;
const IC_UP = /\b(?:increas|up\b|boost|amplif|raise)/;
const CARD_IC = {
  buster: {up: "Busterupstatus", down: "Busterdown", dmg: "Busterdamageup", boost: "Busterdmgboostup", resDown: "Busterresistdown", resUp: "B:347"},
  arts: {up: "Artsupstatus", down: "Artsdown", dmg: "Artsdamageup", boost: "Artsdmgboostup", resDown: "Artsresistdown", resUp: "Artsresistup"},
  quick: {up: "Quickupstatus", down: "Quickdown", dmg: "Quickdamageup", boost: "Quickdmgboostup", resDown: "B:539", resUp: "Quickresistup"},
};
const TAKES_OFF = /\b(?:remov|dispel|strip|nullif|negat)\w* (?:(?!debuff)[\w'’]+ ){0,4}(?:guts|evade|evasion|invinc\w*|taunt|target focus|(?:atk|attack|def|defen[cs]e|buster|arts|quick|crit\w*|np)(?: \w+){0,2} (?:up|buffs?))\b/;
const IC_AIL = "\\[?\\b(?:charm|fear|terror|confusion|stun|petrify|bind|pigify|sleep|poison|curse|burn|spreading fire|skill seal|np seal)\\b\\]?";
const ICON_RULES = [
  [/^deals? (?!(?:extra|additional|bonus|more|increased) (?:damage|dmg) (?:to|against|vs)\b)(?:[\w-]+ ){0,4}damage\b/, "NPIconMini"],
  [/(?:deals? )?(?:extra|additional|bonus|more|increased) (?:damage|dmg) (?:to|against|vs)\b/, "Specialpowerup"],
  [/\bon-?guts\b|guts (?:is |gets )?(?:activat|trigger)\w*/, "B:365"],
  // (the names JP's lines are made of)
  [/(?:pre-damage )?bonus effect(?: \([^)]*\))? with\b|effect after attacking/, "B:333"], [/triggers each turn|selfturnstart/, "B:343"], [/triggered effect/, "B:331"],
  [/remove effects/, (c, m) => /enem/.test(m.input) ? "BuffRemoval" : "Removedebuff"], [/hp recover\w* down/, "B:527"], [/np damage taken down/, "Npdamageresup"], [/: bind\b/, "Stunstatus"],
  [/\bbuff-?\s?on-?\s?(?:defen[cs]e|damaged?|hit)/, "B:331"],
  // (0.86.0) checked against the game's own icons, effect by effect. Being immune to a status, or resisting it, isn't
  // having it; nor is the class advantage that's cancelled an advantage
  [/\binvinc\w* immun/, "BuffBlock"],
  [/(?:nullif\w*|immun\w* to) (?:insta\w*[- ]?(?:kill|death)|death)\b/, "Instakillimmunity"],
  [new RegExp("(?:" + IC_AIL + "(?:, (?:and )?| and | & |\\/| ))+immun|(?:nullif\\w*|immun\\w* (?:to|against)) (?:[^,;.]{0,32} )?" + IC_AIL), "Debuffimmune"],
  [new RegExp(IC_AIL + "(?: debuff)? resist|\\bdeath res(?:ist)?"), (c) => IC_DOWN.test(c) ? "Resistancedown" : "Removalresistup"],
  [new RegExp(IC_AIL + " (?:success|infliction) (?:rate|chance|up)"), "Statusup"],
  [/crit\w* (?:hit |attack )?res/, (c) => IC_DOWN.test(c) ? "Critchanceresdown" : "Critchanceresup"],
  [/(?:buster|arts|quick)(?: cards?)?(?:'s)? (?:crit )?star (?:drop|gen)/, (c) => IC_DOWN.test(c) ? "Stargaindown" : "Stargainup"],
  [/(?:buster|arts|quick)(?: cards?)?(?:'s)? np (?:gain|gen)/, (c) => IC_DOWN.test(c) ? "Npchargedown" : "Npchargeup"],
  [/\bart atk res/, (c) => IC_DOWN.test(c) ? "Artsresistdown" : "Artsresistup"],
  [/(?:class (?:affinity )?|def (?:affinity )?)disadvantages?|(?:attack )?advantage against/, "ClassOverwriteAdvantageSaber"],
  [/\bpigify\b/, "Pig"], [/\bconfusion\b|\belectrify\b|\bterror\b|\bfear\b/, "B:525"], [/\bstandby state|\binflict\w* bind\b/, "Stunstatus"],
  [/(?:poison|curse|burn)\]? recovery/, "B:373"], [/\bevade trap/, "B:537"], [/pierce damage cut/, "Ignoredefense"],
  [/(?<!ignore )anti-?enforcement def/, "Specialinvincible"], [/chang\w* invincib/, "B:377"], [/ignore anti-?enforcement/, "Ignoredefense"],
  [/master skills?'? effects?/, "B:376"], [/\block\w* [^,;.]{0,30}command card/, "B:1022"],
  // (0.86.2) what's done to the Command Cards themselves, in the game's words and the wiki's
  [/command cards? (?:(?:become|are|will be) (?:unselectable|unavailable|hidden)|(?:will not|won't|do not|don't|cannot|can't) (?:appear|be (?:selected|dealt|drawn)))|(?:unable to|cannot|can't) select [^,;.]{0,16}command cards?/, "B:555"],
  [/(?:redistribut|re-?deal|\bdeal|re-?shuffl|shuffl|re-?draw|\bdraw)\w* (?!when\b)[^,;.<>]{0,20}command cards?\b/, "B:366"],
  [/(?:chang|switch|turn|select)\w* [^,;.<>]{0,12}\bnp (?:command )?card/, "Npcardtypechange"],
  [/(?:chang|switch|convert)\w* (?!np\b)(?:(?!\bnp\b)[^,;.<>]){0,24}command cards?\b|command card types? change/, "B:366"],
  [/disastrous curse/, "B:547"], [/spreading fire/, "B:546"], [/corroding poison/, "B:545"], [/taisui's calamity/, "B:543"], [/fragarach counter/, "B:371"], [/\bnp change\b/, "B:393"],
  [/\bplot armor\b/, "Debuffimmune"], [/holy grail possession/, "B:1004"], [/reflect damage/, "B:520"], [/retain at least 1 hp/, "B:306"],
  [/(?:absorb\w*|gain\w*) np\b(?! (?:gain|str|gauge (?:each|every)|each|every))/, "NpCharge"],
  [/(?:expend|spend|consum\w*) \d+ (?:crit )?stars/, "Losestars"],
  [/decreas\w* (?:atk|attack) against/, "Attackdown"],
  [/blessing of kur/, "B:1008"],
  // (0.85.0) buffs that do something later, under the game's names and the wiki's
  [/\bdebuff-?\s?on-?\s?attack/, "Debuffatk"], [/\bbuff-?\s?on-?\s?attack/, "B:333"], [/\bregeneration buff/, "B:343"],
  [/(?:healing|hp recovery|heal) (?:received|amount|effectiveness)?\s?(?:down|decreas\w*)|(?:decreas|reduc)\w* [^,;.]{0,16}(?:healing|hp recovery)/, "B:527"],
  [/np (?:damage|dmg) resistance/, "Npdamageresup"],
  [/(?:burn|poison|curse|stun|sleep)[- ]immun/, "Debuffimmune"], [/number of hits/, "Hitcountup"], [/seals? [^,;.]{0,16}order change|order change seal/, "Orderchangeseal"], [/eternal[- ]sl(?:eep|umber)/, "Eternalsleep"],
  [/np (?:atk|attack) resist/, "Npdamageresup"],
  [/sacrific/, "Instapowerdown"],
  [/delayed debuff|\bon-?np-?(?:activat\w*|use)\b[^,;.]{0,8}debuff/, "DelayedDebuff"],
  [/\bon-?np-?(?:activat\w*|use)\b[^,;.]{0,8}buff/, "DelayedBuff"],
  [/\bletharg/, "Sleep"],
  [/(?:attack|atk|mental) debuff res\w*/, (c) => IC_DOWN.test(c) ? "Resistancedown" : "Removalresistup"],
  [/crit\w* performance/, (c) => IC_DOWN.test(c) ? "Critdmgdown" : "Critdmgup"],
  [/remov\w* (?:all )?(?:poison|curse|burn|charm|stun)s?\b/, "Removedebuff"],
  [/np charge by \d levels?/, "NPOvercharge"],
  [/chance to remove (?!(?:your |own |their )?debuff)/, "BuffRemoval"],
  // a buff taken off someone isn't that buff ("remove 1 Guts from all enemies")
  [TAKES_OFF, "BuffRemoval"],
  [/debuffs?\b[^,;.]{0,12}(?:each|every|per) turn/, "Debuffregen"],
  [/skill (?:cool ?downs?|cd|charge time)|cool ?downs?|\bcd\b|skill reload/, "Skillreloading"],
  [/(?:np|noble phantasm) overcharge|overcharge/, "NPOvercharge"],
  [/np damage up boost|np boost/, "Npdamageupboost"],
  [/np (?:damage|dmg) (?:res|resist)/, "Npdamageresup"],
  [/(?:np|noble phantasm) (?:card )?type|card type/, "Npcardtypechange"],
  [/(?:np|noble phantasm) (?:damage|dmg|strength|power)/, (c) => IC_DOWN.test(c) ? "Nppowerdown" : "Nppowerup"],
  [/(?:charges?[^,;.]{0,24})?\bnp\b[^,;.]{0,24}?(?:(?:each|every|per) turn|\/ ?(?:turn|t)\b)|(?:each|every) turn[^,;.]{0,20}\bnp\b/, "Npgainturn"],
  [/np (?:gain|generation|gen)\b[^,;.]{0,24}(?:when (?:hit|damaged|attacked)|taking damage)|np gain when hit|np you gain when damaged/, "NPGainUpDmg"],
  [/(?:decreas|reduc)\w* (?:your |own |their |its )?np\b(?! gain| strength| damage)/, "NpChargeDrain"],
  [/np (?:gain|generation|gen|rate)\b|np gain/, (c) => IC_DOWN.test(c) ? "Npchargedown" : "Npchargeup"],
  [/\bnp\b(?: gauge)?(?: by)? \+?\d+(?:\.\d+)? ?%|\d ?% (?:of )?(?:their |your |own )?np\b(?! (?:damage|dmg|strength|power|gain|gen))/, (c) => IC_DOWN.test(c) ? "NpChargeDrain" : "NpCharge"],
  [/enem\w*'?s?'? (?:np|charge)|drains? [^,;.]{0,16}\bnp\b|(?:np|charge) (?:gauge |bar )?[-−]\s?\d|(?:decreas|reduc|lower)\w* [^,;.]{0,24}charge/, "NpChargeDrain"],
  [/charges?[^,;.]{0,24}\bnp\b|\bnp (?:gauge|charge|\+\s?\d|\d+\s?%)|\+\s?\d+\s?% np|np \d+-\d+%|start\w* with[^,;.]{0,12}np/, (c) => /start\w* (?:with|the battle)/.test(c) ? "Startnp" : "NpCharge"],
  [/\bnp seal|seals? [^,;.]{0,16}\bnp\b/, "Npseal"],
  [/skill seal|seals? [^,;.]{0,16}skills?/, "Skillseal"],
  [/quick seal|seals? [^,;.]{0,16}quick/, "Quickseal"],
  [/(?:command )?card seal|seals? [^,;.]{0,16}cards?/, "Commandcardsseal"],
  [/attack seal|seals? [^,;.]{0,16}attack/, "Sealattack"],
  [/(?:ignore|pierce)\w* invinc|invincible pierce/, "Specialinvinciblepierce"],
  [/special invinc/, "Specialinvincible"],
  [/invinc/, "Invincible"],
  [/death evasion|evade death/, "DeathEvasion"],
  [/\bevade|\bevasion|\bdodge/, "Avoid"],
  [/\bguts\b|\breviv\w*|(?:can ?not|can't) (?:die|be (?:killed|defeated))/, "GutsHpUp"],
  [/\btaunt|target focus|\baggro\b|draws? [^,;.]{0,20}(?:attacks?|attention|fire)\b/, (c) => IC_DOWN.test(c) ? "Tauntdown" : "Enemyfocus"],
  [/insta[- ]?kill immun|instant[- ]?(?:kill|death) immun|death immun/, "Instakillimmunity"],
  [/debuff[- ]?immun|immun\w* (?:to )?(?:[\w]+ )?debuffs?|debuff block/, "Debuffimmune"],
  [/charm immun|immun\w* to charm|mental (?:debuff )?immun/, "Debuffimmune"],
  [/buff block|nullify buff/, "BuffBlock"],
  [/ignore debuff res/, "Ignoredebuffres"],
  [/(?:buff[- ]?)?removal res\w*/, (c) => IC_DOWN.test(c) ? "Removalresistdown" : "Removalresistup"],
  [/debuff res\w*|resist\w* (?:to )?debuffs?|mental debuff res/, (c) => IC_DOWN.test(c) ? "Resistancedown" : "Removalresistup"],
  [/(?:decreas|reduc|lower)\w* (?:[^"]* )?buff (?:success|chance)|\bbuff (?:success )?(?:rate|chance) down/, "B:506"],
  [/debuff (?:success|chance|rate)|success rate/, "Statusup"],
  [/remov\w*[^,;.]{0,20}debuffs?|cleans\w*|debuffs? (?:removed|cleared)/, "Removedebuff"],
  // (with the buff's own name in between: "Removes their Protagonist Correction buffs")
  [/remov\w*(?:(?!debuff)[^,;.&+]){0,60}\bbuffs?\b|\bbuff remov/, "BuffRemoval"],
  [/buff[^,;.]{0,12}(?:each|every) turn/, "Buffregen"],
  [/max(?:imum)? hp/, (c) => IC_DOWN.test(c) ? "Maxhpdown" : "Maxhpup"],
  [/insta[- ]?kill|instant[- ]?(?:kill|death)|\bdeath\b/, (c) => /\bres/.test(c) ? (IC_DOWN.test(c) ? "Instaresistdown" : "Instaresistup") : (IC_DOWN.test(c) ? "Instapowerdown" : "Instapowerup")],
  [/curse[^,;.]{0,10}(?:to|into) heal/, "Cursetoheal"],
  [/\bburn/, (c) => /burn\w* (?:damage|dmg)|(?:increas|amplif)\w* [^,;.]{0,12}burn/.test(c) ? "Burnup" : "Burn"],
  [/\bcurse/, (c) => /curse\w* (?:damage|dmg)|(?:increas|amplif)\w* [^,;.]{0,12}curse/.test(c) ? "CurseDmgUp" : "Curse"],
  [/\bpoison/, (c) => /poison\w* (?:damage|dmg)|(?:increas|amplif)\w* [^,;.]{0,12}poison/.test(c) ? "Poisonup" : "Poison"],
  [/\bpig\b/, "Pig"],
  [/\bstun|paraly|petrif|\bfreeze|\bpermafrost|\bbound\b/, "Stunstatus"],
  [/\bcharm/, "Charmstatus"], [/\bconfus/, "B:525"],
  [/\bterror|\bfear\b|immobili[sz]/, "Stunstatus"],
  [/eternal sleep/, "Eternalsleep"],
  [/\bsleep/, "Sleep"],
  [/sure[- ]?hit/, "Surehit"],
  [/ignor\w* [^,;.]{0,18}\bdef(?:en[cs]e)?\b|pierce (?:def|defen[cs]e)|def-ignoring/, "Ignoredefense"],
  [/crit\w* (?:attack )?(?:damage|dmg|strength|power)/, (c) => /\bres/.test(c) ? (IC_DOWN.test(c) ? "Critdmgresdown" : "Critdamageresup") : /quick/.test(c) ? "Quickcriticaldamageup" : (IC_DOWN.test(c) ? "Critdmgdown" : "Critdmgup")],
  [/crit\w* (?:(?:attack|hit) )?(?:rate|chance)/, (c) => /\bres/.test(c) ? (IC_DOWN.test(c) ? "Critchanceresdown" : "Critchanceresup") : (IC_DOWN.test(c) ? "Critchndown" : "Critchnup")],
  [/(?:gains? |gets? |generates? )?(?:\d+ )?(?:crit\w* )?stars?[^,;.]{0,12}(?:(?:each|every|per) turn|\/ ?turn)/, "Stargainturn"],
  [/(?:crit\w* )?star (?:gather|absorp\w*|absorb|weight|concentrat\w*)|(?:gather|absorb)\w* [^,;.]{0,12}stars/, (c) => /quick/.test(c) ? "Quickabsorpt" : (IC_DOWN.test(c) ? "Starrateresdown" : "Starrateresup")],
  [/(?:crit\w* )?star (?:drop|gen\w*|rate)/, (c) => IC_DOWN.test(c) ? "Stargaindown" : "Stargainup"],
  [/(?:los\w*|remov\w*|decreas\w*|reduc\w*) [^,;]{0,12}stars/, "Losestars"],
  [/(?:gain\w*|gets?|obtain\w*|generat\w*) [^,;]{0,32}stars\b|\+\s?\d+ (?:crit\w* )?stars|\d+ crit\w* stars/, "GainStars"],
  [/all (?:command )?cards?[^,;.]{0,14}(?:buster|arts|quick|extra)|(?:buster|arts|quick)[^,;.]{0,6} for all cards/, (c) => /quick/.test(c) ? "Quickall" : /extra/.test(c) ? "Extraattackall" : "Busterall"],
  [/\b(?:buster|arts|quick)\b/, (c, m) => {
    const t = CARD_IC[m[0]] || CARD_IC.buster, rest = c.slice(c.indexOf(m[0]));
    if (/\bseal/.test(rest)) return m[0] === "quick" ? "Quickseal" : "Commandcardsseal";
    if (/res\w*/.test(rest) && !/debuff/.test(rest)) return IC_DOWN.test(c) ? t.resDown : t.resUp;
    if (/\bcrit(?!(?:ical)? stars?\b)/.test(rest)) return m[0] === "quick" ? "Quickcriticaldamageup" : "Critdmgup";
    if (/\bstars?\b|absorp/.test(rest)) return m[0] === "quick" ? "Quickabsorpt" : "Starrateresup";
    if (/permanent/.test(rest) && m[0] !== "buster") return m[0] === "quick" ? "Permquickup" : "Permartsup";
    if (/(?:damage|dmg)/.test(rest)) return /boost/.test(rest) ? t.boost : t.dmg;
    return IC_DOWN.test(c) ? t.down : t.up;
  }],
  [/(?:(?:damage|dmg|power|atk) (?:of|for|from) [^,;.]{0,12})?extra (?:attack|card)/, "Extraattackup"],
  [/(?:damage|dmg|power|atk|attack) of [^,;.]{0,12}(buster|arts|quick)/, (c, m) => IC_DOWN.test(c) ? CARD_IC[m[1]].down : CARD_IC[m[1]].dmg],
  [/hit count|hits? (?:up|\+)|double [^,;.]{0,10}hits?/, "Hitcountup"],
  [/damage absorb|absorbs? damage/, "Damageabsorptionup"],
  [/(?:damage|dmg) (?:taken|received)|(?:damage|dmg) cut|damage reduction|(?:reduc|decreas)\w* [^,;.]{0,12}(?:damage|dmg) (?:taken|received)/, (c) => /\b(?:increas|up\b)/.test(c) && !/(?:reduc|decreas|cut)/.test(c) ? "DmgResistDown" : "DmgResistUp"],
  [/\bdef\b|defen[cs]e/, (c) => IC_DOWN.test(c) ? "DmgResistDown" : "Defenseup"],
  [/(?:attack |atk )?(?:damage|dmg|attack|atk|strength|power)(?: up)?(?: by)?(?: \+?\d+%?)? (?:against|vs\.?|versus|to (?:enemies with|\[))|special (?:attack|atk|damage|dmg)|bonus damage (?:against|vs)/, "Specialpowerup"],
  [/\b(?:attack|atk)\b/, (c) => IC_DOWN.test(c) ? "Attackdown" : "Powerup"],
  [/(?:damage|dmg|strength|power)\b/, (c) => IC_DOWN.test(c) && !/(?:taken|received)/.test(c) ? "Powerdown" : "Powerup"],
  [/\bheal\w*|\bhp (?:regen|recover)\w*|\b(?:recover|restore|regen)\w*(?: [\w.'’]+){0,3} hp\b/, "Hpregen"],
  [/(?:decreas|reduc|los)\w* (?:your |own |their )?(?:[\d,]+ )?hp\b|absorb\w* hp/, "HpDrainEffect"],
  [/drain\w* hp|hp drain/, "HpDrainEffect"],
  [/delayed (?:debuff|[^,;.]{0,12}(?:sleep|stun|curse))/, "DelayedDebuff"],
  [/delayed/, "DelayedBuff"],
  [/class (?:affinity|advantage)|affinity|advantage against/, "ClassOverwriteAdvantageSaber"],
  [/class change|chang\w* [^,;.]{0,10}class/, "Changeclass"],
  [/order change/, "Orderchangeeffect"],
  [/sunlight/, "Sunlightfield"], [/waterside|water ?side|near water/, "Watersidefield"], [/forest/, "Forestfield"],
  [/when defeated|upon defeat|on death|when (?:this unit )?dies/, (c) => /debuff|enem/.test(c) ? "DebuffWhenDefeat" : "BuffWhenDefeat"],
  [/mark of sin/, "Markofsin"], [/living flame/, "Livingflame"], [/faceless moon/, "Facelessmoon"], [/vengeance|desire for reveng/, "Desireforavenge"],
  [/anti-?purge/, "Convertantipurgedefense"], [/magic bullet/, "Magicbulleteffect"], [/underworld/, "Underworldprotecc"], [/substitut/, "RobinSubstitutionEffect"],
  [/\bbond\b/, "BondExp"],
];
// a trait, or a status with a name of its own, when nothing else in the line says more: the icon the game gives those
const NAMED_RE = /\b(?:appl(?:y|ies)|inflicts?|grants?(?: (?:self|yourself|party|all allies|an ally|one ally))?) (?:an? |the |\d+ )?(?:trait )?\[([^\]]+)\]|^\[([^\]]+)\][^"\u201d]* is applied\b/i;
const IC_SEP = /[,;&]|\s\+\s|\s(?:and|then|but)\s|\.\s|:\s/g;
function clauseAt(t, i, j) {
  let a = 0, b = t.length, m; IC_SEP.lastIndex = 0;
  while ((m = IC_SEP.exec(t))) { if (m.index + m[0].length <= i) a = m.index + m[0].length; else if (m.index >= j) { b = m.index; break; } }
  return t.slice(a, b);
}
// (0.78.0) The words of an effect without those that only say when it works, what it scales with or whose NP it's for:
// "all allies whose NP type is a Quick card", "based on the number of Curse stacks", "when the NP gauge is above 50%".
// Those name other effects, which the icon and the Workshop's reader (61-skill-reader.js) used to take for the effect.
const FX_ASIDE = [
  /\b(?:when(?:ever)?|while|if|by)\s+(?:you(?: are|'re)?\s+)?(?:attack\w*\s+)?(?:with|us(?:e|ing))\s+(?:an?\s+)?(?:(?:buster|arts|quick)(?:\s+cards?)?(?:,?\s+(?:and|or)\s+|,\s*|\/|\s*&\s*))+(?:buster|arts|quick)\s+(?:cards?|attacks?)\b/gi,
  /\bwith the \[?\w+\]? status\b(?: \(excluding[^)]*\))?/gi, /\bwhen you are (?:not )?invincible\b/gi,
  /\b(?:whose|with)\s+(?:np|noble phantasm)s?(?:\s+(?:card\s+)?type)?\s+(?:is|are)\s+(?:an?\s+)?(?:buster|arts|quick)(?:\s+(?:cards?|type)\b)*/gi,
  /\b(?:based on|depending on|according to|proportional to|scal(?:es|ing) with)\b[^,;.&)]*?(?=\s+by\s+[+\d]|[,;.&)]|$)/gi,
  /\b(?:per|for (?:each|every))\s+(?!turns?\b)[^,;.&)]*?(?=\s+by\s+[+\d]|[,;.&)]|$)/gi,
  /\b(?:when(?:ever)?|while|if|as long as|unless)\b(?!\s+(?:(?:this unit|you|they)(?:'re| are| is|'s)?\s+)?(?:defeat|damaged|hit\b|attacked|dies|taking|being))[^,;&)"\]>]*?(?=\s+by\s+[+\d]|\.(?:\s|$)|[,;&)"\]>]|$)/gi
];
function fxCore(line) {
  const t = String(line || ""), c = FX_ASIDE.reduce((x, re) => x.replace(re, " "), t).replace(/\s+/g, " ").trim();
  return /[a-z]{2}/i.test(c) ? c : t;
}
// what the effect itself names comes first; what's named in its conditions and [traits] is only a suggestion after it
function iconMatches(line) {
  // (0.87.4) "City, Burning or Forest Battlefield" burns nobody, and a status called [Soul Power] isn't attack power
  line = fieldNoBurn(String(line || "")).replace(/\[(?!np\b|attack|atk)[^\]:]*\bpower\]/gi, (x) => x.replace(/power\]$/i, "status]"));
  const core = fxCore(line), out = [];
  // (a state it gives keeps its name: "Apply a [Living Flame] state")
  const bare = core.replace(/\[[^\]]*\]/g, (b, at) => /\b(?:appl(?:y|ies)|inflicts?|grants?)\s+(?:an? |\d+ )?$/i.test(core.slice(0, at)) ? b : " ");
  const add = (t) => iconHits(t).forEach((k) => { if (!out.includes(k)) out.push(k); });
  add(bare); add(core);
  if (!out.length) { const m = NAMED_RE.exec(line), k = m ? (/^roman$/i.test(m[1]) ? "B:360" : "B:520") : ""; if (iconKnown(k)) out.push(k); }
  add(line);
  return out;
}
function iconHits(line) {
  // ("C. Stars": that full stop doesn't end anything)
  const t = String(line || "").toLowerCase().replace(/\s+/g, " ").replace(/\bc\. ?(?=star)/g, "crit ").trim();
  const hits = [];
  ICON_RULES.forEach((r, order) => {
    const re = new RegExp(r[0].source, "g"); let m;
    while ((m = re.exec(t))) {
      const c = clauseAt(t, m.index, m.index + m[0].length);
      const k = typeof r[1] === "function" ? r[1](c, m) : r[1];
      if (iconKnown(k)) hits.push({at: m.index, order, k});
      if (!m[0].length) re.lastIndex++;
    }
  });
  hits.sort((a, b) => a.at - b.at || a.order - b.order);
  const seen = new Set(), out = [];
  hits.forEach((h) => { if (!seen.has(h.k)) { seen.add(h.k); out.push(h.k); } });
  return out;
}
const guessCache = new Map();
function guessIcon(line) {
  const k = lnKey(line); if (guessCache.has(k)) return guessCache.get(k);
  const g = iconMatches(line)[0] || ""; if (guessCache.size > 2000) guessCache.clear(); guessCache.set(k, g); return g;
}
/* ---------- (0.78.0) a skill's own icon, from its effects ---------- */
// The game gives a skill the icon of its first effect, with icons of their own for two or three cards at once and for
// ATK with DEF. Checked against NA's own skills (tests/test_76_skill_icons.py). A kind the game has no skill icon for
// (Burn, say) shows its effect icon.
const SKILL_IC = {Powerup: 300, Specialpowerup: 301, Nppowerup: 302, Npdamageupboost: 302, Critdmgup: 303, Quickcriticaldamageup: 303, Quickupstatus: 304, Quickdamageup: 304, Quickdmgboostup: 304, Permquickup: 304,
  Artsupstatus: 305, Artsdamageup: 305, Artsdmgboostup: 305, Permartsup: 305, Busterupstatus: 306, Busterdamageup: 306, Busterdmgboostup: 306, Surehit: 310, Starrateresup: 311, Quickabsorpt: 311,
  Specialinvinciblepierce: 312, NPOvercharge: 313, Hitcountup: 323, Ignoredefense: 334, Defenseup: 400, DmgResistUp: 400, Removalresistup: 401, Avoid: 402, Invincible: 403, Specialinvincible: 403, GutsHpUp: 404,
  Instaresistup: 407, Instakillimmunity: 409, Debuffimmune: 411, Maxhpup: 412, Statusup: 500, Resistancedown: 502, Attackdown: 503, DmgResistDown: 504, Busterresistdown: 504, Artsresistdown: 504, Quickresistdown: 504, "B:539": 504, "B:347": 400,
  Nppowerdown: 506, Stunstatus: 508, Charmstatus: 509, Poison: 510, Npseal: 512, Skillseal: 512, BuffRemoval: 512, NpChargeDrain: 513, Critchndown: 520, BuffBlock: 521, Instapowerup: 522, Instaresistdown: 524, Curse: 527,
  Starrateresdown: 537, Sleep: 543, Ignoredebuffres: 544, Hpregen: 600, NpCharge: 601, Startnp: 601, Npchargeup: 602, GainStars: 603, Stargainup: 604, Stargainturn: 605, Npgainturn: 607, Removedebuff: 608, Skillreloading: 609,
  NPGainUpDmg: 612, Enemyfocus: 700, Livingflame: 707, Magicbulleteffect: 813, RobinSubstitutionEffect: 814, "B:331": 332, "B:1008": 1004};
// (what an icon stands for, for the ones the game's data names after something else)
const SK_IC_SAYS = {"K:00301": "Special attack up", "K:00308": "Buster star gather up", "K:00309": "Arts star gather up", "K:00314": "Quick and Arts up", "K:00315": "Arts and Buster up", "K:00316": "Quick and Buster up", "K:00317": "All three cards up",
  "K:00328": "ATK and DEF up", "K:00401": "Debuff resist up", "K:00512": "Seal / remove buffs", "K:00513": "Charge down", "K:00600": "Restore HP", "K:00601": "NP charge", "K:00603": "Gain stars", "K:00604": "Star drop up", "K:00605": "Stars every turn"};
const skIconLabel = (k) => SK_IC_SAYS[k] || ICON_LABEL(k);
// the icon of a skill of a servant you made: the one picked in the Workshop, else from what the skill does
// (set: which of their skill sets, 0 for the usual one)
function customSkillIcon(s, i, info, set) {
  const k = s && s.kit, sk = set ? k && k.sets && k.sets[set - 1] && k.sets[set - 1].sk : k && k.sk, mine = sk && sk[i] && sk[i].ic;
  if (mine && iconKnown(mine)) return mine;
  const f = info || (s && s.skillInfo || [])[i] || {}, lines = effectLines(f.effect);
  return skillIconOf(lines.length ? lines : scalesOf(f).map((r) => r.label || ""), f.name);
}
// (0.82.0) the icon of one of their passives, by its name: the one kept in the kit (NA's own, or picked in the Workshop)
function kitPsOf(s, x) {
  const full = (p) => (String(p.name || "").trim() + (p.rank ? " " + String(p.rank).trim() : "")).trim(), n = full(x);
  return ((s && s.custom && s.kit && s.kit.ps) || []).find((q) => q && full(q) === n) || null;
}
function customPsIcon(s, x) { const p = kitPsOf(s, x); return p && iconKnown(p.ic) ? p.ic : ""; }
// what a passive has without a pick: NA's icon for one of that name, else its first effect's
const psLibIcon = (p) => { const o = psLib().find((x) => x.name === p.name); return o && iconKnown(o.ic) ? o.ic : ""; };
const psAutoIcon = (p) => psLibIcon(p) || guessIcon((p.e || [])[0] || "");
// the picker for one (p: the kit's passive); done() runs after a pick
function openPsPick(btn, p, done) {
  const auto = psAutoIcon(p), sug = Array.from(new Set([auto].concat((p.e || []).map(guessIcon)).filter(Boolean)));
  openSkillPick(btn, {title: "Icon for this passive", text: [p.name, p.rank].filter(Boolean).join(" "), mine: iconKnown(p.ic) && p.ic !== auto ? p.ic : "", auto: auto, sug: sug, set: (v) => { p.ic = v || psLibIcon(p); done(); }});
}
// on their page the icon is a button, for whoever can change them
function psIconHTML(s, x, i) {
  const p = kitPsOf(s, x); if (!p) return icHTML(passiveIcon(s, x), "sk-ic ps-ic");
  const k = customPsIcon(s, x), lab = (k ? "Icon: " + skIconLabel(k) + ". Press to change" : "Add an icon to this passive");
  if (S.readOnly || !S.servants.some((y) => y.id === s.id)) return icHTML(k, "sk-ic ps-ic");
  return `<button type="button" class="ps-icb" data-action="ps-icon" data-i="${i}" title="${esc(lab)}" aria-label="${esc(lab)}">${icHTML(k, "sk-ic ps-ic") || `<i class="ic-add" aria-hidden="true"></i>`}</button>`;
}
const SKILL_IC_CARDS = {QA: 314, AB: 315, QB: 316, QAB: 317};
const skIcKey = (n) => "K:" + String(n).padStart(5, "0");
function skillIconOf(lines, name) {
  const fx = [];
  (lines || []).forEach((l) => String(l || "").split(/\s+&\s+/).forEach((p, i, a) => {
    // "Decrease ATK & DEF": the verb is for both
    const verb = i && !/^\W*(?:[a-z]+ly )?(?:increas|decreas|reduc|appl|inflict|grant|gain|restor|remov|charg|boost|rais|lower|recover)/i.test(p) ? (/^\W*((?:in|de)creas\w*|reduc\w*|boost\w*|rais\w*|lower\w*)/i.exec(a[0]) || [])[1] : "";
    const t = (verb ? verb + " " : "") + p, k = guessIcon(t); if (k) fx.push({k: k, t: t.toLowerCase(), bad: /\[demerit\]/i.test(l)});
  }));
  // demerits don't name a skill, and what only might happen comes after what does
  const good = fx.filter((f) => !f.bad), sure = good.filter((f) => !/^\W*(?:(?:high|medium|low|small) )?chance to (?:increase|apply|gain)/.test(f.t)), list = sure.length ? sure : good.length ? good : fx, one = list[0];
  if (!one) return skillIconByName(name);
  let id = SKILL_IC[one.k];
  const cardOf = (f) => ({Quickupstatus: "Q", Quickdamageup: "Q", Artsupstatus: "A", Artsdamageup: "A", Busterupstatus: "B", Busterdamageup: "B"})[f.k];
  if (cardOf(one)) {
    // the cards it raises before anything else
    const run = []; for (const f of list) { const c = cardOf(f); if (!c) break; run.push(c); (f.t.match(/\b(?:quick|arts|buster)\b/g) || []).forEach((w) => run.push(w.charAt(0).toUpperCase())); }
    id = SKILL_IC_CARDS[["Q", "A", "B"].filter((c) => run.includes(c)).join("")] || id;
  } else if (list[1] && ((one.k === "Powerup" && list[1].k === "Defenseup") || (one.k === "Defenseup" && list[1].k === "Powerup"))) id = 328;
  else if (one.k === "Starrateresup" || one.k === "Quickabsorpt") id = /\bbuster\b/.test(one.t) ? 308 : /\barts\b/.test(one.t) ? 309 : id;
  else if (one.k === "Hpregen") id = /(?:each|every|per) turn/.test(one.t) ? 606 : /increas\w*|boost|heal\w* (?:up|effect|power|received)|recovery (?:up|amount)/.test(one.t) ? 611 : id;
  const key = id ? skIcKey(id) : "";
  return iconKnown(key) ? key : one.k;
}
// no effect to go by yet: a skill called what NA calls one of its own ("Charisma") has that one's icon
let SK_NAME_IC = null;
function skillIconByName(name) {
  const base = (t) => String(t || "").toLowerCase().replace(/\s+(?:ex|[a-e][+-]*)$/, "").trim(), n = base(name); if (!n) return "";
  if (!SK_NAME_IC) {
    const by = new Map();
    ATLAS_S.forEach((x) => (x.sk || []).forEach((k) => [k].concat(k.u || []).forEach((q) => { const b = base(q.n); if (!b || !q.ic) return; const m = by.get(b) || new Map(); m.set(q.ic, (m.get(q.ic) || 0) + 1); by.set(b, m); })));
    SK_NAME_IC = new Map(Array.from(by, (e) => [e[0], Array.from(e[1]).sort((a, b) => b[1] - a[1])[0][0]]));
  }
  return SK_NAME_IC.get(n) || "";
}
// Your pick for a line (k: its lnKey). (0.86.1) A dash or a bracket put around the line later doesn't lose it.
const lnLoose = (k) => k.replace(/^[^\p{L}\p{N}[<]+|[^\p{L}\p{N}\]>%]+$/gu, "");
function linePick(s, k) {
  const map = s && s.lineIcons && typeof s.lineIcons === "object" ? s.lineIcons : null; if (!map) return undefined;
  if (map[k] !== undefined) return map[k];
  const l = lnLoose(k), at = l && Object.keys(map).find((x) => lnLoose(x) === l); return at ? map[at] : undefined;
}
// what a line shows: your pick, nothing if you chose no icon, else the guess (when guessing is on)
function lineIcon(s, line) {
  const mine = linePick(s, lnKey(line));
  if (mine === "none") return {k: "", how: "none"};
  if (mine && iconKnown(mine)) return {k: mine, how: "mine"};
  const st = iconAuto ? ownStatusOf(line, ownNameIcons(s)) : ""; if (st) return {k: st, how: "auto"};
  const g = iconAuto ? guessIcon(line) : "";
  return {k: g, how: g ? "auto" : "empty"};
}
const lineIconLab = (ic) => ic.k ? "Icon: " + ICON_LABEL(ic.k) + (ic.how === "auto" ? " (guessed)" : "") + ". Press to change" : "Add an icon to this line";
// the button that changes a line's icon (or, in the skill table, a value's that no line is about)
const lineIconBtn = (s, line, ic) => `<button type="button" class="ln-ic ${ic.how}" data-action="ln-icon" data-sid="${esc(s.id)}" data-k="${esc(lnKey(line))}" data-t="${esc(line)}" title="${esc(lineIconLab(ic))}" aria-label="${esc(lineIconLab(ic))}">${ic.k ? icHTML(ic.k) : `<i class="ic-add" aria-hidden="true"></i>`}</button>`;
function iconLinesHTML(s, text, view) {
  const can = !view && !S.readOnly && s && S.servants.some((x) => x.id === s.id);
  return effectLines(text).map((l) => {
    const ic = lineIcon(s, l);
    if (!can) return ic.k ? `<span class="ln ln-i">${icHTML(ic.k)}<span class="ln-t">${esc(l)}</span></span>` : `<span class="ln">${esc(l)}</span>`;
    return `<span class="ln ln-i">${lineIconBtn(s, l, ic)}<span class="ln-t">${esc(l)}</span></span>`;
  }).join("");
}

/* ---------- (0.85.0) the skill table: icons at the values instead of the lines ---------- */
// the icon the game's data has for a value of that name (ATLAS_S's sk[].v: [name, Lv 1, Lv 10, unit, icon]): the
// servant's own skills first, then the one most of NA's skills have
let ROW_IC = null;
const npsOf = (x) => x && x.np && x.np.n ? (x.np.u || []).concat([x.np]) : [];
function rowIconNA(label, a, np) {
  const key = String(label || "").trim().toLowerCase(); if (!key) return "";
  if (a && np) for (const n of npsOf(a).reverse()) for (const r of n.r.concat(n.o)) if (r[2] && r[0].toLowerCase() === key && iconKnown(r[2])) return r[2];
  if (a && !np) for (const k of a.sk || []) for (const q of (k.u || []).concat([k])) for (const v of q.v) if (v[4] && v[0].toLowerCase() === key && iconKnown(v[4])) return v[4];
  if (!ROW_IC) {
    const by = new Map(), byNp = new Map(), add = (to, t, ic) => { if (!ic || !iconKnown(ic)) return; const n = t.toLowerCase(), m = to.get(n) || new Map(); m.set(ic, (m.get(ic) || 0) + 1); to.set(n, m); };
    const most = (m) => new Map(Array.from(m, (e) => [e[0], Array.from(e[1]).sort((x, y) => y[1] - x[1])[0][0]]));
    ATLAS_S.forEach((x) => {
      (x.sk || []).forEach((k) => (k.u || []).concat([k]).forEach((q) => q.v.forEach((v) => add(by, v[0], v[4]))));
      npsOf(x).forEach((n) => n.r.concat(n.o).forEach((r) => add(byNp, r[0], r[2])));
    });
    ROW_IC = {sk: most(by), np: most(byNp)};
  }
  return (np ? ROW_IC.np.get(key) || ROW_IC.sk.get(key) : ROW_IC.sk.get(key) || ROW_IC.np.get(key)) || "";
}
// a value's name in the page's words: the wiki's "Buster +" is Buster Up, "Defense \u2212" Defense Down
const rowWords = (label) => String(label || "").trim().replace(/\s*\+$/, " Up").replace(/\s*[-\u2212\u2013]$/, " Down").replace(/\s*[-\u2212\u2013](?= \()/, " Down").replace(/\s*\+(?= \()/, " Up");
// A name can start with what it counts or when it works: "1 Curse Guts Removal Chance+", "1 Attack DEF+", "Forest or City
// Attack+", "Curse Buster Crit+". The icon is for what comes after that.
const ROW_FIELD = "\\[?(?:sunlight|burning|near water|waterside|forest|city|darkness|millennium castle)\\b(?: (?:battle)?field)?\\]?";
// ("Brave Chain C. Stars+", "On-Attack C. Stars+": the stars, whatever sets them off)
const ROW_PRE = new RegExp("^(?:(?:(?:buster|arts|quick|brave|mighty|extra) )+chain|(?:on|when)[- ]attack(?:ing)?|(?:1|one|per|each) (?:enemy|\\[[^\\]]+\\]|[a-z]+)(?: (?:stacks?|battlefield|field|units?))?|" + ROW_FIELD + "(?:(?:,? (?:or|and) |, ?)" + ROW_FIELD + ")*|(?!(?:buster|arts|quick|atk|attack|def|np|crit)\\b)[a-z]+ (?:or|and) [a-z]+(?= (?:np|atk|attack|def|crit|buster|arts|quick)\\b)|cursed?(?= (?:buster|arts|quick|crit|np|atk|attack|def)))\\s+(?=[a-z])", "i");
// the best guess from a value's name: short ones say less than a line does ("NP +", "Stars +", "vs. Dragon Damage +")
function rowGuess(label, np) {
  const pre = ROW_PRE.exec(String(label || "").trim()); if (pre) { const g = rowGuess(String(label).trim().slice(pre[0].length), np); if (g) return g; }
  const t = rowWords(String(label || "").replace(/ \(\d+% chance\)$/, "")), c = t.toLowerCase().replace(/^(?:party|own|self|ally|team|enemy)(?:'s)? /, ""), down = / down$/.test(c);
  // a Noble Phantasm's: "Damage" is the hit itself, "Stun chance" and "Guts (times)" are about Stun and Guts
  if (np ? /^(?:extra )?damage(?: up)?$/.test(c) : c === "damage") return guessIcon("Deal damage");
  if (/^(?:special damage|low-hp bonus)\b/.test(c)) return "Specialpowerup";
  const of = /^(.+?) (?:trigger )?chance$|^(.+?) \(times\)$/i.exec(t); if (of) { const g = rowGuess(of[1] || of[2], np); if (g) return g; }
  if (/^np(?: gauge)?(?: up| down)?$/.test(c)) return down ? "NpChargeDrain" : "NpCharge";
  if (/^(?:charge|np) (?:down|drain)|^drain chance/.test(c)) return "NpChargeDrain";
  if (/^np up up$/.test(c)) return "Nppowerup"; // ("NP Up+")
  if (/^np regen/.test(c)) return "Npgainturn";
  if (/^(?:c\. ?|crit\w* )?stars? regen/.test(c)) return "Stargainturn";
  if (/^absorption/.test(c)) return down ? "Starrateresdown" : "Starrateresup";
  if (/^crit\w* res\w*(?: up| down)?$/.test(c)) return down ? "Critdmgresdown" : "Critdamageresup";
  if (/^crit\w* (?:hit rate|hit chance|chance|rate) down/.test(c)) return "Critchndown";
  if (/^(?:guts|buff) removal(?! res)/.test(c)) return "BuffRemoval";
  if (/\bbuff (?:success )?chance down$/.test(c)) return "B:506";
  // (how hard a Curse, Burn or Poison hits is still that Curse)
  const dot = /^(curse|burn|poison) (?:damage|dmg)\b/.exec(c); if (dot) return dot[1][0].toUpperCase() + dot[1].slice(1);
  if (/^crit\w*(?: str)?(?: up| down)?(?:$|[:( ](?!.*\b(?:rate|chance|res)))/.test(c) && !/rate|chance up|resist|star/.test(c)) return /\bdown\b/.test(c) ? "Critdmgdown" : "Critdmgup";
  if (/^hp loss/.test(c)) return "HpDrainEffect";
  if (/^hp recover(?:y)? down/.test(c)) return "B:527";
  if (/^(?:buff|debuff|mental debuff) (?:success )?chance up/.test(c)) return "Statusup";
  if (/^mental resist up/.test(c)) return "Removalresistup";
  if (/stars? lost$/.test(c)) return "Losestars";
  if (/^(?:debuffs? (?:remov\w*|cleans\w*)|(?:remov\w*|cleans\w*) debuffs?)\b/.test(c)) return "Removedebuff";
  if (/^command card type/.test(c)) return "Busterall";
  if (/^(?:c\. ?|crit\w* )?stars?(?: up| down)?$/.test(c)) return down ? "Losestars" : "GainStars";
  if (/^hp per turn/.test(c)) return "Hpregen";
  if (/^hp(?: up| down)?$/.test(c)) return down ? "HpDrainEffect" : "Hpregen";
  if (/^(?:damage |dmg |str |strength )?(?:up )?(?:vs\b|against\b)/.test(c)) return "Specialpowerup";
  if (/^c\. ?(?:dmg|damage)/.test(c)) return down ? "Critdmgdown" : "Critdmgup";
  return guessIcon(t);
}
// The line each value is about, as its place among them (-1: none). An effect line can name a few ("Increase ATK & DEF"):
// its first value takes the pick, the others keep their own. (0.87.0) all: the place for those others too.
function rowLines(info, lines, all) {
  const used = new Set(), names = lines.map((l) => iconAll(l).map(icSame)); let last = -1;
  return scalesOf(info).map((r) => {
    const g = icSame(rowGuess(r.label, info.np));
    // (0.87.4) a line with an amount of its own ("by 5% for each [Soul Power]"), or one that changes something, is only
    // it when no other is
    let at = g ? names.findIndex((x, i) => !used.has(i) && x[0] === g && !/\bby \d|\bchanges?\b/i.test(lines[i])) : -1;
    if (at < 0 && g) at = names.findIndex((x, i) => !used.has(i) && x[0] === g);
    // ("Arts +", "Buster +" and "Quick +" after each other are about one line that raises all three)
    if (at < 0 && g && last >= 0 && names[last].includes(g)) return all ? last : -1;
    if (at < 0 && g) at = names.findIndex((x, i) => !used.has(i) && x.includes(g));
    if (at >= 0) { used.add(at); last = at; }
    return at;
  });
}
// Which line each value is about, and so its icon: [{k, how, line}] in the values' order. A line you picked an icon for
// gives it to its value; "No icon" there takes it off.
function skillRowIcons(s, info) {
  const lines = effectLines(info && info.effect), a = s ? atlasOf(s) : null;
  const its = rowLines(info, lines);
  return scalesOf(info).map((r, j) => {
    const label = r.label || "", g = rowGuess(label, info.np), at = its[j];
    const line = at >= 0 ? lines[at] : "", own = lineIcon(s, line || label || "Value");
    if (own.how === "mine" || own.how === "none") return {k: own.k, how: own.how, line: line};
    const k = iconAuto ? (iconKnown(r.ic) ? r.ic : "") || (info.np && /^(?:extra )?damage(?: \+| up)?$/i.test(label) ? g : "") || rowIconNA(label, a, info.np) || rowIconNA(rowWords(label), a, info.np) || g || (line ? own.k : "") : "";
    return {k: k, how: k ? "auto" : "empty", line: line};
  });
}
// every effect a line names, the first one first
const iconAllCache = new Map();
function iconAll(line) {
  if (!iconAllCache.has(line)) { if (iconAllCache.size > 2000) iconAllCache.clear(); iconAllCache.set(line, iconMatches(line)); }
  return iconAllCache.get(line);
}
// A battlefield keeps its icon in the sentence, as on the wiki: in the game's words ("[Forest]") and in the wiki's
// ("Forest, City, or Darkness Battlefield").
const FIELD_IC = {sunlight: ["B:352", "Sunlightfield"], burning: ["B:353"], "near water": ["B:354", "Watersidefield"], waterside: ["B:354", "Watersidefield"], forest: ["B:355", "Forestfield"], city: ["B:407"], darkness: ["B:412"], "millennium castle": ["B:700"]};
const FIELD_ANY = Object.keys(FIELD_IC).join("|"), FIELD_RE = new RegExp("\\[(?:" + FIELD_ANY + ")(?: (?:battle)?field)?\\]|\\b(?:" + FIELD_ANY + ")\\b(?=(?:(?:,? (?:or|and) |, )(?:" + FIELD_ANY + "))* (?:battle)?fields?\\b)", "gi");
// (0.87.4) a Burning battlefield under a name that says nothing of burning, for whatever looks for the Burn status
const fieldNoBurn = (t) => t.replace(FIELD_RE, (x) => x.replace(/burning/i, "City")).replace(/\bburning(?=\]? (?:(?:status|state) )?(?:to|on) (?:the )?field\b)/gi, "City");
// So does a status or battlefield of your own: a picture picked for a line that gives "[Zonnebloem]" goes with that name in
// all of this servant's lines. (0.86.1) The picks of the skill itself (lines) come first, so another skill set can have a
// picture of its own for the same name, and a picture in your icon list goes with the status it's called after.
const NOT_A_NAME = /^\[(?:demerit|unstackable|stackable|treated as|unremov|cannot|can't|max|up to|unstack)/i;
const GIVES_RE = "\\b(?:grant|appl|add|inflict|remov|gain)\\w*\\s";
function statusNameIn(k) {
  const all = (k.match(/\[[^\]]+\]/g) || []).filter((x) => !NOT_A_NAME.test(x)), given = new RegExp(GIVES_RE + "[^[\\]]*(\\[[^\\]]+\\])", "i").exec(k);
  if (given && all.includes(given[1])) return given[1];
  if (all.length) return new Set(all).size === 1 ? all[0] : "";
  const m = new RegExp(GIVES_RE + "(?:(?:yourself|self|own|party|(?:all|one|an) (?:allies|ally|enem\\w+)|a|an|the)\\s+)*([a-z][a-z' -]{2,30}?)(?= status\\b| state\\b| \\(| for \\d|,|$)", "i").exec(k);
  return m && !/\b(?:buff|debuff|effect)s?\b/i.test(m[1]) && !guessIcon(m[1]) ? "[" + m[1] + "]" : "";
}
let myNamesRaw = null, myNames = [];
function myStatusNames() {
  let raw = ""; try { raw = localStorage.getItem(MY_IC_KEY) || ""; } catch (e) { /* no storage: no list */ }
  if (raw !== myNamesRaw) { myNamesRaw = raw; myNames = myIcons().reverse().map((x) => ["[" + x.n.toLowerCase().replace(/[-_\s]+/g, " ").trim() + "]", x.k]).filter((x) => x[0].length > 5 && !/^\[(?:custom|my) icon\]$/.test(x[0])); }
  return myNames;
}
function ownNameIcons(s, lines) {
  const map = s && s.lineIcons && typeof s.lineIcons === "object" ? s.lineIcons : {};
  const out = new Map(s && !S.readOnly && S.servants.some((x) => x.id === s.id) ? myStatusNames() : []);
  const add = (k, ic) => { if (!isMyIcon(ic)) return; const n = statusNameIn(k); if (n) out.set(n, ic); };
  Object.keys(map).forEach((k) => add(k, map[k]));
  (lines || []).slice().reverse().forEach((l) => { const k = lnKey(l); add(k, linePick(s, k)); });
  return out;
}
// where a line says one of those names: [at, length, icon]. Without brackets it has to be written as a name, "Daybreak"
function ownNamesAt(l, names) {
  const out = [], low = l.toLowerCase();
  names.forEach((ic, n) => {
    for (let i = low.indexOf(n); i >= 0; i = low.indexOf(n, i + 1)) out.push([i, n.length, ic]);
    const w = n.slice(1, -1), re = new RegExp("(?:" + GIVES_RE + "|\\b(?:has|have|with|in|per|each|when)\\s)[^,;.()[\\]]*?\\b(" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")(?![\\w\\]-])", "gi"); let m;
    while ((m = re.exec(l))) { const at = m.index + m[0].length - m[1].length; if (/\p{Lu}/u.test(l[at]) && !out.some((x) => at >= x[0] && at < x[0] + x[1])) out.push([at, w.length, ic]); }
  });
  return out;
}
// the status of your own a line gives, if it gives one
const ownStatusOf = (line, names) => { if (!names.size) return ""; const l = String(line || ""), g = new RegExp(GIVES_RE, "i").exec(l), hit = g && ownNamesAt(l, names).filter((x) => x[0] > g.index).sort((a, b) => a[0] - b[0])[0]; return hit ? hit[2] : ""; };
// A status a line only counts or needs shows its icon at its name: "based on the number of Curse stacks", "per [Burn]",
// "against [Cursed] enemies"
const HAS_IN_RE = /(?<!stackable )\b(?:number of|per|each|every|has|have|in an?|with|against)\s+(?:an? |the )?(\[?(?:curse|burn|poison|charm|stun|sleep|guts)(?:e?d|ned|ing)?\b(?:\]|(?= (?:stacks?|status(?:es)?|states?|enem\w+)\b)))/gi;
const HAS_IC = {cu: "Curse", bu: "Burn", po: "Poison", ch: "Charmstatus", st: "Stunstatus", sl: "Sleep", gu: "GutsHpUp"};
// The cards an attack has to be made with ("when attacking with Arts Cards", "with normal Quick attacks") show the card, and
// a buff that's taken off shows which one ("Removes their Guts status").
const CARD_IN = {arts: "Artsmini", buster: "Bustermini", quick: "Quickmini", extra: "Extramini"};
const CARD_IN_RE = /\b(?:with|using)\s+(?:an? |your |own |normal |critical )*\[?(arts|buster|quick|extra)\b(?=\]? (?:command )?(?:cards?|attacks?)\b)/gi;
// (0.87.0) The cards a line is about show too, unless its value says them: "critical damage of Buster cards", "Buster Card
// Critical Strength", "whose NP type is a Quick card", each card of a list. [[at, card]]
const CARD_CRIT_RE = /\b(buster|arts|quick|extra)(?= (?:command )?cards?(?:'s|s'|')? (?:crit|c\. star|star))/gi;
const CARD_OF_RE = /\b(?:of|with|using|for|is|are)\s+(?:(?:an?|the|your|own|its|their|all|normal|critical)\s+)*((?:(?:buster|arts|quick|extra)(?:\s+(?:command\s+)?cards?)?(?:,?\s+(?:and|or)\s+|,\s*|\/|\s*&\s*))*(?:buster|arts|quick|extra)\s+(?:command\s+)?(?:cards?|attacks?))\b/gi;
function cardsOf(l) {
  const out = []; let m; CARD_OF_RE.lastIndex = 0;
  while ((m = CARD_OF_RE.exec(l))) { const at = m.index + m[0].length - m[1].length, re = /\b(?:buster|arts|quick|extra)\b/gi; let w; while ((w = re.exec(m[1]))) out.push([at + w.index, w[0].toLowerCase()]); }
  CARD_CRIT_RE.lastIndex = 0; while ((m = CARD_CRIT_RE.exec(l))) { const i = m.index; if (!out.some((x) => x[0] === i)) out.push([i, m[1].toLowerCase()]); }
  return out;
}
// Another effect a line only talks about: "Ignores Debuff Resistance and Immunity", "the value of NP Damage Up", "as Sacrifice"
const SAYS_IN_RE = /\b(?:ignor\w*|value of|selected as|(?<=ignor\w* debuff resist\w* )and)\s+(debuff resist\w*|(?:debuff )?immunity|np (?:damage|dmg|strength) up|sacrifice)\b/gi;
const saysIcon = (w) => /^(?:debuff )?imm/i.test(w) ? "Debuffimmune" : /^debuff/i.test(w) ? "Removalresistup" : /^np/i.test(w) ? "Nppowerup" : "Instapowerdown";
const OFF_WORD = "(?:guts|evade|evasion|invinc\\w*|taunt|target focus|protagonist correction|anti-?enforcement def\\w*)\\b";
const OFF_IN_RE = new RegExp("\\b(?:(?:remov\\w*|cannot ignore)\\s+(?:(?:their|its|all|any|one|the|target'?s?|enem\\w*'?s?'?|\\d+)\\s+)*\\[?(" + OFF_WORD + "(?:\\]?(?:,? (?:or|and) |, | & |\\/)\\[?" + OFF_WORD + ")*)|(?:grant|appl)\\w*\\s+(?:(?:self|yourself|party|all allies)\\s+)?(" + OFF_WORD + "(?:(?:,? (?:or|and) |, | & |\\/)" + OFF_WORD + ")+))", "gi");
const offIcon = (w) => /^protag/i.test(w) ? "Debuffimmune" : /^invinc/i.test(w) ? "Invincible" : /^ev/i.test(w) ? "Avoid" : guessIcon(w);
// ("Evade or Invincible": each of them)
function offsAt(l) {
  const out = []; let m; OFF_IN_RE.lastIndex = 0;
  while ((m = OFF_IN_RE.exec(l))) { const t = m[1] || m[2], at = m.index + m[0].length - t.length, re = new RegExp(OFF_WORD, "gi"); let w; while ((w = re.exec(t))) out.push([at + w.index, offIcon(w[0]), !!m[2]]); }
  return out;
}
// (0.87.0) the "&" of "Increases Buster & Arts performance" is inside a list of cards, which one effect is about
const inCards = (t, i) => { const c = cardList(t); return !!c && i > c[0].at && i < c.end; };
// where a line's effects start: [at, words]. "A & B" and "A + B" are two; an explanation in <…> stays together
function fxParts(l) {
  const out = []; let from = 0, depth = 0; const whole = /^</.test(l) ? 1 : 0;
  for (let i = 0; i < l.length; i++) {
    const c = l[i];
    if (c === "<" || c === "[") depth++; else if (c === ">" || c === "]") depth = Math.max(0, depth - 1);
    const m = depth <= whole && /^ (?:&|\+) /.exec(l.slice(i, i + 3)); if (m && inCards(l.slice(from), i - from)) continue; if (m) { out.push([from, l.slice(from, i)]); from = i + 3; i += 2; continue; }
    const v = depth <= whole && c === " " && FX_NEXT.exec(l.slice(i, i + 16)); if (v) { out.push([from, l.slice(from, i)]); from = i + v[0].length; i = from - 1; }
  }
  out.push([from, l.slice(from)]);
  // an opening bracket and "Growth:" come before the icon, as on the wiki (0.87.4: a colon inside "[Stackable: Max 3]" doesn't
  // make the words before it such a name)
  return out.map((x) => { const m = /^(?:[-\u2013\u2022]\s+)?[(<"\u201c\s]*(?:(?:\[[^\]:]*\]|[^:()<>[\]]){1,48}:\s+(?=\S))?/.exec(x[1]), n = m ? m[0].length : 0; return [x[0] + n, x[1].slice(n)]; });
}
// "Increase your Buster (3 turns) or apply Invincible", "Expend 10 C. Stars and apply Evade": a verb starts the next effect
const FX_NEXT = /^ (?:or|and) (?=(?:apply|increase|decrease|restore|gain|inflict|remove|deal|reduce|charge) )/i;
// (0.86.0) What sets an effect off has an icon of its own in the game, in front of the effect's: 'Apply a state that
// "decreases DEF when damaged"'. e: the words with the effect in them.
const FX_WHEN = [
  [/\b(?:perform|mak|trigger|us)(?:ing|s|ed|e) (?:an? )?(?:\w+ )?chain\b|\b(?:when|after|during) (?:an? )?(?:\w+ )?chain\b/i, () => "B:331"],
  [/\bwhen guts (?:is|gets) (?:activat|trigger)\w*/i, () => "B:365"],
  [/\b(?:when(?: you(?: are|'re)?| an ally is)?|upon) (?:defeated|defeat)\b/i, () => "B:350"],
  [/\bwhen (?:(?:you(?: are|'re)|critically) )?(?:damaged|attacked|hit)\b|\bwhen (?:taking|receiving) (?:an? )?(?:damage|critical|attacks?\b)/i, () => "B:331"],
  [/\b(?:when(?! (?:guts|the np))|during|before)\b[^"\u201d]*(?<!special )\battacks?(?:ing)?\b|\bbefore (?:deal|inflict)\w* [^"\u201d]*damage|\bwhen (?:you )?perform\w* [^"\u201d]*attack/i, (e) => /^(?:decreas|reduc|inflict|remov(?!\w* [^,;.]*\bdebuffs?\b)|applies (?:poison|curse|burn)|(?:[a-z]+ )*chance to (?:inflict|remov(?!\w* [^,;.]*\bdebuffs?\b)|apply))/i.test(e) ? "Debuffatk" : "B:333"],
  [/\bafter \d+ turns?\b|\b\d+ turns? later\b|\bat the end of (?:the )?(?:\w+ )?turn\b/i, (e) => /^(?:decreas|inflict|stun)/i.test(e) && !/enem/i.test(e) ? "B:525" : "B:331"],
];
const FX_TURNS = /\b(?:each|every) turn\b|\bat the start of (?:the )?turn\b/i;
// (these icons say it themselves)
const FX_SETS = ["B:333", "Debuffatk", "B:331", "B:365", "B:343", "DelayedBuff", "DelayedDebuff"];
const FX_TIMED = ["Npgainturn", "Stargainturn", "NPGainUpDmg", "BuffWhenDefeat", "DebuffWhenDefeat", "DelayedBuff", "DelayedDebuff"];
function fxWhen(part, said) {
  part = part.replace(/<[^>]*>?/g, " "); if (/\[?confusion\]?/i.test(part)) return "";
  const e = (said || part).replace(/^\W*(?:appl(?:y|ies) )?(?:an? )?(?:state|status) (?:that|where|of) /i, "").replace(/^\W*(?:at the end of [^,]*, )?\W*/i, "");
  // (a value's own kind: "NP gained when damaged", "Star Drop Rate when attacking", which the game shows as just that)
  if (!said && /\b(?:np (?:gain|gained)|star (?:drop|gather)|crit\w* (?:hit )?rate)\b/i.test(part)) return "";
  // (0.87.3) nor critical damage "when attacking with Quick Cards": it's only ever dealt when attacking.
  // ("Critical Strength (3 turns) when attacking with Quick Cards" is a buff that starts with the attack, though)
  if (!said && /\bcrit\w* (?:hit )?(?:damage|dmg|strength)\b(?:(?!\d+ (?:turn|time))[^,;(])*\bwhen (?:you )?attacking with\b/i.test(part)) return "";
  if (/\bdebuff-?on|\bbuff-?on|\bon-(?:guts|np)/i.test(part)) return "";
  const w = FX_WHEN.find((x) => x[0].test(said || part)) || (said && FX_WHEN.find((x) => x[0].test(part))); if (w) return w[1](e);
  if (/\bafter every turn\b/i.test(part)) return "B:343";
  if (/\[?(?:infinite growth|protection of sakatsuki)\]?/i.test(part) && /^\W*(?:grant|appl)/i.test(part)) return "B:343";
  return said && FX_TURNS.test(said) ? "B:343" : "";
}
// a verb for all of them: "Increase ATK & DEF"
const FX_VERB = /^\W*(?:[a-z]+ly )?(?:increas|decreas|reduc|appl|inflict|grant|gain|restor|recover|remov|charg|boost|rais|lower|deal|ignor|chance|seal|\d)/i;
const fxVerb = (parts, i) => { if (!i || FX_VERB.test(parts[i][1]) || /\b(?:in|de)creas/i.test(parts[i][1])) return ""; for (let j = i - 1; j >= 0; j--) { const m = /\b((?:in|de)creas\w*|reduc\w*|boost\w*|remov\w*)\b/i.exec(parts[j][1]); if (m) return m[1] + " "; } return ""; };
// icons that say the same about a value and a line
const IC_SAME = {"B:388": "Extraattackup", "B:366": "Busterall", Critchnup: "crit", Critchndown: "critd", Permartsup: "Artsupstatus", Artsdamageup: "Artsupstatus", Permquickup: "Quickupstatus", Quickdamageup: "Quickupstatus", Busterdamageup: "Busterupstatus", Burnup: "Burn", CurseDmgUp: "Curse", Poisonup: "Poison", DmgResistUp: "Defenseup", Startnp: "NpCharge", Quickcriticaldamageup: "Critdmgup", Quickabsorpt: "Starrateresup", Instapowerdown: "Instapowerup", NPGainUpDmg: "Npchargeup"};
const icSame = (k) => IC_SAME[k] || k;
// two or three cards one verb is for: [{at, w}], and where the list ends
const CARDS_RE = /\b(?:buster|arts|quick)\b(?: cards?)?(?:(?:,? (?:and|or) |, ?|\/| ?& ?)(?:buster|arts|quick)\b(?: cards?)?)+/i;
function cardList(t) {
  const m = CARDS_RE.exec(t); if (!m || !/(?:increas|decreas|reduc|rais|boost|lower)\w*[^"\u201d]*$/i.test(t.slice(0, m.index))) return null;
  // (what it's changed to, or whose cards they are, isn't what goes up)
  if (/\b(?:with|using|between|to|of|is|from)\s+(?:an? |your |own |normal )*$/i.test(t.slice(0, m.index))) return null;
  const out = [], re = /\b(?:buster|arts|quick)\b/gi; let w; while ((w = re.exec(m[0]))) out.push({at: m.index + w.index, w: w[0]});
  out.end = m.index + m[0].length; return out;
}
// The effects of a skill its table has no value for, line by line: [[at, icon]]. They're the ones whose icon stays in the
// text (Evade, a buff on attack); the others have theirs in the table.
function fxNoRow(info) {
  const rows = scalesOf(info), have = new Set(rows.map((r) => icSame(rowGuess(r.label, info.np)))), lines = effectLines(info && info.effect), its = new Set(rowLines(info || {}, lines));
  // (0.87.0) a value that's about another line says nothing about this one: "Arts +" for "Increase own Arts performance",
  // next to "performing a Brave Chain increases Arts, Buster and Quick performance"
  const at = rowLines(info || {}, lines, true), inRow = (g, n) => have.has(g) && (its.has(n) || !rows.some((r, j) => icSame(rowGuess(r.label, info.np)) === g) || rows.some((r, j) => icSame(rowGuess(r.label, info.np)) === g && (at[j] < 0 || at[j] === n)));
  // ("ATK & DEF +" is about both; a name that only mentions something, like "1 Curse Guts Removal+", isn't about that)
  rows.forEach((r) => { const p = rowWords(r.label).split(/ ?& ?| and |\/| \+ /); if (p.length > 1) p.forEach((x) => have.add(icSame(rowGuess(x + (/ (?:up|down)$/i.test(x) ? "" : / down\b/i.test(p[p.length - 1]) ? " Down" : " Up"), info.np)))); });
  return lines.map((l, n) => {
    // (what the next line explains has its icon or its value there: "<Growth: Increases own Max HP …>")
    const ex = /^<([^:()<>]{1,48}):\s+(.*)/.exec(lines[n + 1] || ""); if (ex && l.includes(ex[1]) && FX_VERB.test(ex[2])) return [];
    // (it only introduces the next ones, or only explains a name: "Eternal-Sleep: Similar to Stun, …")
    if ((/:$/.test(l) && !/^\W*(?:in|de)creas[^:]*\.\s[^.:]*:$/i.test(l) && !/^\W*(?:grant|appl)\w* .*(?:\bon-|-on-|\bdelayed )/i.test(l)) || (/^[(<][^:()<>]{1,48}:\s/.test(l) && !FX_VERB.test(l.replace(/^[^:]*:/, "")))) return [];
    // (its own fixed amount isn't in the table, whatever another line's value is: "Charge your NP gauge by 10%")
    const parts = fxParts(l), out = [], quotes = new Set(), fixed = !its.has(n) && parts.length === 1 && /\bby \d|\bwith [\d,]+ (?:damage|hp)\b/i.test(l);
    parts.forEach((x, i) => {
      if (/^\W*(?:the|this) (?:effect|buff|state|status) (?:is|will be|gets) (?:removed|lost|cancel\w*) (?:if|when)\b|^\W*the damage and star \w+ per target\b/i.test(l)) return; // only says when it ends, or explains the one before
      if (/\bchange\w* (?:the )?field\b/i.test(x[1])) return; // the field itself has its icon in the sentence
      // 'Apply a state that "increases NP Gauge when attacking"': the buff on attack, and what it does
      const inq = /["\u201c]/.test(l[x[0] - 1] || ""), within = (l.slice(0, x[0]).match(/["\u201c\u201d]/g) || []).length % 2,
        q = within ? null : /["\u201c](?=[^"\u201d]*[a-z]{3})/i.exec(x[1]),
        said = q || inq ? l.slice(x[0] + (inq ? 0 : q.index + 1)).split(/["\u201d]/)[0] : "", quote = (l.slice(0, x[0] + (q ? q.index + 1 : 0)).match(/["\u201c\u201d]/g) || []).length;
      let when = fxWhen(x[1], said);
      let k = guessIcon(fxVerb(parts, i) + x[1]);
      // ("attack" in an explanation isn't an attack buff: "Apply NP Change <Changes NP from AOE attack \u2026>")
      if (k === "Powerup" && /[<>]/.test(x[1])) k = guessIcon(fxVerb(parts, i) + x[1].replace(/<[^>]*>?/g, " ").replace(/^[^<>]*>/, " "));
      if (/field$/.test(k)) k = ""; // (in the sentence too)
      // (one for everything between the same quotes)
      // (nor when the line above, "Grants self Buff-On-Attack buff", says it)
      if (FX_TIMED.includes(k) || (n && /^\W*\(/.test(l) && FX_SETS.includes(guessIcon(lines[n - 1]))) || (quote % 2 && quotes.has(quote))) when = "";
      if (when && iconKnown(when)) { out.push([x[0], when]); if (quote % 2) quotes.add(quote); }
      // (0.87.0) "increases Arts, Buster and Quick performance": each card's icon, at its name
      const cards = cardList(x[1]); if (cards) {
        cards.forEach((c) => { const g = guessIcon(fxVerb(parts, i) + x[1].slice(0, cards[0].at) + c.w + x[1].slice(cards.end)); if (g && iconKnown(g) && !inRow(icSame(g), n)) out.push([x[0] + c.at, g]); });
        return;
      }
      if (k && (fixed || when || !inRow(icSame(k), n)) && !out.some((y) => y[1] === k)) out.push([x[0] + (when && q && !inq ? q.index + 1 : 0), k]);
    });
    return out;
  });
}
// a skill's lines as text, with only the icons its table doesn't show. rows: its values' icons (skillRowIcons)
function skillLinesHTML(s, info, rows) {
  const all = effectLines(info && info.effect), names = ownNameIcons(s, all), taken = new Set((rows || []).map((r) => r.line).filter(Boolean));
  // (a status of your own isn't what its name sounds like: [Lethargy] has its picture and not Sleep's)
  const said = all.map((l) => ownNamesAt(l, names)), hide = (l, at) => at.reduce((x, a) => x.slice(0, a[0]) + "_".repeat(a[1]) + x.slice(a[0] + a[1]), l);
  const left = fxNoRow(names.size ? Object.assign({}, info, {effect: all.map((l, i) => hide(l, said[i])).join("\n")}) : info);
  // (0.87.2) as on the wiki, "critical damage of Buster cards" shows the card whatever its value is called; only a value with
  // the card's own effect ("Buster+") says it already. By its name, not your pick: Noyr's "Crit Damage+" has a Buster icon
  const vals = scalesOf(info), at = rowLines(info || {}, all, true), told = (li, c) => vals.some((r, j) => at[j] === li && ICON_LABEL(rowGuess(r.label, info.np) || ((rows || [])[j] || {}).k || "").toLowerCase().startsWith(c));
  return all.map((l, li) => {
    const spots = new Map(), own = lineIcon(s, l); let m;
    if (iconAuto && own.how !== "mine" && own.how !== "none") left[li].forEach((x) => spots.set(x[0], (spots.get(x[0]) || []).concat(x[1])));
    // your pick for a line without a value
    else if (own.how === "mine" && !taken.has(l)) { const b = said[li].find((x) => x[2] === own.k); spots.set(b ? b[0] : fxParts(l)[0][0], [own.k]); }
    const put = (re, icon) => { re.lastIndex = 0; while ((m = re.exec(l))) { const k = icon(m), at = m[1] ? m.index + m[0].length - m[1].length : m.index; if (k) spots.set(at, [k]); } };
    put(FIELD_RE, (x) => (FIELD_IC[x[0].toLowerCase().replace(/^\[|\]$/g, "").replace(/ (?:battle)?field$/, "")] || []).find(iconKnown));
    if (iconAuto) {
      put(CARD_IN_RE, (x) => CARD_IN[x[1].toLowerCase()]);
      // (not next to the same card's own effect: "Increase the effectiveness of Buster cards")
      const has = Array.from(spots.values());
      cardsOf(l).forEach(([i, c]) => { if (!spots.has(i) && !told(li, c) && !has.some((y) => y.some((k) => k.toLowerCase().startsWith(c)))) spots.set(i, [CARD_IN[c]]); });
      offsAt(l).forEach((x) => { if (iconKnown(x[1]) && !(x[2] && Array.from(spots.values()).some((y) => y.includes(x[1])))) spots.set(x[0], [x[1]]); }); put(SAYS_IN_RE, (x) => saysIcon(x[1])); }
    if (iconAuto) put(HAS_IN_RE, (x) => { const k = HAS_IC[x[1].replace("[", "").slice(0, 2).toLowerCase()]; return iconKnown(k) && !Array.from(spots.values()).some((y) => y.includes(k)) ? k : ""; });
    said[li].forEach((x) => spots.set(x[0], [x[2]]));
    let out = "", at = 0;
    Array.from(spots.keys()).sort((x, y) => x - y).forEach((i) => { out += esc(l.slice(at, i)) + spots.get(i).map((k) => icHTML(k, "in-ic")).join(""); at = i; });
    return `<span class="ln">${out}${esc(l.slice(at))}</span>`;
  }).join("");
}
// A Noble Phantasm's table, by the same rules. V: {effect, oc, rows, ocRows}, a row {label, vals, ic?}. Its rows' icons, as
// {r: [], o: []}, and the two texts with the icons no row has.
function npIcons(s, V) {
  const on = V.rows.map((r) => !!(r.label || r.vals.some(Boolean))), all = V.rows.filter((r, i) => on[i]).concat(V.ocRows);
  const scales = all.map((r) => ({label: r.label || "Value", ic: r.ic})), info = (t) => ({effect: t, scales: scales, np: true});
  const ics = skillRowIcons(s, info([V.effect, V.oc].filter(Boolean).join("\n"))), n = all.length - V.ocRows.length; let j = 0;
  return {r: on.map((x) => x ? ics[j++] : {k: "", how: "empty", line: ""}), o: ics.slice(n), text: (t) => t ? skillLinesHTML(s, info(t), ics) : ""};
}
// "Change icons" is open for one part of the page: the skills (sk), the passives (ps) or the Noble Phantasm (np)
const icEdOn = (s, sec) => !!(S.icEd && s && S.icEd.id === s.id && S.icEd.sec === sec && !S.readOnly && !s.asForm && S.servants.some((x) => x.id === s.id));
const icEdBtn = (s, sec) => S.readOnly || s.asForm || !S.servants.some((x) => x.id === s.id) ? "" : `<button type="button" class="btn sm${icEdOn(s, sec) ? " primary" : ""}" data-action="sk-icons" data-sec="${sec}" aria-pressed="${icEdOn(s, sec)}">${icEdOn(s, sec) ? "Done with icons" : "Change icons"}</button>`;
// the icon beside a passive's name: your own for a servant you made, else the game's for that passive, else from what it does
function passiveIcon(s, x) {
  const nr = skNameRank(x.name, x.rank), key = skKey(x.name, x.rank), a = s ? atlasOf(s) : null, own = a && (a.ps || []).find((p) => skKey(p.n, "") === key);
  if (own && iconKnown(own.ic)) return own.ic;
  return psLibIcon({name: nr.name}) || guessIcon(effectLines(x.effect)[0] || "");
}
// a passive as both the servant page and Past Chaldea draw it: its icon on the left, its name on top, what it does below
// (it has no table, so its icons are in the text)
const passiveRowHTML = (o) => `<li class="ps-row${o.cls || ""}"><span class="ps-n">${o.ic || o.i + 1}</span><div class="ps-main"><p class="ps-name">${rankNameHTML(o.nr)}</p>${o.effect ? `<div class="effect">${o.effect}</div>` : ""}</div></li>`;
// the icon beside a skill's name: a servant you made has the Workshop's; one in NA's data has the game's for the version on
// their page; a skill that isn't in there (another set, a name of your own) gets one from what it does
function servantSkillIcon(s, i, info, set) {
  if (s.custom) return customSkillIcon(s, i, info, set);
  if (!info || !(info.name || info.effect || scalesOf(info).length)) return "";
  const a = atlasOf(s);
  if (a) {
    const all = (k) => k ? (k.u || []).concat([k]) : [], vs = all(a.sk[i]), v = versionIdx(vs, info);
    if (v >= 0 && iconKnown(vs[v].ic)) return vs[v].ic;
    for (const k of a.sk) { const q = all(k), j = versionIdx(q, Object.assign({}, info, {upv: null})); if (j >= 0 && iconKnown(q[j].ic)) return q[j].ic; }
    if (!set && vs.length) { const g = vs[guessIdx(vs, info)]; if (g && iconKnown(g.ic)) return g.ic; }
  }
  return customSkillIcon(s, i, info, set);
}

/* ---------- (0.80.0) icons of your own ---------- */
// Your list of them, [{k, n}], newest first: what the picker offers. A servant keeps the picture itself, so taking an icon
// off the list changes no servant. Read afresh each time: a sync or another tab may have changed it.
const MY_IC_KEY = "spirit-origin-list:v1:myicons", MY_IC_ROOM = 250000; // (an entry over 300,000 doesn't sync)
const myIcClean = (list) => {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).filter((x) => x && isMyIcon(x.k) && !seen.has(x.k) && seen.add(x.k)).map((x) => ({k: x.k, n: String(x.n || "").replace(/\s+/g, " ").trim().slice(0, 40) || "My icon"}));
};
function myIcons() { try { return myIcClean(JSON.parse(localStorage.getItem(MY_IC_KEY) || "[]")); } catch (e) { return []; } }
// "" when it's kept, else why not
function myIconsSet(list) {
  const t = JSON.stringify(myIcClean(list));
  if (t.length > MY_IC_ROOM) return "Your icon list is full. Remove some under Edit first; servants keep the icons they have.";
  try { localStorage.setItem(MY_IC_KEY, t); return ""; } catch (e) { return "This browser's storage is full, so the icon couldn't be kept."; }
}
function myIconName(k) { const m = myIcons().find((x) => x.k === k); return m ? m.n : "Custom icon"; }
// a picture as an icon: the whole of it in a square of 80 px (twice the biggest size an icon is shown at)
async function myIconFrom(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const w = img.naturalWidth || 300, h = img.naturalHeight || 300;
    for (const px of [80, 64, 48]) {
      // halved step by step, so a big picture stays crisp in every browser
      let src = img, sw = w, sh = h; const f = px / Math.max(w, h), tw = Math.max(1, Math.round(w * f)), th = Math.max(1, Math.round(h * f));
      const draw = (cw, ch, x, y, dw, dh) => { const c = document.createElement("canvas"); c.width = cw; c.height = ch; const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(src, x, y, dw, dh); return c; };
      if (Math.max(sw, sh) > 2048) { const q = 2048 / Math.max(sw, sh); sw = Math.max(1, Math.round(sw * q)); sh = Math.max(1, Math.round(sh * q)); src = draw(sw, sh, 0, 0, sw, sh); }
      while (sw > tw * 2 && sh > th * 2) { sw = Math.round(sw / 2); sh = Math.round(sh / 2); src = draw(sw, sh, 0, 0, sw, sh); }
      const c = draw(px, px, Math.round((px - tw) / 2), Math.round((px - th) / 2), tw, th);
      // (a browser that can't write WebP gives a PNG, which may need the smaller sizes)
      for (const q of [.92, .75]) { const k = "U:" + c.toDataURL("image/webp", q); if (isMyIcon(k)) return k; }
    }
  } catch (e) { /* not a picture this browser can read */ } finally { URL.revokeObjectURL(url); }
  return "";
}
const myIconTitle = (name) => { const t = String(name || "").replace(/\.[a-z0-9]+$/i, "").replace(/[-_\s]+/g, " ").trim().slice(0, 40); return t ? t.charAt(0).toUpperCase() + t.slice(1) : "My icon"; };
async function myIconsAdd(files) {
  const pics = Array.from(files || []).filter((f) => /^image\//.test(f.type || "") && f.size <= 20e6).slice(0, 30), got = [];
  for (const f of pics) { const k = await myIconFrom(f); if (k) got.push({k: k, n: myIconTitle(f.name)}); }
  if (!got.length) { toast("Couldn't read that as a picture. Use a PNG, WebP, JPG, GIF or SVG up to 20 MB."); return; }
  const have = myIcons(), fresh = got.filter((g) => !have.some((x) => x.k === g.k)), err = fresh.length ? myIconsSet(fresh.concat(have)) : "";
  if (err) { toast(err); return; }
  // one picture was meant for the line or skill the picker is open for; several are for later
  if (got.length === 1 && files.length === 1 && icFor && !icPick.hidden) { setLineIcon(got[0].k); toast("“" + myIconName(got[0].k) + "” is in your icons now, and picked here."); return; }
  icMine(); icFilter(); toast(plural(got.length, "icon") + " added" + (got.length < files.length ? "; the rest couldn't be read." : "."));
}
// those named in the line ("Sunflower Battlefield") are suggested for it first
const myIconsFor = (text) => { const t = " " + String(text || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ") + " "; return myIcons().filter((x) => { const n = x.n.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim(); return n.length > 2 && t.includes(" " + n + " "); }).map((x) => x.k); };

/* ---------- the icon picker ---------- */
const icPick = document.createElement("div");
icPick.id = "ic-pick"; icPick.className = "ic-pick"; icPick.hidden = true;
icPick.setAttribute("role", "dialog"); icPick.setAttribute("aria-label", "Choose an icon for this line");
icPick.innerHTML = `<div class="ic-head"><b>Icon for this line</b><button type="button" class="ic-x" data-ic-close aria-label="Close">×</button></div>
  <p class="ic-line"></p>
  <div class="ic-sugg-wrap"><span class="ic-lbl">Suggested</span><div class="ic-sugg"></div></div>
  <div class="ic-tools"><input type="search" class="ic-q" placeholder="Search, e.g. NP, Buster, heal" aria-label="Search icons" autocomplete="off"><button type="button" class="btn ghost sm" data-ic="auto">Automatic</button><button type="button" class="btn ghost sm" data-ic="none">No icon</button></div>
  <div class="ic-groups" role="listbox" aria-label="All icons"><section class="ic-gr ig-mine"></section><div class="ic-rest"></div></div>
  <input type="file" class="ic-file" accept="image/*" multiple hidden>
  <p class="ic-empty" hidden>No icon matches that.</p>
  <label class="ic-auto"><input type="checkbox" class="ic-auto-in"${iconAuto ? " checked" : ""}> Guess icons for lines I haven't set</label>`;
document.body.appendChild(icPick);
let icFor = null, icBuilt = 0;
const icQ = icPick.querySelector(".ic-q");
// the grid is drawn the first time it opens, so the game's icons (added later on) are in it too
function icBuild() {
  if (icBuilt === 1 + GAME_ICONS.size) return;
  icBuilt = 1 + GAME_ICONS.size;
  const btn = (k, label, q) => `<button type="button" role="option" data-ic="${esc(k)}" title="${esc(label)}" aria-label="${esc(label)}" data-q="${esc((label + " " + q + " " + k).toLowerCase())}">${icHTML(k)}</button>`;
  const game = Array.from(GAME_ICONS.entries()), buff = game.filter((x) => x[0][0] === "B"), skill = game.filter((x) => x[0][0] === "K");
  const group = (cls, title, list) => list.length ? `<section class="ic-gr ${cls}"><p class="ic-gh">${title} <small>${list.length}</small></p><div class="ic-grid ${cls}">${list.join("")}</div></section>` : "";
  icPick.querySelector(".ic-rest").innerHTML = group("ig-set", "Your icon set", ICON_LIST.map((x) => btn(x[0], x[1], "")))
    + group("ig-buff", "Buff icons from the game", buff.map((x) => btn(x[0], x[1][0], x[1][1] || "")))
    + group("ig-skill", "Skill icons from the game", skill.map((x) => btn(x[0], x[1][0], x[1][1] || "")));
}
// your own come first, drawn each time the picker opens; Edit turns them into rows with a name and Remove
let icEdit = false;
function icMine() {
  const list = myIcons(); if (!list.length) icEdit = false;
  icPick.querySelector(".ig-mine").innerHTML = `<p class="ic-gh">Your own icons${list.length ? ` <small>${list.length}</small>` : ""}<span class="ic-ma">${list.length ? `<button type="button" data-ic-edit aria-pressed="${icEdit}">${icEdit ? "Done" : "Edit"}</button>` : ""}<button type="button" data-ic-add>+ Add a picture</button></span></p>`
    + (icEdit ? `<ul class="ic-ml">${list.map((x, i) => `<li>${icHTML(x.k)}<input type="text" maxlength="40" value="${esc(x.n)}" data-ic-name="${i}" aria-label="Name of this icon"><button type="button" class="btn ghost sm" data-ic-del="${i}" aria-label="Remove ${esc(x.n)}">Remove</button></li>`).join("")}</ul><p class="ic-mn">Removing one takes it off this list. Servants that use it keep it.</p>`
      : list.length ? `<div class="ic-grid">${list.map((x) => `<button type="button" role="option" data-ic="${x.k}" title="${esc(x.n)}" aria-label="${esc(x.n)}" data-q="${esc(x.n.toLowerCase())}">${icHTML(x.k)}</button>`).join("")}</div>` : `<p class="ic-mn">Any picture works. A square one with a see-through background looks best.</p>`);
  icSelect();
}
let icSel = "";
const icSelect = () => icPick.querySelectorAll(".ic-grid button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.ic === icSel)));
function icFilter() {
  const q = icQ.value.trim().toLowerCase(); let n = 0;
  icPick.querySelectorAll(".ic-gr").forEach((gr) => {
    let m = 0;
    gr.querySelectorAll("[data-q]").forEach((b) => { const on = !q || q.split(/\s+/).every((w) => b.dataset.q.includes(w)); b.hidden = !on; if (on) m++; });
    gr.hidden = !m && !(gr.classList.contains("ig-mine") && !q); n += m;
  });
  icPick.querySelector(".ic-empty").hidden = n > 0;
}
icQ.addEventListener("input", icFilter);
function placePick(anchor) {
  if (window.matchMedia("(max-width: 640px)").matches) { icPick.classList.add("sheet"); icPick.style.left = icPick.style.top = ""; return; }
  icPick.classList.remove("sheet");
  // under its button, or over it; when it fits neither way, on the side with more room, shortened to fit (0.24.0: it used
  // to be pushed up to the top of the screen, over its own button)
  icPick.style.maxHeight = "";
  const r = anchor.getBoundingClientRect(), pr = icPick.getBoundingClientRect(), w = pr.width, h = pr.height;
  const below = window.innerHeight - r.bottom - 14, above = r.top - 14;
  let x = clamp(r.left - 8, 8, window.innerWidth - w - 8), y;
  if (h <= below) y = r.bottom + 6;
  else if (h <= above) y = r.top - h - 6;
  else if (below >= above) { y = r.bottom + 6; icPick.style.maxHeight = Math.max(160, below) / UI_Z + "px"; }
  else { const hh = Math.max(160, above); y = r.top - hh - 6; icPick.style.maxHeight = hh / UI_Z + "px"; }
  icPick.style.left = x / UI_Z + "px"; icPick.style.top = y / UI_Z + "px";
}
function openPick(btn) {
  const s = S.servants.find((x) => x.id === btn.dataset.sid); if (!s) return;
  const text = btn.dataset.t || "";
  const mine = linePick(s, btn.dataset.k);
  showPick({sid: s.id, k: btn.dataset.k, btn, text}, {title: "Icon for this line", cur: lineIcon(s, text), mine: mine, auto: iconAuto ? guessIcon(text) : "", sug: iconMatches(text), none: true});
}
// a skill's own icon (the Workshop, 45-workshop.js): o = {text, mine, auto, sug, set(choice)}
function openSkillPick(btn, o) {
  showPick({btn, text: o.text, set: o.set}, {title: o.title || "Icon for this skill", cur: {k: o.mine || o.auto, how: o.mine ? "mine" : "auto"}, mine: o.mine, auto: o.auto, sug: o.sug, none: false});
}
function showPick(target, o) {
  icFor = target;
  const btn = target.btn, cur = o.cur, mine = o.mine, sug = Array.from(new Set(myIconsFor(target.text).concat(o.sug))).slice(0, 6);
  icPick.setAttribute("aria-label", o.title.replace("Icon", "Choose an icon")); icPick.querySelector(".ic-head b").textContent = o.title;
  icPick.querySelector(".ic-line").textContent = target.text;
  icPick.querySelector('[data-ic="none"]').hidden = !o.none; icPick.querySelector(".ic-auto").hidden = !o.none;
  icPick.querySelector(".ic-sugg-wrap").hidden = !sug.length;
  icPick.querySelector(".ic-sugg").innerHTML = sug.map((k) => `<button type="button" data-ic="${k}" title="${esc(ICON_LABEL(k))}" aria-pressed="${cur.k === k}">${icHTML(k)}<span>${esc(ICON_LABEL(k))}</span></button>`).join("");
  icBuild(); icEdit = false; icSel = cur.how === "mine" ? cur.k : ""; icMine();
  icPick.querySelector('[data-ic="auto"]').setAttribute("aria-pressed", String(!mine));
  icPick.querySelector('[data-ic="auto"]').textContent = o.auto ? "Automatic: " + skIconLabel(o.auto) : "Automatic";
  icPick.querySelector('[data-ic="none"]').setAttribute("aria-pressed", String(mine === "none"));
  icQ.value = ""; icFilter();
  icPick.hidden = false; placePick(btn);
  const g = icPick.querySelector(".ic-groups"), sel = g.querySelector('[aria-selected="true"]');
  g.scrollTop = sel ? Math.max(0, sel.getBoundingClientRect().top - g.getBoundingClientRect().top + g.scrollTop - 40) : 0;
  btn.setAttribute("aria-expanded", "true");
  (window.matchMedia("(pointer: coarse)").matches ? icPick.querySelector(".ic-x") : icQ).focus({preventScroll: true});
}
function closePick(back) {
  if (icPick.hidden) return;
  icPick.hidden = true;
  const f = icFor; icFor = null;
  if (f && f.btn) { f.btn.removeAttribute("aria-expanded"); if (back && f.btn.isConnected) f.btn.focus({preventScroll: true}); }
}
function refreshLineIcons(s, k) {
  document.querySelectorAll(`.ln-ic[data-sid="${CSS.escape(s.id)}"][data-k="${CSS.escape(k)}"]`).forEach((b) => {
    const ic = lineIcon(s, b.dataset.t || ""), lab = lineIconLab(ic);
    b.className = "ln-ic " + ic.how; b.title = lab; b.setAttribute("aria-label", lab);
    b.innerHTML = ic.k ? icHTML(ic.k) : `<i class="ic-add" aria-hidden="true"></i>`;
  });
}
function setLineIcon(choice) {
  if (!icFor || S.readOnly) return;
  if (icFor.set) { const f = icFor; closePick(true); f.set(choice === "auto" ? "" : choice); return; }
  const s = S.servants.find((x) => x.id === icFor.sid); if (!s) return;
  const map = s.lineIcons && typeof s.lineIcons === "object" ? Object.assign({}, s.lineIcons) : {};
  Object.keys(map).forEach((x) => { if (lnLoose(x) === lnLoose(icFor.k)) delete map[x]; });
  if (choice !== "auto") map[icFor.k] = choice;
  if (Object.keys(map).length) s.lineIcons = map; else delete s.lineIcons;
  scheduleWrite("servants", s);
  const key = icFor.k; refreshLineIcons(s, key);
  closePick(true);
  // (0.85.0) the skill tables show it at its value
  if (S.icEd && S.icEd.id === s.id && shownId() === s.id) { renderDossier(true); const b = document.querySelector(`#dossier .ln-ic[data-k="${CSS.escape(key)}"]`); if (b) b.focus({preventScroll: true}); }
}
icPick.addEventListener("click", (e) => {
  if (e.target.closest("[data-ic-close]")) { closePick(true); return; }
  if (e.target.closest("[data-ic-add]")) { icFile.value = ""; icFile.click(); return; }
  if (e.target.closest("[data-ic-edit]")) { icEdit = !icEdit; icQ.value = ""; icMine(); icFilter(); const f = icPick.querySelector("[data-ic-edit]"); if (f) f.focus({preventScroll: true}); return; }
  const d = e.target.closest("[data-ic-del]");
  if (d) { const list = myIcons(); list.splice(Number(d.dataset.icDel), 1); myIconsSet(list); icMine(); icFilter(); const f = icPick.querySelector("[data-ic-edit], [data-ic-add]"); if (f) f.focus({preventScroll: true}); return; }
  const b = e.target.closest("[data-ic]"); if (b) setLineIcon(b.dataset.ic);
});
const icFile = icPick.querySelector(".ic-file");
icFile.addEventListener("change", () => { if (icFile.files.length) myIconsAdd(icFile.files); });
icPick.addEventListener("change", (e) => {
  if (e.target.dataset.icName == null) return;
  const list = myIcons(), x = list[Number(e.target.dataset.icName)]; if (!x) return;
  x.n = e.target.value; myIconsSet(list); e.target.value = myIconName(x.k);
});
icPick.querySelector(".ic-auto-in").addEventListener("change", (e) => {
  iconAuto = e.target.checked; try { localStorage.setItem(ICAUTO_KEY, iconAuto ? "on" : "off"); } catch (er) {}
  closePick(true); renderDossier(true); if (typeof renderVersus === "function") renderVersus();
  toast(iconAuto ? "Lines you haven't set get a guessed icon." : "Only the icons you picked are shown.");
});
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest('[data-action="ln-icon"]');
  if (b) { e.preventDefault(); e.stopPropagation(); if (icFor && icFor.btn === b && !icPick.hidden) closePick(true); else openPick(b); return; }
  // (a button the picker has just redrawn is no longer in it)
  if (!icPick.hidden && e.target.isConnected && !e.target.closest("#ic-pick") && !(icFor && icFor.set && icFor.btn.contains(e.target))) closePick(false);
}, true);
window.addEventListener("keydown", (e) => {
  if (icPick.hidden) return;
  if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closePick(true); return; }
  if (e.key === "Enter" && e.target === icQ) { e.preventDefault(); const f = icPick.querySelector(".ic-grid button:not([hidden])"); if (f) setLineIcon(f.dataset.ic); }
}, true);
window.addEventListener("resize", () => { if (!icPick.hidden && icFor && icFor.btn.isConnected) placePick(icFor.btn); });
// the picker follows its line while the page scrolls, and steps aside once the line is out of sight
let icScrollRaf = 0;
document.addEventListener("scroll", (e) => {
  if (icPick.hidden || icPick.classList.contains("sheet") || icScrollRaf || (e.target && e.target.closest && e.target.closest("#ic-pick"))) return;
  icScrollRaf = requestAnimationFrame(() => {
    icScrollRaf = 0; if (icPick.hidden || !icFor) return;
    const b = icFor.btn; if (!b.isConnected) { closePick(false); return; }
    const r = b.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) closePick(false); else placePick(b);
  });
}, true);
