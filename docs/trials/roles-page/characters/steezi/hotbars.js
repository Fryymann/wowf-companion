// Steezi's suggested hotbars: the one place that says what goes on which key, and when to use it.
// Each slot points to {macro: id} in shared/macros.js or {skill: name} in profile.js. Never copy macro text here.
// "form" is only for the bar that changes with your form. Leave it out when the slot is the same in every form.
globalThis.wowHotbars = {
  character: "steezi", checked: "2026-12-25", status: "suggested",
  forms: ["Bear", "Cat", "No form"],
  bars: [
    {id: "ctrl", name: "Ctrl: help", place: "left", hold: "Ctrl", keys: ["Q", "E", "R", "F"]},
    {id: "hand", name: "Left hand: never changes", place: "middle top", keys: ["Q", "E", "R", "F", "Z", "X", "Shift + 7"]},
    {id: "thumb", name: "Thumb: changes with your form", place: "middle bottom", changes: true, keys: ["1", "2", "3", "4", "5", "6", "7"]},
    {id: "alt", name: "Alt: control", place: "right", hold: "Alt", keys: ["Q", "E", "R", "F"]},
    {id: "click", name: "Click bar: no keys", place: "edge", keys: ["Focus", "Buffs", "Travel", "Food", "Campfire", "Crafts", "Marks"]}
  ],
  choose: [
    ["Plain skill", "It hits the enemy you are already fighting, like Swipe or Claw. A macro would add nothing."],
    ["Macro", "It has to reach someone else, change your form, or do two jobs. Healing Kaleb without losing your target is the best example."],
    ["Never both", "If the macro is on your bar, take the plain skill off. Two buttons for one job is how you end up pressing the wrong one."]
  ],
  jobs: ["Change form", "Tank", "Heal", "Damage", "Help a friend", "Control an enemy", "Outside fights"],
  slots: [
    {bar: "hand", key: "Z", macro: "druid-enter-bear", short: "Go Bear", job: "Change form", when: "Enemies are on you or Kaleb, and heals are already ticking.", why: "The plain skill drops you out of Bear on a second press."},
    {bar: "hand", key: "X", macro: "druid-enter-cat", short: "Go Cat", job: "Change form", when: "The fight is under control and you want damage.", why: "The plain skill drops you out of Cat on a second press."},

    {bar: "thumb", key: "1", form: "Bear", skill: "Swipe", short: "Swipe", job: "Tank", when: "Two or more enemies are on you."},
    {bar: "thumb", key: "2", form: "Bear", skill: "Maul", short: "Maul", job: "Tank", when: "One enemy is left, or you have rage to spare."},
    {bar: "thumb", key: "3", form: "Bear", skill: "Demoralizing Roar", short: "Demo Roar", job: "Tank", when: "Enemies have just gathered on you. Once per group is enough."},
    {bar: "thumb", key: "4", form: "Bear", skill: "Enrage", short: "Enrage", job: "Tank", when: "The fight is starting and you have no rage."},
    {bar: "hand", key: "F", macro: "druid-growl", short: "Growl", job: "Tank", when: "An enemy is hitting someone else. Point at it and press.", why: "The plain skill makes you change target first."},
    {bar: "hand", key: "R", macro: "druid-faerie-fire", short: "Faerie Fire", job: "Tank", when: "You are pulling, or Growl is not ready.", why: "The plain skill only reaches your target. This one reaches the enemy under your mouse."},
    {bar: "hand", key: "Q", macro: "druid-bash", short: "Bash", job: "Tank", when: "You need an enemy to stop for a moment. Outside Bear, the first press takes you to Bear and the second one stuns.", why: "The plain skill does nothing outside Bear Form."},

    {bar: "thumb", key: "1", form: "No form", macro: "druid-rejuvenation", short: "Rejuv", job: "Heal", when: "Someone is taking steady damage, or you are about to go Bear.", why: "The plain skill heals your target. This one heals whoever your mouse is on."},
    {bar: "thumb", key: "2", form: "No form", macro: "druid-regrowth", short: "Regrowth", job: "Heal", when: "Someone needs health soon and will keep getting hit.", why: "Same reason as Rejuvenation."},
    {bar: "thumb", key: "3", form: "No form", macro: "druid-healing-touch", short: "Healing Touch", job: "Heal", when: "Someone is low and you have time for a slow cast.", why: "Same reason as Rejuvenation."},
    {bar: "hand", key: "E", macro: "druid-heal-not-bear", short: "Leave Cat, heal", job: "Heal", when: "You are in Cat Form and someone needs a heal.", why: "Does nothing in Bear, so a slip while tanking is harmless."},
    {bar: "ctrl", key: "E", macro: "druid-leave-form-heal", short: "Leave form, heal", job: "Heal", when: "You are in Bear and have decided to stop tanking and heal.", why: "The same heal as E, but it also leaves Bear. Two fingers, so it is always on purpose."},

    {bar: "thumb", key: "1", form: "Cat", skill: "Claw", short: "Claw", job: "Damage", when: "Your main attack."},
    {bar: "thumb", key: "2", form: "Cat", skill: "Rip", short: "Rip", job: "Damage", when: "You have combo points and the enemy will live a while."},
    {bar: "thumb", key: "3", form: "Cat", skill: "Shred", short: "Shred", job: "Damage", when: "You are behind the enemy."},
    {bar: "thumb", key: "4", form: "Cat", skill: "Prowl", short: "Prowl", job: "Damage", when: "Before a fight, to sneak up."},
    {bar: "thumb", key: "4", form: "No form", skill: "Moonfire", short: "Moonfire", job: "Damage", when: "You want to hit something at once from range."},
    {bar: "thumb", key: "6", form: "No form", skill: "Wrath", short: "Wrath", job: "Damage", when: "Nobody needs healing and you have mana to spare."},
    {bar: "alt", key: "F", macro: "all-assist", short: "Assist focus", job: "Damage", when: "You want to attack what your focus attacks. Set Kaleb as your focus first.", why: "There is no plain skill for this."},

    {bar: "ctrl", key: "Q", macro: "druid-cure", short: "Cure Poison", job: "Help a friend", when: "Someone is poisoned.", why: "The plain skill cures your target. This one cures whoever your mouse is on."},
    {bar: "ctrl", key: "R", macro: "druid-revive", short: "Rebirth or Revive", job: "Help a friend", when: "Someone is dead.", why: "Picks Rebirth in a fight and Revive after it, so you need one button for two skills."},
    {bar: "ctrl", key: "F", macro: "all-potion", short: "Healing potion", job: "Help a friend", when: "You are the one in trouble.", why: "Uses the best healing potion in your bags."},

    {bar: "thumb", key: "7", macro: "all-skull", short: "Skull", job: "Control an enemy", when: "Before a pull, on the enemy to kill first.", why: "Marks the enemy under your mouse in one press."},
    {bar: "hand", key: "Shift + 7", macro: "all-moon", short: "Moon", job: "Control an enemy", when: "Before a pull, on the enemy Kaleb will Polymorph.", why: "Marks the enemy under your mouse in one press."},
    {bar: "alt", key: "Q", macro: "druid-roots", short: "Roots", job: "Control an enemy", when: "Outdoors, an extra enemy should stay where it is.", why: "The plain skill makes you change target first."},
    {bar: "alt", key: "R", skill: "Hibernate", short: "Hibernate", job: "Control an enemy", when: "The extra enemy is a beast."},
    {bar: "thumb", key: "5", form: "No form", skill: "Nature’s Grasp", short: "Nature’s Grasp", job: "Control an enemy", when: "Something is hitting you and you want to get away."},

    {bar: "click", key: "Focus", macro: "all-focus", short: "Set focus", job: "Outside fights", when: "At the start of play. Target Kaleb, or the tank in a dungeon, and click. Shift and click clears it.", why: "Click this one. It does nothing while Ctrl or Alt is held."},
    {bar: "click", key: "Buffs", macro: "druid-buffs", short: "Mark / Thorns", job: "Outside fights", when: "Your buffs are running out. Shift and click for Thorns.", why: "One button for two skills."},
    {bar: "click", key: "Travel", macro: "druid-travel", short: "Hearth / Moonglade", job: "Outside fights", when: "You want to go home. Shift and click for Moonglade.", why: "One button for two jobs."},
    {bar: "click", key: "Food", macro: "all-eat-drink", short: "Eat / drink", job: "Outside fights", when: "Between fights. Shift and click to drink.", why: "One button for two jobs."},
    {bar: "click", key: "Campfire", macro: "all-campfire", short: "Campfire / sit", job: "Outside fights", when: "You are resting or cooking. Shift and click to sit.", why: "One button for two jobs."},
    {bar: "click", key: "Crafts", macro: "all-cook-bandage", short: "Cook / First Aid", job: "Outside fights", when: "You want to craft. Shift and click for First Aid.", why: "One button for two skills."},
    {bar: "click", key: "Marks", macro: "all-marks-click", short: "Skull / Moon", job: "Outside fights", when: "You would rather click a mark. Shift and click for Moon.", why: "A spare for 7 and Shift + 7. Leave it off if you use the keys."}
  ],
  reserved: [["Shift + Z", "Sheathe your weapon"], ["Shift + X", "Sit"], ["Alt + Z", "Normally hides all your bars and windows. If it happens, press it again."]],
  notUsed: [
    ["druid-bear", "Z, Swipe and Maul do this without Shift."],
    ["druid-bear-group", "Z, Swipe and Maul do this without Shift."],
    ["druid-cat-prowl", "X and then Prowl on thumb 4 do this."],
    ["druid-cat-attack", "Claw and Shred have their own thumb buttons."],
    ["druid-feral-charge", "You do not have this skill in your last screenshots."],
    ["druid-break-roots", "Useful later, once changing form costs you less mana."],
    ["all-pull", "For dungeons. Add it to the click bar when you lead one."],
    ["all-trinkets", "You have no trinkets yet."],
    ["all-fishing", "Add it to the click bar when you fish."]
  ]
};
