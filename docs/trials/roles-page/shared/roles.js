// Draws a roles page from a character's role-guide.js and build-plan.js. Nothing here is specific to one class.
"use strict";
{
const {el,link,tag,macroData,macroCard} = wowGuide;
const guide = wowRoleGuide, plan = wowCharacterBuildPlan;
const byId = id => document.getElementById(id);
const list = (items,ordered) => el(ordered ? "ol" : "ul","g-steps",...items.map(text => el("li","",text)));
const table = (heads,rows) => el("div","g-scroll",el("table","",
  el("thead","",el("tr","",...heads.map(text => { const th = el("th","",text); th.scope = "col"; return th; }))),
  el("tbody","",...rows.map(cells => el("tr","",...cells.map((text,index) => { const cell = el(index ? "td" : "th","",String(text)); if (!index) cell.scope = "row"; return cell; }))))));
const section = (id,title,...body) => { const part = el("section","",el("h2","",title),...body); part.id = id; return part; };

document.title = guide.title;
byId("title").textContent = guide.title;
byId("intro").textContent = guide.intro;
byId("verdicts").append(...guide.verdicts.map(v => el("section","g-item",el("h3","",v.role),el("p","g-name",v.say),el("p","",v.why))));
byId("advice").textContent = guide.advice;

const heals = data => [el("h3","","How far your mana goes"),
  table(["Heal","Mana","Heals right away","Heals over time","Cast","From full mana"],data.rows.map(([name,mana,now,later,cast]) => {
    const casts = Math.floor(data.mana / mana);
    return [name,mana,now || "–",later || "–",cast,casts + " casts, about " + (casts * (now + later)).toLocaleString("en-US")];
  })),el("p","g-meta",data.note)];
const role = r => section(r.id,r.name,el("p","g-name",r.goal),
  el("ol","g-list",...r.steps.map(([when,what],index) => el("li","",el("span","g-name",(index + 1) + ". " + when),el("p","",what)))),
  ...(r.heals ? heals(r.heals) : []),
  ...(r.costs ? [el("h3","","What to spend rage on"),table(["Button","Rage","Use it for"],r.costs)] : []),
  ...(r.extra ?? []).flatMap(([title,items]) => [el("h3","",title),list(items)]),
  el("h3","","For your group"),el("p","",r.partner),
  el("h3","","Common mistakes"),list(r.mistakes),
  el("h3","","Macros for this role"),r.macroNote && el("p","",r.macroNote),
  ...r.macros.map(id => macroCard(macroData.macros.find(macro => macro.id === id))));

const hotbars = globalThis.wowHotbars;
const find = id => macroData.macros.find(macro => macro.id === id);
/** What a slot points to. A skill that is not in the spellbook, or a macro that is gone, is reported and never hidden. */
function resolve(slot) {
  if (slot.macro) { const macro = find(slot.macro); return {kind:"Macro",name:macro ? macro.name : slot.macro,problem:macro ? "" : "Not in the library"}; }
  const ranks = Object.assign({},...Object.values(globalThis.wowCharacterProfile?.spellbook ?? {}));
  return {kind:"Skill",name:slot.skill,rank:ranks[slot.skill],problem:slot.skill in ranks ? "" : "Not learned yet"};
}
const press = slot => { const bar = hotbars.bars.find(item => item.id === slot.bar); return bar.id === "click" ? "Click: " + slot.key : (bar.hold ? bar.hold + " + " : "") + slot.key + (slot.form ? " (" + slot.form + ")" : ""); };
/** A drawing of the action bars. The bar that changes shows one form at a time. */
function screen() {
  const row = (bar,form) => el("div","g-bar " + bar.id,el("p","g-meta",bar.name),el("div","g-slots",...bar.keys.map(key => {
    const slot = hotbars.slots.find(item => item.bar === bar.id && item.key === key && (!item.form || item.form === form));
    return el("div",slot ? "g-slot" : "g-slot empty",el("kbd","",key),el("span","",slot ? slot.short : "Free"),slot && resolve(slot).problem && el("em","",resolve(slot).problem));
  })));
  const at = id => hotbars.bars.find(bar => bar.id === id), forms = hotbars.forms ?? [], thumb = el("div"), tabs = el("div","g-row");
  tabs.setAttribute("role","group");
  tabs.setAttribute("aria-label","Show the thumb row for");
  const show = form => {
    thumb.replaceChildren(row(at("thumb"),form));
    [...tabs.children].forEach(button => button.setAttribute("aria-pressed",String(button.textContent === form)));
  };
  tabs.append(...forms.map(name => { const button = el("button","g-btn",name); button.type = "button"; button.addEventListener("click",() => show(name)); return button; }));
  show(forms[0]);
  return [forms.length && tabs,el("div","g-scroll",el("div","g-screen",row(at("ctrl")),el("div","",row(at("hand")),thumb,row(at("click"))),row(at("alt"))))];
}
const jobs = () => hotbars.jobs.flatMap(job => [el("h3","",job),table(["Press","Button","Use it when","Why this version"],hotbars.slots.filter(slot => slot.job === job).map(slot => {
  const found = resolve(slot);
  return [press(slot),found.name + (found.rank ? " (" + found.rank + ")" : "") + (found.problem ? " – " + found.problem : ""),slot.when,slot.macro ? "Macro. " + slot.why : "Plain skill."];
}))]);
function macroList(title,ids) { const box = el("details","",el("summary","",title),...ids.map(id => macroCard(find(id)))); return box; }
const talents = guide.talents, gear = guide.gear, dungeon = guide.dungeon;
byId("body").append(...[
  section("how","How your class fits together",el("div","g-grid",...guide.how.map(([title,text]) => el("section","g-item",el("h3","",title),el("p","",text))))),
  ...guide.roles.map(role),
  guide.bars && hotbars && section("bars",guide.bars.title,el("p","",guide.bars.say),...screen(),
    el("h3","","Plain skill or macro?"),table(["Use","When"],hotbars.choose),
    el("h3","",guide.bars.rule.title),table(guide.bars.rule.heads,guide.bars.rule.rows),
    el("h2","","Which button, and when"),...jobs(),
    macroList("Show the text of every macro on these bars",[...new Set(hotbars.slots.map(slot => slot.macro).filter(Boolean))]),
    el("h3","","Leave these off your bars"),table(["Macro","Why"],hotbars.notUsed.map(([id,why]) => [find(id).name,why])),
    el("h3","","Keys to leave alone"),table(["Key","What it does"],hotbars.reserved),
    el("h3","","Build it in this order"),list(guide.bars.steps,true),el("h3","","Making it easier"),list(guide.bars.tips),
    el("h3","","Change a few keys at a time"),list(guide.bars.order,true),el("p","",guide.bars.test)),
  guide.watching && section("watching",guide.watching.title,list(guide.watching.items)),
  guide.switching && section("switching",guide.switching.title,el("p","",guide.switching.say),
    el("ol","g-list",...guide.switching.steps.map(([when,what],index) => el("li","",el("span","g-name",(index + 1) + ". " + when),el("p","",what))))),
  section("talents","Talents",
    ...(talents.now ? [el("p","g-name",talents.now.say),table(["Talent","You have","What it does for you"],talents.now.points),
      el("h3","","Your next points"),el("div","g-grid",...talents.now.paths.map(([name,suggested,order,why]) => el("section","g-item",el("h3","",name,suggested && tag("ready","Our suggestion")),el("p","g-name",order),el("p","",why)))),
      el("h3","","If you ever reset")] : []),el("p","",talents.note),el("div","g-grid",...talents.options.map(option => {
    const total = option.points.reduce((sum,[,points]) => sum + points,0);
    return el("section","g-item",el("h3","",option.name,option.suggested && tag("ready","Our suggestion")),el("p","g-meta",option.good + " · " + total + " points"),
      list(option.points.map(([name,points,why]) => name + " " + points + ": " + why + ".")),el("p","","Next: " + option.next),el("p","g-meta","What you give up: " + option.cost));
  })),el("p","",talents.after)),
  section("gear","Gear for each role",el("p","",gear.intro),table(["Role","Look for first","Also good","Skip"],gear.look),el("p","",gear.empty),
    el("h3","","Worth hunting"),el("ul","g-list",...gear.picks.map(([slot,which,fits,note]) => {
      const item = (which === "main" ? plan.chase : plan.alternatives)[slot];
      return el("li","",el("span","g-meta",slot + " · "),el("span","g-name",item.name),tag("ready",fits),el("p","",item.why),note && el("p","",note),
        el("p","g-meta","Where: " + item.source + " ",link("Item page","https://www.wowhead.com/forever/item=" + item.id)));
    }))),
  section("dungeon","Your first dungeon: " + dungeon.name,el("p","",dungeon.facts),list(dungeon.rules),
    table(["Boss","What happens","If you tank","If you heal"],dungeon.bosses),el("p","g-meta",dungeon.note)),
  section("practice","Practise first",list(guide.practice,true)),
  section("ask","What would make this better",el("p","","Send these in chat when you can:"),list(guide.ask))].filter(Boolean));
byId("sources").append(guide.unsure + " Checked on " + guide.checked + ". Sources: ",...guide.sources.flatMap(([name,url],index) => [index ? ", " : "",link(name,url)]),".");
}
