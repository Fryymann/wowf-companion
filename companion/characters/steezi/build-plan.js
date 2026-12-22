globalThis.wowCharacterBuildPlan = {
  "title": "Restoration build",
  "playstyle": "Solo to 20 · Bear Form and self-healing",
  "preferences": [
    "For this session, level solo with Bear Form and caster self-heals. Keep the Restoration/Feral route for future healing and duo play.",
    "Gather herbs during questing and save silver for spell training."
  ],
  "talentRoute": "Recommended Restoration/Feral route if your points are free. At 12, take Heart of the Wild 3/5 and finish 5/5 at 14. Take Reflection 3/3 at 15–17 and Natural Shapeshifter 3/3 at 18–20. Switch to Feral for Furor 5/5 at 21–25 and Feral Swiftness 2/2 at 26–27. Return to Restoration for Bloom at 28, Gift of Nature 3/5 at 29–31, and Swiftmend at 32.",
  "rotation": [
    "Keep Mark of the Wild on both of you. When you’re tanking, start in Bear Form and establish threat before Kaleb opens up.",
    "Use Rejuvenation for incoming damage, Healing Touch when you have time to cast, and Regrowth if health is dropping quickly.",
    "Ask Kaleb to Polymorph an extra enemy. Use Bear Form and Growl if you need to pull a mob off him, then shift out once you can safely heal."
  ],
  "trainingNote": "Bear Form, Bash and Healing Touch Rank 3 are already trained. Next train Swipe and Rejuvenation Rank 3 at 16. Teleport: Moonglade is ready for the Cat Form chain after you start it in Darnassus.",
  "milestones": {
    "12": "Regrowth, Revive and Enrage",
    "14": "Healing Touch Rank 3, Bash and the Cure Poison quest",
    "16": "Rejuvenation Rank 3, Swipe and the Aquatic Form quest",
    "18": "Regrowth Rank 2, Faerie Fire and Hibernate",
    "20": "Cat Form class quest"
  },
  "milestoneNote": "Prioritize healing ranks and train Swipe at 16. For dungeon runs, choose your role with the group. Bring a dedicated healer when you tank, or a dedicated tank when you heal.",
  "chase": {
    "Main hand": {
      "id": 2042,
      "name": "Staff of Westfall",
      "source": "The Defias Brotherhood · start the chain at Gryan Stoutmantle at level 14 and finish the Deadmines quest."
    },
    "Chest": {
      "id": 10399,
      "name": "Blackened Defias Armor",
      "source": "Edwin VanCleef · Deadmines · equip at level 17. Leather chest for Bear Form."
    },
    "Relic": {
      "id": 263411,
      "name": "Idol of Shifting Tides",
      "source": "Aquatic Form quest finale · reduces the mana cost of shapeshifting by 40."
    }
  },
  "alternatives": {},
  "craftingGoal": {
    "name": "Minor Mana Potion",
    "recipeId": 2331,
    "bonus": "A small mana refill for longer pulls and early dungeons.",
    "requirements": [
      [
        "Learn the recipe",
        "Alchemy 25 · check Lilyssia Nightbreeze in Stormwind"
      ],
      [
        "1 Mageroyal",
        "Gather at Herbalism 50"
      ],
      [
        "1 Peacebloom",
        "Look in open grassy areas"
      ],
      [
        "1 Empty Vial",
        "Check trade supplies vendors in Goldshire or Stormwind"
      ]
    ],
    "sources": {
      "Trainer": "https://www.wowhead.com/forever/npc=5499/lilyssia-nightbreeze",
      "Recipe": "https://www.wowhead.com/forever/spell=2331/minor-mana-potion"
    }
  },
  "recipeTargets": [
    2331,
    2332
  ],
  "recipes": [
    {
      "id": 7183,
      "name": "Elixir of Minor Defense",
      "skill": 1,
      "yellow": 55,
      "grey": 95,
      "quantity": 1,
      "materials": [
        [
          1,
          "Silverleaf"
        ],
        [
          1,
          "Peacebloom"
        ],
        [
          1,
          "Empty Vial"
        ]
      ],
      "patterns": [],
      "types": [
        "Trainer"
      ],
      "where": [
        "Check an Alchemy trainer, such as Lilyssia Nightbreeze in Stormwind’s Mage Quarter."
      ]
    },
    {
      "id": 2331,
      "name": "Minor Mana Potion",
      "skill": 25,
      "yellow": 65,
      "grey": 105,
      "quantity": 1,
      "materials": [
        [
          1,
          "Mageroyal"
        ],
        [
          1,
          "Peacebloom"
        ],
        [
          1,
          "Empty Vial"
        ]
      ],
      "patterns": [],
      "types": [
        "Trainer"
      ],
      "where": [
        "Check an Alchemy trainer, such as Lilyssia Nightbreeze in Stormwind’s Mage Quarter."
      ]
    },
    {
      "id": 2332,
      "name": "Minor Rejuvenation Potion",
      "skill": 40,
      "yellow": 70,
      "grey": 110,
      "quantity": 1,
      "materials": [
        [
          2,
          "Mageroyal"
        ],
        [
          1,
          "Peacebloom"
        ],
        [
          1,
          "Empty Vial"
        ]
      ],
      "patterns": [],
      "types": [
        "Trainer"
      ],
      "where": [
        "Check an Alchemy trainer, such as Lilyssia Nightbreeze in Stormwind’s Mage Quarter."
      ]
    },
    {
      "id": 2334,
      "name": "Elixir of Minor Fortitude",
      "skill": 50,
      "yellow": 80,
      "grey": 120,
      "quantity": 1,
      "materials": [
        [
          2,
          "Earthroot"
        ],
        [
          1,
          "Peacebloom"
        ],
        [
          1,
          "Empty Vial"
        ]
      ],
      "patterns": [],
      "types": [
        "Trainer"
      ],
      "where": [
        "Check an Alchemy trainer, such as Lilyssia Nightbreeze in Stormwind’s Mage Quarter."
      ]
    },
    {
      "id": 2335,
      "name": "Swiftness Potion",
      "skill": 60,
      "yellow": 90,
      "grey": 130,
      "quantity": 1,
      "materials": [
        [
          1,
          "Swiftthistle"
        ],
        [
          1,
          "Briarthorn"
        ],
        [
          1,
          "Empty Vial"
        ]
      ],
      "patterns": [
        [
          2555,
          "Recipe: Swiftness Potion"
        ]
      ],
      "types": [
        "Drop"
      ],
      "where": [
        "Learn from the recipe scroll when it drops or you find it on the Auction House."
      ]
    }
  ],
  "nextActions": [
    "For Trial of the Sea Lion, collect the pendant halves off Darkshore (48.9, 11.3) and Westfall (17.9, 33.0). Combine them at the Shrine of Remulos. Turn in to Dendrite in Nighthaven, then finish with Mathrengyl in Darnassus.",
    "Finish Red Leather Bandanas (3 left at the last check). Collect them while starting the Pillager and Looter Militia step if those pulls are safe.",
    "Pick up the remaining 4 oats while passing farms for Poor Old Blanchy. Collect the 6 remaining Golem Isosprings only if the Harvest Watchers are on your route.",
    "When you move to Redridge, visit Wiley the Black at the Lakeshire inn. Keep pushing to 20 and unlock Cat Form before meeting Kaleb in Thelsamar."
  ],
  "macros": [
    {
      "name": "Mouseover Rejuvenation",
      "use": "Hover over Kaleb’s party frame to heal him. Falls back to a friendly target or yourself. Swap in Regrowth for a separate quick-heal button.",
      "code": "#showtooltip Rejuvenation\n/cast [@mouseover,help,nodead][help,nodead][@player] Rejuvenation"
    },
    {
      "name": "Leave form and heal",
      "use": "Put this on a bar that stays visible in Bear Form.",
      "code": "#showtooltip Healing Touch\n/cancelform [form]\n/cast [@mouseover,help,nodead][help,nodead][@player] Healing Touch"
    },
    {
      "name": "Mouseover Growl",
      "use": "Put this on the Bear bar. Hover over the mob chasing Kaleb, or use your current hostile target.",
      "code": "#showtooltip Growl\n/cast [@mouseover,harm,nodead][harm,nodead] Growl"
    }
  ],
  "soloGuide": {
    "prep": [
      "Make room for loot, bring water and bandages, and turn on Find Herbs. Gritroot Staff is still equipped. Compare a cheap weapon upgrade before spending on minor armor slots.",
      "Reserve 14s for Swipe at 16 before discounts. If you can afford both spells, set aside another 14s for Rejuvenation Rank 3. Check live prices before buying gear or reagents."
    ],
    "route": [
      {
        "id": "farm-loop",
        "title": "15–16 · Sentinel Hill and the farms",
        "steps": [
          "Talk to Thor for the flight path if it is still locked. At the tower, take your available The People’s Militia step from Gryan and Patrolling Westfall from Captain Danuvin. Pick up Red Leather Bandanas from Scout Galiaan (54, 53).",
          "The Killing Fields, Westfall Stew, and Goretusk Liver Pie are complete. Pass through the farms for oats or harvester parts when the detour is short.",
          "Pick up the remaining oats while doing the farms and turn in Poor Old Blanchy at the Furlbrows’ wagon (60, 19) for an 8-slot bag."
        ],
        "refs": [
          [
            "Westfall quest loops",
            "https://wowforeverinfo.com/guides/westfall-10-20/"
          ],
          [
            "Poor Old Blanchy",
            "https://questing.wiki/wow-forever/quests/151/"
          ]
        ]
      },
      {
        "id": "defias-outdoors",
        "title": "16–18 · Defias and Alba’s investigation",
        "steps": [
          "Train Swipe at 16 and Rejuvenation Rank 3 if you can. Keep Thorns on yourself. Start difficult humanoids on the edge of camps, where a runner is less likely to pull a second pack.",
          "Follow Gryan’s Militia into Pillagers and Looters only while the pulls are comfortable. Line-of-sight caster mobs and use Bash when you have the Rage. Do the later Highwaymen, Pathstalkers and Knuckledusters only if your current step calls for them and the camp is manageable.",
          "Check Alba Fairmoon (52.5, 53) for Testing the Wells and Murloc Gills. Follow the chain through The State of the Mines if the targets are convenient. Moonbrook Espionage goes into the cave approach to Deadmines. Save it if respawns or packed pulls are slowing you down.",
          "Start The Defias Brotherhood from Gryan if it is available. Do the Wiley step when you’re going toward Lakeshire. Save the escort if the area is crowded, and save VanCleef and Alba’s dungeon follow-up for a group."
        ],
        "refs": [
          [
            "Westfall quest database",
            "https://foreverdb.net/quests/westfall"
          ],
          [
            "Moonbrook Espionage",
            "https://questing.wiki/wow-forever/quests/92747/"
          ],
          [
            "Defias chain",
            "https://gamer-guides.com/warcraft-forever/the-defias-brotherhood/"
          ]
        ]
      },
      {
        "id": "redridge",
        "title": "17–20 · Switch to Redridge when pulls slow down",
        "steps": [
          "Once the farm quests are done and the remaining Westfall work is dungeon, elite, or crowded camps, move east. At Three Corners talk to Guard Parker about Encroaching Gnolls, then unlock Ariena’s flight path at Lakeshire.",
          "In Lakeshire, start with Hilary’s Necklace and the outdoor gnoll work. Pick up Selling Fish and The Lost Tools for the lake, and work the accessible shoreline when the murlocs are spaced out. If you have The Defias Brotherhood, speak to Wiley the Black upstairs at the Lakeshire inn.",
          "Train Regrowth Rank 2 at 18 if you want the stronger recovery heal. Use quest turn-ins and single pulls to close the gap. Skip elite wanted quests and dangerous cave pulls during the solo push."
        ],
        "refs": [
          [
            "Redridge leveling guide",
            "https://bindonforever.com/zones/redridge-mountains"
          ],
          [
            "Druid spell levels",
            "https://www.method.gg/wow-forever/all-class-spells/druid"
          ]
        ]
      },
      {
        "id": "cat-form",
        "title": "20 · Unlock Cat Form",
        "steps": [
          "At 20, talk to Mathrengyl Bearwalker upstairs in Darnassus’s Cenarion Enclave (about 35, 8) to start The Great Cat Spirit.",
          "Use Teleport: Moonglade and speak to Dendrite Starblaze upstairs in Nighthaven (56, 31). Follow the Great Cat Spirit’s trial, then return through Dendrite to Mathrengyl in Darnassus for the final turn-in."
        ],
        "refs": [
          [
            "Night Elf Cat Form chain",
            "https://talentsforever.com/quests/great-cat-spirit"
          ],
          [
            "Auberdine and Stormwind travel",
            "https://urgametips.com/wow-forever/darnassus-to-stormwind/"
          ]
        ]
      }
    ],
    "combat": [
      "For normal solo fights, keep Mark of the Wild and Thorns up. Open with Wrath or Moonfire if you have room, shift to Bear, and use Maul on single targets.",
      "For two mobs, root one outdoors before shifting or pull one back around a corner. With Swipe at 16, use it on mobs you intend to fight together. Avoid breaking crowd control with damage.",
      "Heal before the next pull when it’s safe. If you need a mid-fight heal, create space or Bash first, shift out, heal, then decide whether to return to Bear. Use a bandage between fights when safe."
    ],
    "gear": [
      [
        "Main hand",
        "First purchase",
        "Heavy Copper Maul if affordable and you know Two-Handed Maces. It’s 10.8 DPS at level 11. If training plus the maul is too expensive, compare a Sturdy Quarterstaff or other usable staff around 9+ DPS to Gritroot’s 5.4. Group later: Ironforge Greathammer for Bear or Staff of Westfall for both roles.",
        "https://www.foreverwiki.net/w/Heavy_Copper_Maul/"
      ],
      [
        "Chest",
        "Equipped leather",
        "Riverpaw Leather Vest is equipped. Keep it until you find a clear Armor and Stamina upgrade. Group upgrade at 17: Blackened Defias Armor from VanCleef.",
        "https://foreverdb.net/item/10399-blackened-defias-armor"
      ],
      [
        "Legs",
        "Keep",
        "Harvester’s Pants are equipped. They have 61 armor, +2 Agility and +3 Spirit. Look for a clear Stamina or Armor improvement before spending.",
        "https://forever.watefu.com/en/us/item/3578"
      ],
      [
        "Feet",
        "Keep",
        "Fine Leather Boots are equipped. They give 51 armor, +3 Agility and +2 Stamina. Leave this slot alone unless a clear upgrade drops.",
        "https://foreverdb.net/item/2307-fine-leather-boots"
      ],
      [
        "Wrists",
        "Check suffix",
        "Bandit Bracers are equipped. Check the tooltip for the suffix before replacing them; Agility and Stamina are useful for Bear.",
        "https://maxdps.com/forever/gear/leather-bracers"
      ],
      [
        "Hands",
        "Cheap fill",
        "Inscribed Leather Gloves (14) are a good Armor, Agility and Spirit option. Flamefist Grips from Magmatus are a group alternative if you happen to run Hall of Thanes.",
        "https://www.x1x.tw/wow/en/items/?compare=2988"
      ],
      [
        "Waist",
        "Class quest",
        "The Aquatic Form finale gives Aquarius Belt, with 40 armor, +2 Stamina, and +2 Intellect. Compare your current belt’s tooltip before buying one.",
        "https://wow4ever.quest/en/quests/aquatic-form"
      ],
      [
        "Back",
        "Keep or quest",
        "Keep Forest Oracle’s Cloak if it’s still equipped. Compare the Cloak of the People’s Militia reward from Red Leather Bandanas in-game before choosing it.",
        "https://foreverquestlog.com/quests/153/"
      ],
      [
        "Shoulders",
        "Optional at 19",
        "Take a cheap wearable drop if the slot is empty. Reinforced Woolen Shoulders at 19 are a caster swap if priced well. Armor and Stamina matter more here for Bear.",
        "https://kekpedia.com/database/items/4315/"
      ],
      [
        "Head",
        "Defer",
        "Use an eligible drop with Armor or Stamina if you find one. Skip expensive low-level helms and profession detours tonight."
      ],
      [
        "Neck",
        "Defer",
        "Use a quest or drop necklace if available. Ephemeral Choker (+5 Spirit, level 13) is a healing option from Faldrim Anvilmar in Hall of Thanes.",
        "https://talentsforever.com/dungeons/mage"
      ],
      [
        "Ring 1",
        "Defer",
        "Equip any inexpensive or earned ring with Stamina or Agility. Skip rare listings for this push."
      ],
      [
        "Ring 2",
        "Defer",
        "An earned ring with Intellect or Spirit works for caster duty. An empty slot is fine through 20."
      ],
      [
        "Trinket 1",
        "Defer",
        "Use a trinket you already have and can equip. Skip profession or PvP grinds tonight."
      ],
      [
        "Trinket 2",
        "Defer",
        "Leave room for a future quest or drop. Spend upgrade money on the weapon and chest first."
      ],
      [
        "Off-hand",
        "Two-hander setup",
        "Your staff or maul fills both hands. If you later heal with a one-handed mace or dagger, Dwarven Tome is a caster off-hand reward from Important Heirlooms.",
        "https://www.wowhead.com/forever-ptr/guide/hall-of-thanes-dungeon-overview-location-rewards"
      ],
      [
        "Relic",
        "Class quest",
        "Idol of Shifting Tides from the Aquatic Form finale. It reduces the mana cost of shapeshifting by 40.",
        "https://www.foreverwiki.net/w/Idol_of_Shifting_Tides/"
      ],
      [
        "Shirt",
        "Cosmetic",
        "Wear whatever you like."
      ],
      [
        "Tabard",
        "Cosmetic",
        "Wear whatever you like."
      ]
    ],
    "professions": [
      [
        "Herbalism · gather along the quest route",
        "At Herbalism 60/150, gather Mageroyal now and keep picking useful Peacebloom, Silverleaf and Earthroot along the route. Add Briarthorn at 70. Check Swiftthistle and Frilled Lichen prices if you find them.",
        "https://www.wowhead.com/forever/guide/professions/herbalism/overview-leveling"
      ],
      [
        "Alchemy · make what you’ll use",
        "At Alchemy 87/150, check your recipe book for Minor Mana Potion, Minor Rejuvenation Potion and Cerulean Dye. Craft a few mana potions for solo use if learned. Compare dye and ingredient prices before crafting for sale. Save 5 Earthroot if you still want the Cure Poison quest.",
        "https://questing.wiki/wow-forever/professions/alchemy/"
      ],
      [
        "Silver · sell first, craft for margin",
        "Loot humanoids for coin and linen, vendor gray items on turn-ins, and check the realm AH for herbs, wool and spare BoE greens. List a small batch before committing to more. For any craft, compare the expected sale after the AH cut with what you’d get selling the ingredients raw, plus the cost of the vial and any lost deposits. For Cerulean Dye, compare one dye against two Frilled Lichen and an Empty Vial. Treat unsold listings as asking prices.",
        "https://warcraft.wiki.gg/wiki/Cerulean_Dye"
      ],
      [
        "First Aid and Cooking · build sustain",
        "At First Aid 67/150, use spare linen for Heavy Linen Bandages if learned. At Cooking 57/75, cook meat you already have using known recipes and check Journeyman Cooking near the cap. Get healing potions from First Aid recipes, loot, or the AH. Recipe: Westfall Stew is in your possession and takes Cooking 75 to learn. From the last recorded 57, use known recipes that still grant skill with ingredients you already have.",
        "https://www.wow-professions.com/forever/first-aid-leveling-guide"
      ]
    ]
  }
};
