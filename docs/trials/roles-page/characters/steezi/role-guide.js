// What Steezi can do in each role, and why. shared/roles.js draws it. The same shape works for any class.
globalThis.wowRoleGuide = {
  checked: "December 25, 2026",
  title: "Steezi: tank, heal or deal damage",
  intro: "You like the mix, so this keeps all three open. Learn one role at a time, and carry two sets of gear.",
  verdicts: [
    {role: "Healing", say: "Yes, you can heal the Deadmines now.", why: "At 21 you are a little above the usual level for it, and you have every heal for your level. Drink between pulls. This is our estimate, because no guide gives an exact number."},
    {role: "Tanking", say: "You have the tools. It is a routine to learn.", why: "You found that using Maul sparingly builds rage, and that saving Growl works. Next is making the right button easy to hit."},
    {role: "Damage", say: "Ready for quests today.", why: "You have Cat Form, Claw, Rip and Prowl. Shred is missing from your spellbook, so ask your trainer."}
  ],
  advice: "Our suggestion: heal the Deadmines first, because you love it and the loot there helps every role. Practise tanking outdoors with Kaleb before you tank it.",
  how: [
    ["Leather becomes plate in Bear Form", "Bear Form multiplies the armor on your items by about 2.8. That is why leather with high armor matters for tanking, and cloth is bad for it."],
    ["Your weapon still matters in animal forms", "In Forever, Bear and Cat attacks use your weapon’s damage. A better staff or mace helps you hit harder and hold enemies."],
    ["Changing form costs a lot of mana", "Each shift into Bear or Cat costs about half of your base mana. Pick a role for the fight, and shift for emergencies."],
    ["Heals over time work while you do something else", "Put Rejuvenation on before you shift, and it keeps healing while you are a bear."],
    ["Omen of Clarity gives you free spells", "You have it already. When Clearcasting shows, use your most expensive button: Healing Touch as a healer, or Swipe as a bear."]
  ],
  roles: [
    {
      id: "tank", name: "Tank", goal: "Keep every enemy looking at you.",
      steps: [
        ["Before the pull", "Put a skull on the enemy to kill first. With four or more, put a moon on one for Kaleb to Polymorph. Go Bear, then press Enrage for rage to start with."],
        ["Pull", "Use Faerie Fire on the skull. It is free in Bear Form and makes the enemy angry at you. Step back so the group comes to you."],
        ["When they reach you", "Press Demoralizing Roar. It now builds threat on every enemy it hits, and they hit you softer."],
        ["Hold them", "Save up 20 rage, then Swipe. It hits three enemies. While two or more are on you, use Maul only if you have 35 rage or more."],
        ["If one runs to a friend", "Now use Growl, then Faerie Fire on that same enemy. Growl gets its attention, and you still need to hold it."],
        ["If you are in trouble", "Bash the hardest hitter for a short break, and tell your healer. Stay in Bear Form."]
      ],
      costs: [["Faerie Fire", "Free", "The pull, or a loose enemy far away"], ["Demoralizing Roar", "10", "Once, when they all reach you"], ["Maul", "15", "One enemy left, or rage to spare"], ["Swipe", "20", "Two or more enemies"], ["Growl", "Free in Classic", "An enemy is hitting a friend"]],
      extra: [
        ["How tanking works", ["Every enemy keeps a list of who bothers it most, and attacks whoever is on top. This is called threat.", "Damage and healing by your friends move them up that list. Bear Form more than doubles the threat you make.", "So you do not need to hit hardest. You need to hit every enemy early, before your friends do."]],
        ["Where rage comes from", ["You start with none, so press Enrage just before you pull. It gives 10 right away and more over the next 10 seconds.", "You get rage when you hit something and when something hits you. Two or three enemies on you fill it faster than one.", "Maul replaces your next normal hit. You pay 15 rage and miss the rage that hit would have given you. That is how a bear runs dry.", "Leaving Bear Form throws your rage away, and rage drains between fights. Start the next pull soon if your healer has mana."]],
        ["When to use Growl", ["Only when an enemy is hitting someone else. It is wasted on an enemy that already attacks you, so do not open with it.", "Two are loose: Growl the one on your healer. Run to the other and use Demoralizing Roar or Swipe.", "Growl is not ready: use Faerie Fire. It works from a distance, is free, and is ready every 6 seconds.", "The loose enemy is almost dead: let it go, and save Growl."]]
      ],
      partner: "Kaleb should wait until you have used Swipe twice, then attack the skull only. Most tank trouble at this level is damage that starts too early.",
      mistakes: ["Leaving Bear Form to heal while enemies are on you. You lose your armor right when you need it.", "Trying to hold four or more. Swipe only hits three.", "Pressing Maul again and again in a group. Swipe needs that rage."],
      macroNote: "Put Swipe and Maul on the bar as plain spells. Our Bear macros pick between them with Shift, which clashes with your top bars when you use a key.",
      macros: ["druid-enter-bear", "druid-growl", "druid-faerie-fire", "druid-bash", "all-skull", "all-moon"]
    },
    {
      id: "heal", name: "Heal", goal: "Keep the tank up, and still have mana at the end.",
      steps: [
        ["As the pull starts", "Rejuvenation on the tank. It ticks while you watch."],
        ["Steady damage", "Add Regrowth. If all of it is used, it is your best heal for the mana."],
        ["A big hit, or below half health", "Healing Touch. Start early, because it takes about 3 seconds."],
        ["Someone else is hurt", "Rejuvenation is enough for small hits. Regrowth if it is serious."],
        ["Between pulls", "Sit and drink before you are empty. Your mana comes back faster once you have not cast for 5 seconds."],
        ["Tank dies in the fight", "Rebirth brings one player back during combat. Get it from your trainer, and carry a few Maple Seeds."]
      ],
      heals: {
        mana: 1150,
        note: "Base numbers from the Forever spell pages, before gear, talents and critical heals. Regrowth and Rejuvenation only reach the total if nothing else heals that damage first.",
        rows: [
          ["Regrowth, Rank 2", 125, 164, 154, "2 seconds"],
          ["Healing Touch, Rank 4", 190, 362, 0, "3 seconds"],
          ["Healing Touch, Rank 3", 110, 201, 0, "2.5 seconds"],
          ["Rejuvenation, Rank 3", 75, 0, 92, "Instant"]
        ]
      },
      partner: "If an enemy comes to you, stand still near the tank so they can grab it. Running away makes that harder.",
      mistakes: ["Waiting for low health. Your heals over time work best early.", "Refreshing Rejuvenation before it ends. That wastes mana.", "Letting the tank pull while you drink. Say “mana” and make them wait."],
      macros: ["druid-rejuvenation", "druid-heal-not-bear", "druid-leave-form-heal", "druid-cure", "druid-revive"],
      macroNote: "Make one for Regrowth too: copy the Rejuvenation macro and change the spell name in both lines."
    },
    {
      id: "damage", name: "Damage", goal: "Finish quests fast. Fill in when a group is short.",
      steps: [
        ["Start", "Prowl, get behind the enemy, and open with Claw. Use Shred from behind once you have it."],
        ["Tough enemies", "Put Rip on when you have combo points. It keeps hurting them while you use Claw."],
        ["Easy enemies", "Just Claw. They die before Rip pays off."],
        ["It goes wrong", "Go Bear and Bash, then leave form and heal yourself."]
      ],
      partner: "With a tank in the group, wait for a second or two before you attack, then hit the skull.",
      mistakes: ["Standing in front of the enemy when you want to use Shred.", "Shifting back and forth in every fight. It drains the mana you need to heal."],
      macros: ["druid-enter-cat", "all-assist"]
    }
  ],
  bars: {
    title: "Your keys: one button for each job",
    say: "Your thumb fights, and your left hand makes the big decisions. This drawing and the lists under it come from one file, so they always match. It is our suggestion, so move anything that feels wrong.",
    rule: {title: "Each modifier has one meaning", heads: ["Hold", "It means", "Example"],
      rows: [["Nothing", "Do it now", "F: Growl"], ["Shift", "The second version", "7 is Skull, so Shift + 7 is Moon"], ["Ctrl", "Help", "Ctrl + Q: Cure Poison"], ["Alt", "Control the fight", "Alt + Q: Entangling Roots"]]},
    steps: ["Main bar, bottom middle: 7 buttons. This is the thumb row, and the only bar that changes with your form.", "Second bar, right above it: 7 buttons for Q, E, R, F, Z, X and Shift + 7. Moon then sits right above Skull.", "Third bar, to the left: 4 buttons for Ctrl + Q, E, R and F.", "Fourth bar, to the right: 4 buttons for Alt + Q, E, R and F.", "Fifth bar, at the edge of the screen: your click bar. Make it smaller, because you never need it in a fight.", "Hide every other bar. The small bar with your forms can go too, because Z and X do that job."],
    tips: ["Press Escape and look for Edit Mode. It lets you drag bars and choose how many buttons and rows each one has.", "Look for Quick Keybind Mode in the keybinding options. You hover over a button and press the key you want, which is faster than the long list.", "Leave the free spots empty, and show empty buttons if there is a setting for it. If the gaps close up, the shape no longer matches your hand.", "Put Kaleb’s health bar just above the middle block. Your eyes then stay in one place."],
    order: ["Today: F, Z and X.", "When those feel natural: R and E.", "Then Q and 7, and tidy the thumb bar for each form.", "Last: the Ctrl and Alt bars. The click bar can come any time, because it changes no keys."],
    test: "One thing to check: go Bear on a safe spot and press a plain Rejuvenation. If the game drops your form to cast it, tell us, because that is another way to leave Bear Form by mistake."
  },
  watching: {
    title: "Watching everything at once",
    items: ["Look in a loop: Kaleb’s health, then who is being hit, then your rage. A glance at each is enough.", "Move Kaleb’s health bar close to the middle of the screen, if your settings allow it. You then see it without looking away from the fight.", "Rest your mouse on Kaleb’s health bar. The mouseover heals go to them, and your target stays the same.", "Turn on enemy health bars above their heads. A loose enemy is easy to spot when it runs away from you.", "Fight with your back to a wall or a cleared area, so new enemies come from the front."]
  },
  switching: {
    title: "When you and Kaleb get swarmed",
    say: "You worked this out in play on December 25, and you both survive better with it. The tips in it are ours.",
    steps: [
      ["Leave Cat Form early", "Do it when the extra enemies arrive, while you still have health and mana."],
      ["Heal first", "Rejuvenation on whoever is hurt, and on yourself. Add Regrowth if you have two seconds. Both keep healing after you change form."],
      ["Go Bear before your mana runs low", "Bear Form costs mana too. If you heal until you are empty, you cannot change."],
      ["Get them all on you", "Enrage, Demoralizing Roar, then Swipe."],
      ["Save Growl for Kaleb", "Use it on an enemy that is still hitting them. You found this one useful."],
      ["Kaleb takes one out", "Moon on one enemy, and Kaleb Polymorphs it. Swipe breaks Polymorph, so fight a few steps away from the moon."]
    ]
  },
  talents: {
    now: {
      say: "You are already building the mix. There is no need to reset.",
      points: [["Heart of the Wild", "5 of 5", "The best start for playing all three roles: more Intellect and Strength, and more Stamina in Bear Form."], ["Natural Shapeshifter", "2 of 3", "Changing form costs less mana. Good for someone who switches a lot."], ["Ferocity", "2 of 5", "Your bear and cat attacks cost a little less, so the costs above may be lower for you. Your tooltips show the real numbers."], ["Reflection", "1 of 3", "Some mana keeps coming back while you cast."], ["Nature’s Focus", "1 of 5", "Being hit slows your casting a bit less often."], ["A Balance talent", "1 point", "It looks like Improved Wrath. It does little for your three roles, but one point is not worth a reset."]],
      paths: [
        ["Keep the mix", true, "22: Naturalist. 23: Bloom. 24 to 27: Naturalist to 5 of 5. 28: Swiftmend.", "Naturalist adds damage in every form and makes Healing Touch faster. Bloom gives an extra heal when Rejuvenation or Regrowth ends. Swiftmend is an instant heal."],
        ["Fix the rage first", false, "22 to 24: Ferocity to 5 of 5. Then Naturalist at 25, Bloom at 26, and Swiftmend at 31.", "You fixed most of this by using Maul less, so you probably do not need it. It is still a fair choice if longer fights run dry."]
      ]
    },
    note: "If you ever reset, these are the two specialist versions with 12 points. You do not need either one for the Deadmines. Read the tooltips before you spend, because druid talents changed several times this autumn.",
    options: [
      {name: "Lean to tanking", good: "Bear and Cat", points: [["Ferocity", 5, "your bear and cat attacks cost less"], ["Feral Swiftness", 2, "faster in Cat Form, and 2% dodge at all times"], ["Feral Instinct", 3, "Swipe hits harder"], ["Feral Charge", 1, "charge an enemy and stop it casting"], ["Savage Fury", 1, "Claw, Maul and Swipe hit harder"]], next: "Finish Savage Fury at 22. Lacerate, a strong bleed for bears, follows at 25.", cost: "Your heals stay as they are now."},
      {name: "Lean to healing", good: "Healing in groups", points: [["Nature’s Focus", 5, "getting hit slows your casting less often"], ["Naturalist", 5, "faster Healing Touch, and more damage"], ["Reflection", 2, "some mana keeps coming back while you cast"]], next: "Reflection at 22, Bloom at 23, Gift of Nature at 24, Swiftmend at 25.", cost: "Less Stamina in Bear Form than the mix."}
    ],
    after: "At level 40 you can save two talent setups and switch between them. That suits you well."
  },
  gear: {
    intro: "Keep two sets in your bags: one for animal forms and one for healing. Use this to judge anything that drops.",
    look: [
      ["Tank", "High armor on leather, Stamina, Agility", "Weapon damage, Strength", "Cloth, spell power"],
      ["Heal", "Healing, Intellect, Spirit", "Stamina", "Do not worry about armor. Cloth is fine if Kaleb does not need it."],
      ["Damage", "Weapon damage, Agility, Strength", "Stamina", "Intellect and Spirit"]
    ],
    picks: [
      ["Main hand", "main", "All three", "First goal. Your quarterstaff is a level 8 weapon with 8.9 damage per second. This one has about 20."],
      ["Chest", "main", "Tank", "The most Stamina you can get in one piece right now."],
      ["Wrists", "main", "Tank", "A vendor sells it, so you do not need luck."],
      ["Back", "main", "Tank and damage", ""],
      ["Legs", "main", "Tank and heal", "Keep Smith’s Trousers for Cat Form."],
      ["Ring 1", "main", "Tank and heal", "Fills an empty slot."],
      ["Shoulders", "main", "Tank and heal", "Fills an empty slot."],
      ["Ring 2", "main", "Heal", "Fills an empty slot. Kaleb wants it too."],
      ["Chest", "other", "Damage", "It is the other reward for the staff’s quest, so you can only have one. We would take the staff."]
    ],
    empty: "Your empty slots are head, neck, shoulders, two rings and two trinkets. Any green item with Stamina there helps every role, even a cheap one."
  },
  dungeon: {
    name: "The Deadmines",
    facts: "Five players: a tank, a healer and three for damage. Groups usually go at 18 to 20, and the bosses are 19 to 21. A full clear takes about 40 minutes for most groups. You and Kaleb need three more.",
    rules: ["One group at a time. In the goblin foundry the groups stand close together.", "Kill the skull first. Nobody touches the moon until the others are dead. Tell the other three players what your moon means.", "Drink before each boss, and always before the ship."],
    bosses: [
      ["Rhahk’Zor", "Two guards with him. Kill them first.", "Take all three. He stuns you for 3 seconds, so build a lead first.", "Heal right after each stun."],
      ["Sneed’s Shredder, then Sneed", "Clear the goblins nearby first. Sneed jumps out when the machine dies.", "Pick up Sneed at once.", "Save some mana for Sneed."],
      ["Gilnid", "Goblins all around him. Clear them first.", "Molten Metal slows your attacks, so get well ahead early.", "Keep Rejuvenation on the tank."],
      ["Mr. Smite", "Two hidden guards. He stuns everyone for 10 seconds, first at about two thirds health.", "Take both guards as well.", "Fill everyone up before he reaches two thirds health."],
      ["Captain Greenskin", "Brings helpers, and is easy to pull by accident. Kaleb should interrupt the harpoon, if they have Counterspell.", "Turn him away from the group.", "Use Cure Poison on whoever the harpoon hits."],
      ["Edwin VanCleef", "Two guards at the start and two more at half health. Kaleb can Polymorph one.", "Grab the first two guards. Never fight him and Greenskin together.", "The hardest healing is after half health."]
    ],
    note: "Guides disagree on whether Smite or Greenskin comes first. Two more bosses are optional: Miner Johnson, who is rare, and Cookie."
  },
  practice: ["Alone, on one easy enemy: Enrage, then Faerie Fire. Fight without Maul once and with Maul once, and watch how your rage fills.", "In Redridge with Kaleb, pull two. Kaleb waits for two Swipes. Try to finish without needing Growl.", "Then try three. It went well if Growl was ready every time you needed it.", "Swap: Kaleb takes the hits from one enemy, and you keep him up with only Rejuvenation and Regrowth.", "Watch your mana. If it is still above half after a pull, you are ready for more."],
  ask: ["The name of your one Balance talent, and what Ferocity 2 of 5 does to the cost of Swipe and Maul.", "Tooltips for the belt, the relic, the staff, the bracers and the chest.", "Your Health and Armor while in Bear Form.", "How the practice pulls went. Did you still run out of rage?"],
  sources: [
    ["Druid talent and spell changes", "https://talentsforever.com/druid/changes"], ["Druid tank guide", "https://wowforevertierlist.com/classes/druid/tank"], ["Druid in dungeons", "https://wowforevertierlist.com/classes/druid/dungeons"],
    ["Restoration guide, Timesaver", "https://timesaver.gg/guides/wow-forever/druid/restoration"], ["Restoration guide, Classic WoW Forever", "https://classicwowforever.com/class-guides/druid/restoration/"], ["Feral guide, Classic WoW Forever", "https://classicwowforever.com/class-guides/druid/feral/"],
    ["Regrowth spell page", "https://www.wowhead.com/forever/spell=8938"], ["Healing Touch spell page", "https://www.wowhead.com/forever/spell=5188"],
    ["Deadmines, ForeverDB", "https://foreverdb.net/dungeon/36-deadmines"], ["Deadmines, Warcraft Tavern", "https://www.warcrafttavern.com/forever/guides/the-deadmines/"], ["WoW Forever KB items", "https://gblaku.github.io/wow-forever-kb/"]
  ],
  unsure: "None of this is tested in game yet. How you gain and lose rage follows Classic. Boss abilities are partly based on Classic, and the armor figure for Bear Form comes from guides."
};
