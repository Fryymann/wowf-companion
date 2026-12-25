// Draws the shared panels: what's next, gear targets, cooking and macros.
// Data lives in cooking.js, macros.js, gear-records.js and each character's build-plan.js.
globalThis.wowGuide = (() => {
"use strict";
const el = (tag,className,...content) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.append(...content.filter(part => part !== undefined && part !== null && part !== false && part !== ""));
  return element;
};
const link = (label,url) => {
  const a = el("a","",label);
  a.href = url;
  if (/^https?:/.test(url)) { a.target = "_blank"; a.rel = "noopener"; }
  return a;
};
const plain = text => String(text ?? "").replace(/[’‘]/g,"'").trim().toLowerCase();
const statusText = {source:"Confirmed by source",tested:"Tested in game",unverified:"Unverified"};
const tag = (kind,text) => el("span","g-tag " + kind,text);
const records = new Map((globalThis.wowGearRecords ?? []).map(record => [record.id,record]));
const cooking = globalThis.wowCooking;
const macroData = globalThis.wowMacros;
const foods = new Map((cooking?.foods ?? []).map(food => [food.id,food]));

// ---------- Gear ----------
const wearing = (target,equipped) => Boolean(equipped) && plain(equipped).startsWith(plain(target.name));
/** The targets still worth getting for one slot, best first. */
function openTargets(plan,slot,equipped) {
  const all = [plan.chase[slot],plan.alternatives?.[slot]].filter(Boolean);
  return all.some(target => wearing(target,equipped)) ? [] : all;
}
function levelTag(target,level) {
  return target.level && target.level > level ? tag("later","At level " + target.level) : tag("ready","Ready now");
}
function targetNote(target) {
  return [target.why,target.source,target.stopgap && "Until then: " + target.stopgap].filter(Boolean).join(" ");
}
function targetBody(target) {
  const parts = [el("p","",target.why),el("p","g-meta","Where: " + target.source)];
  if (target.stopgap) parts.push(el("p","g-meta","Until then: " + target.stopgap));
  const foot = el("p","g-meta",link("Item page","https://www.wowhead.com/forever/item=" + target.id));
  if (records.get(target.id)?.estimated) foot.append(tag("classic","Classic stats, check the tooltip"));
  if (!records.has(target.id)) foot.append(tag("unverified","Not in the item database we checked"));
  parts.push(foot);
  return parts;
}
function nextGear(plan,level,gearFor) {
  const open = plan.gearOrder.map(slot => ({slot,target:openTargets(plan,slot,gearFor(slot))[0]})).filter(row => row.target);
  const ready = row => !(row.target.level > level);
  return [...open.filter(ready),...open.filter(row => !ready(row))];
}
function gearCard({slot,target},level) {
  return el("li","",el("span","g-meta",slot + " · "),el("span","g-name",target.name),levelTag(target,level),
    el("p","",target.why),el("p","g-meta","Where: " + target.source),
    target.stopgap && el("p","g-meta","Until then: " + target.stopgap));
}

// ---------- Cooking ----------
const names = ids => ids.map(id => foods.get(id)?.name).filter(Boolean);
const either = list => list.length < 2 ? list.join("") : list.slice(0,-1).join(", ") + " or " + list.at(-1);
/** One plain sentence for a Cooking skill. skill is [rank, cap], or undefined when it is not recorded. */
function cookStep(skill) {
  if (!skill) return "Your Cooking skill is not recorded. If you have not learned it, any Cooking trainer teaches it. Then cook the meat you loot.";
  const [rank,cap] = skill;
  if (rank >= 50 && cap <= 75) return "Learn Journeyman Cooking from any trainer. You are at " + rank + " of " + cap + " and it unlocks at 50.";
  if (rank >= 125 && cap <= 150) return "Buy the Expert Cookbook from Shandrina at Mystral Lake in Ashenvale. You need it to pass 150.";
  const stage = cooking.ladder.find(step => rank >= step.from && rank < step.to);
  if (!stage) return "You are past this guide. Cook Mithril Head Trout to 225.";
  const usable = ids => ids.filter(id => foods.get(id).skill <= rank);
  const meat = names(usable(stage.meat)), fish = names(usable(stage.fish));
  const cook = [either(meat),fish.length ? "the fish " + either(fish) : ""].filter(Boolean).join(", or ");
  return "At " + rank + ", cook " + cook + " until " + stage.to + ".";
}
function foodLine(id) {
  const food = foods.get(id);
  return food.name + " · " + (food.buff ? "+" + food.buff.replace(/^\+/,"") : "no buff") + " · Cooking " + food.skill;
}

// ---------- Copy ----------
async function copyExact(text,button) {
  const label = button.dataset.label ??= button.textContent;
  let ok = true;
  try { await navigator.clipboard.writeText(text); }
  catch {
    const box = el("textarea");
    box.value = text;
    box.style.cssText = "position:fixed;opacity:0";
    document.body.append(box);
    box.select();
    ok = document.execCommand("copy");
    box.remove();
    button.focus();
  }
  button.textContent = ok ? "Copied" : "Select the text and copy it";
  setTimeout(() => { button.textContent = label; },1800);
}

// ---------- Macros ----------
function macroCard(macro) {
  const button = el("button","g-btn","Copy macro");
  button.type = "button";
  button.setAttribute("aria-label","Copy " + macro.name + " macro");
  button.addEventListener("click",() => copyExact(macro.code,button));
  const code = el("code","",macro.code);
  const card = el("section","g-item g-macro",
    el("h3","",macro.name,tag(macro.status,statusText[macro.status])),
    el("p","g-meta",(macro.level > 1 ? "Level " + macro.level : "Any level") + " · " + macro.code.length + " of 255 characters"),
    el("p","",macro.what),el("p","",macro.how),el("pre","",code),button);
  const from = el("p","g-src","Source: ");
  macro.sources.forEach((key,index) => from.append(index ? ", " : "",link(...macroData.sources[key])));
  card.append(from);
  card.dataset.macro = macro.id;
  return card;
}

// ---------- Panels on a character page ----------
/** get() returns the live values: {level, gear(slot), cooking: [rank,cap] | undefined}. */
function mount({profile,plan,get}) {
  const next = document.getElementById("next-steps");
  const targets = document.getElementById("gear-targets");
  const macros = document.getElementById("class-macros");
  const draw = () => {
    const {level,gear,cooking:skill} = get();
    if (next) {
      const rows = nextGear(plan,level,gear).slice(0,3);
      const recorded = profile.skills.Cooking;
      // The personal steps were written for the recorded skill, so hide them once the player has moved on.
      const current = JSON.stringify(skill) === JSON.stringify(recorded);
      const steps = current ? plan.cooking.next : [cookStep(skill)];
      const gearSide = el("div","",el("h3","","Gear to get"),rows.length
        ? el("ol","g-list",...rows.map(row => gearCard(row,level)))
        : el("p","","You have every target on this list. Ask for a new one."));
      const cookSide = el("div","",el("h3","","What to cook"),el("ol","g-steps",...steps.map(text => el("li","",text))));
      const goodFood = plan.cooking.foods.map(foodLine);
      cookSide.append(el("h3","","Food worth keeping"),el("ul","g-steps",...goodFood.map(text => el("li","",text))));
      cookSide.children[2].style.marginTop = "14px";
      next.className = "g-panel g-next";
      next.replaceChildren(el("h2","","What’s next for " + profile.name.split(" ")[0]),el("div","g-cols",gearSide,cookSide),
        el("div","g-links",plan.rolePage && link("Tank, heal or damage: how to play each",plan.rolePage),link("Full cooking guide","cooking.html?who=" + profile.id),link("Macro reference","macros.html?class=" + plan.macroClass)));
    }
    if (targets) {
      const rows = plan.gearOrder.map(slot => {
        const equipped = gear(slot);
        const open = openTargets(plan,slot,equipped);
        const summary = el("summary","",el("strong","",slot)," · ");
        const box = el("details","",summary);
        if (!open.length) { summary.append(equipped + " ",tag("ready","Got it")); return box; }
        summary.append(open[0].name + " ",levelTag(open[0],level));
        box.append(...targetBody(open[0]));
        if (open[1]) box.append(el("p","",el("span","g-name","Or " + open[1].name),levelTag(open[1],level)),...targetBody(open[1]));
        return box;
      });
      const notes = [...Object.entries(plan.gearKeep ?? {}).map(([slot,text]) => slot + ": " + text),...plan.gearNotes];
      targets.className = "g-panel g-gear";
      targets.replaceChildren(el("ul","g-notes",...notes.map(text => el("li","",text))),...rows,
        el("p","g-src","Stats and sources checked on December 24 against ",link("WoW Forever KB","https://gblaku.github.io/wow-forever-kb/"),". Its boss drops are based on Classic, so a drop can differ in Forever."));
    }
  };
  draw();
  if (macros) {
    macros.className = "g-panel";
    macros.replaceChildren(...macroData.macros.filter(macro => macro.class === plan.macroClass).map(macroCard));
  }
  return {draw};
}
return {el,link,tag,plain,statusText,records,foods,cooking,macroData,macroCard,copyExact,cookStep,foodLine,nextGear,openTargets,targetNote,mount};
})();
