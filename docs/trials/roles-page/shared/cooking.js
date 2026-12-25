// Cooking guide shared by every character page. Skill numbers and buffs come from the sources listed inside.
globalThis.wowCooking = {
 "checked": "2026-12-24",
 "sources": {
  "kb": [
   "WoW Forever KB, build 1.60.1.71619",
   "https://gblaku.github.io/wow-forever-kb/"
  ],
  "recipes": [
   "Recipe export, build 1.60.1.71346",
   "https://github.com/ExcEssIv3/profit#recipe-data"
  ],
  "route": [
   "Cooking 1–300",
   "https://www.wow-professions.com/forever/cooking-leveling-guide"
  ],
  "method": [
   "Method’s Cooking guide",
   "https://www.method.gg/wow-forever/wow-forever-cooking-profession-leveling-guide-items-and-trainers"
  ]
 },
 "ranks": [
  {
   "name": "Apprentice",
   "cap": 75,
   "need": "Any Cooking trainer. Every character can learn it, because Cooking does not use a profession slot.",
   "status": "source"
  },
  {
   "name": "Journeyman",
   "cap": 150,
   "need": "Cooking 50, from the same trainers. One guide also asks for level 10, which all of you will meet.",
   "status": "source"
  },
  {
   "name": "Expert",
   "cap": 225,
   "need": "Cooking 125. Buy the Expert Cookbook from Shandrina at Mystral Lake in Ashenvale. One guide also asks for level 20.",
   "status": "source"
  },
  {
   "name": "Artisan",
   "cap": 300,
   "need": "Cooking 225 and level 35, through a quest.",
   "status": "source"
  }
 ],
 "ladder": [
  {
   "from": 0,
   "to": 50,
   "meat": [
    2679,
    2681,
    6888
   ],
   "fish": [
    6290,
    787
   ],
   "tip": "Cook whatever meat you loot. About 55 fish does the same job if you would rather buy a stack."
  },
  {
   "from": 50,
   "to": 75,
   "meat": [
    2684,
    724
   ],
   "fish": [
    4592,
    5095
   ],
   "tip": "Learn Journeyman Cooking first, or you will stop at 75."
  },
  {
   "from": 75,
   "to": 100,
   "meat": [
    2683,
    2687
   ],
   "fish": [
    4592,
    5095
   ],
   "tip": "Dry Pork Ribs start at 80 and come from boars you already fight."
  },
  {
   "from": 100,
   "to": 125,
   "meat": [
    1082,
    1017,
    2685
   ],
   "fish": [
    4593
   ],
   "tip": "Wolf Kabobs, and Pork Ribs from 110, are the first +5 foods, so nothing is wasted. They need level 15 to eat."
  },
  {
   "from": 125,
   "to": 150,
   "meat": [
    3665,
    5527
   ],
   "fish": [
    4593
   ],
   "tip": "Buy the Expert Cookbook at 125 if you are near Ashenvale. You need it by 150."
  },
  {
   "from": 150,
   "to": 175,
   "meat": [
    3665,
    5527
   ],
   "fish": [],
   "tip": "Curiously Tasty Omelet stays useful to 170. After 175, cook Mithril Head Trout."
  }
 ],
 "trainers": [
  [
   "Elwynn Forest",
   "Tomas",
   "Goldshire inn, 44.4, 66.0"
  ],
  [
   "Stormwind",
   "Stephen Ryback",
   "78.2, 53.1"
  ],
  [
   "Ironforge",
   "Daryl Riknussun",
   "60.1, 36.4"
  ],
  [
   "Dun Morogh",
   "Gremlock Pilsnor",
   "Kharanos, 47.7, 52.3"
  ],
  [
   "Redridge",
   "Crystal Boughman",
   "17.7, 43.5"
  ],
  [
   "Darnassus",
   "Alegorn",
   "49.0, 21.2"
  ],
  [
   "Teldrassil",
   "Zarrin",
   "Dolanaar, 57.1, 61.3"
  ],
  [
   "Zephras Isle",
   "Zerril Softbreeze",
   "Shen’dar Village, 43.8, 43.8"
  ],
  [
   "Zephras Isle",
   "Nyalah Brightfire",
   "Valanaar, 60.6, 72.6"
  ]
 ],
 "tips": [
  "Food buffs last 15 minutes and need 10 seconds of eating. Eat before a dungeon pull or a hard quest, not after every fight.",
  "You need a fire. Use a cooking fire in town or a Basic Campfire Kit.",
  "Mild Spices, Hot Spices and Soothing Spices come from trade goods vendors. Carry 10 Mild Spices.",
  "Never vendor boar ribs, wolf flanks, condor meat, spider legs or Small Eggs. They are the +3 and +5 foods."
 ],
 "foods": [
  {
   "id": 6290,
   "name": "Brilliant Smallfish",
   "skill": 1,
   "yellow": 45,
   "grey": 85,
   "level": 1,
   "buff": "2 Attack Power",
   "keep": false,
   "ingredients": [
    [
     1,
     "Raw Brilliant Smallfish"
    ]
   ],
   "learn": "Recipe from Tharynn Bouden in Goldshire or Catherine Leland in Stormwind.",
   "where": "Fishing, or the Auction House.",
   "status": "source"
  },
  {
   "id": 2679,
   "name": "Charred Wolf Meat",
   "skill": 1,
   "yellow": 45,
   "grey": 85,
   "level": 1,
   "buff": "",
   "keep": false,
   "ingredients": [
    [
     1,
     "Stringy Wolf Meat"
    ]
   ],
   "learn": "Known when you learn Cooking.",
   "where": "Wolves in Elwynn Forest and Dun Morogh.",
   "status": "source"
  },
  {
   "id": 6888,
   "name": "Herb Baked Egg",
   "skill": 1,
   "yellow": 45,
   "grey": 85,
   "level": 1,
   "buff": "1 Stamina",
   "keep": false,
   "ingredients": [
    [
     1,
     "Small Egg"
    ],
    [
     1,
     "Mild Spices"
    ]
   ],
   "learn": "Known when you learn Cooking.",
   "where": "Birds and buzzards in Westfall, Loch Modan, Redridge and Teldrassil. On Zephras Isle, creatures in the Shen’dar Highlands.",
   "status": "source"
  },
  {
   "id": 2681,
   "name": "Roasted Boar Meat",
   "skill": 1,
   "yellow": 45,
   "grey": 85,
   "level": 1,
   "buff": "1 Strength",
   "keep": false,
   "ingredients": [
    [
     1,
     "Chunk of Boar Meat"
    ]
   ],
   "learn": "Known when you learn Cooking.",
   "where": "Boars in Elwynn Forest, Loch Modan and Westfall.",
   "status": "source"
  },
  {
   "id": 787,
   "name": "Slitherskin Mackerel",
   "skill": 1,
   "yellow": 45,
   "grey": 85,
   "level": 1,
   "buff": "6 Attack Power",
   "keep": true,
   "ingredients": [
    [
     1,
     "Raw Slitherskin Mackerel"
    ]
   ],
   "learn": "Recipe from Kriggon Talsone in Westfall or Tansy Puddlefizz in Ironforge.",
   "where": "Fishing, or the Auction House.",
   "status": "source"
  },
  {
   "id": 2680,
   "name": "Spiced Wolf Meat",
   "skill": 10,
   "yellow": 50,
   "grey": 90,
   "level": 1,
   "buff": "1 Agility",
   "keep": false,
   "ingredients": [
    [
     1,
     "Stringy Wolf Meat"
    ],
    [
     1,
     "Mild Spices"
    ]
   ],
   "learn": "Any Cooking trainer.",
   "where": "Wolves in Elwynn Forest and Dun Morogh.",
   "status": "source"
  },
  {
   "id": 263509,
   "name": "Skywall Souffle",
   "skill": 25,
   "yellow": 30,
   "grey": 45,
   "level": 5,
   "buff": "1 Stamina",
   "keep": false,
   "ingredients": [
    [
     1,
     "Small Egg"
    ],
    [
     1,
     "Mild Spices"
    ]
   ],
   "learn": "Restocking the Larders, a Zephras Isle quest from Zerril Softbreeze.",
   "where": "Creatures in the Shen’dar Highlands.",
   "status": "source"
  },
  {
   "id": 263512,
   "name": "Pincer Bites",
   "skill": 35,
   "yellow": 40,
   "grey": 55,
   "level": 5,
   "buff": "1 Intellect",
   "keep": false,
   "ingredients": [
    [
     1,
     "Crawler Claw"
    ],
    [
     1,
     "Mild Spices"
    ]
   ],
   "learn": "Crab Season, a Zephras Isle quest.",
   "where": "Crawlers. In Westfall they are on the coast.",
   "status": "source"
  },
  {
   "id": 2684,
   "name": "Coyote Steak",
   "skill": 50,
   "yellow": 90,
   "grey": 130,
   "level": 5,
   "buff": "3 Agility",
   "keep": true,
   "ingredients": [
    [
     1,
     "Coyote Meat"
    ]
   ],
   "learn": "Any Cooking trainer.",
   "where": "Coyotes in Westfall, levels 10 to 12.",
   "status": "source"
  },
  {
   "id": 724,
   "name": "Goretusk Liver Pie",
   "skill": 50,
   "yellow": 90,
   "grey": 130,
   "level": 5,
   "buff": "3 Strength",
   "keep": true,
   "ingredients": [
    [
     1,
     "Goretusk Liver"
    ],
    [
     1,
     "Mild Spices"
    ]
   ],
   "learn": "Goretusk Liver Pie, a Westfall quest from Salma Saldean. Kendor Kabonka in Stormwind sells the recipe.",
   "where": "Goretusks in Westfall.",
   "status": "source"
  },
  {
   "id": 4592,
   "name": "Longjaw Mud Snapper",
   "skill": 50,
   "yellow": 90,
   "grey": 130,
   "level": 5,
   "buff": "10 Attack Power",
   "keep": true,
   "ingredients": [
    [
     1,
     "Raw Longjaw Mud Snapper"
    ]
   ],
   "learn": "Recipe from Tharynn Bouden in Goldshire or Khara Deepwater in Loch Modan.",
   "where": "Fishing, or the Auction House.",
   "status": "source"
  },
  {
   "id": 5095,
   "name": "Rainbow Fin Albacore",
   "skill": 50,
   "yellow": 90,
   "grey": 130,
   "level": 5,
   "buff": "1 Spell Damage",
   "keep": false,
   "ingredients": [
    [
     1,
     "Raw Rainbow Fin Albacore"
    ]
   ],
   "learn": "Recipe from Catherine Leland in Stormwind or Kriggon Talsone in Westfall.",
   "where": "Fishing, or the Auction House.",
   "status": "source"
  },
  {
   "id": 250080,
   "name": "Breakfast Omelette",
   "skill": 75,
   "yellow": 80,
   "grey": 95,
   "level": 5,
   "buff": "3 Stamina",
   "keep": true,
   "ingredients": [
    [
     1,
     "Small Egg"
    ],
    [
     4,
     "Mild Spices"
    ]
   ],
   "learn": "Drops from Dire Condors in Redridge.",
   "where": "Dire Condors in Redridge and vultures in Westfall.",
   "status": "source"
  },
  {
   "id": 2683,
   "name": "Crab Cake",
   "skill": 75,
   "yellow": 115,
   "grey": 155,
   "level": 5,
   "buff": "3 Intellect",
   "keep": true,
   "ingredients": [
    [
     1,
     "Crawler Meat"
    ],
    [
     1,
     "Mild Spices"
    ]
   ],
   "learn": "Any Cooking trainer.",
   "where": "Crawlers on the Westfall and Darkshore coasts.",
   "status": "source"
  },
  {
   "id": 733,
   "name": "Westfall Stew",
   "skill": 75,
   "yellow": 115,
   "grey": 155,
   "level": 5,
   "buff": "15% movement speed while in Westfall",
   "keep": false,
   "ingredients": [
    [
     1,
     "Stringy Vulture Meat"
    ],
    [
     1,
     "Murloc Eye"
    ],
    [
     1,
     "Goretusk Snout"
    ]
   ],
   "learn": "Westfall Stew, a Westfall quest from Salma Saldean. Kendor Kabonka in Stormwind sells the recipe.",
   "where": "Vultures and goretusks in Westfall. The item database lists Murloc Eyes only from Wetlands and Ashenvale murlocs.",
   "status": "source"
  },
  {
   "id": 3662,
   "name": "Crocolisk Steak",
   "skill": 80,
   "yellow": 120,
   "grey": 160,
   "level": 5,
   "buff": "3 Agility",
   "keep": true,
   "ingredients": [
    [
     1,
     "Crocolisk Meat"
    ],
    [
     1,
     "Mild Spices"
    ]
   ],
   "learn": "Crocolisk Hunting, a Loch Modan quest. Kendor Kabonka in Stormwind sells the recipe.",
   "where": "Loch Crocolisks in Loch Modan.",
   "status": "source"
  },
  {
   "id": 2687,
   "name": "Dry Pork Ribs",
   "skill": 80,
   "yellow": 120,
   "grey": 160,
   "level": 5,
   "buff": "3 Strength",
   "keep": true,
   "ingredients": [
    [
     1,
     "Boar Ribs"
    ],
    [
     1,
     "Mild Spices"
    ]
   ],
   "learn": "Any Cooking trainer.",
   "where": "Goretusks in Westfall and Redridge, and boars in Loch Modan.",
   "status": "source"
  },
  {
   "id": 21072,
   "name": "Smoked Sagefish",
   "skill": 80,
   "yellow": 120,
   "grey": 160,
   "level": 10,
   "buff": "4 Spell Damage",
   "keep": true,
   "ingredients": [
    [
     1,
     "Raw Sagefish"
    ],
    [
     1,
     "Mild Spices"
    ]
   ],
   "learn": "Recipe from Gloria Femmel in Redridge or Erika Tate in Stormwind.",
   "where": "Fishing in Sagefish schools, or the Auction House.",
   "status": "source"
  },
  {
   "id": 5526,
   "name": "Clam Chowder",
   "skill": 90,
   "yellow": 130,
   "grey": 170,
   "level": 5,
   "buff": "3 Stamina",
   "keep": true,
   "ingredients": [
    [
     1,
     "Clam Meat"
    ],
    [
     1,
     "Ice Cold Milk"
    ],
    [
     1,
     "Mild Spices"
    ]
   ],
   "learn": "Recipe from Kriggon Talsone in Westfall or Heldan Galesong in Darkshore.",
   "where": "Small Barnacled Clams from crawlers on the Westfall coast.",
   "status": "source"
  },
  {
   "id": 3663,
   "name": "Murloc Fin Soup",
   "skill": 90,
   "yellow": 130,
   "grey": 170,
   "level": 1,
   "buff": "3 Stamina",
   "keep": true,
   "ingredients": [
    [
     2,
     "Murloc Fin"
    ],
    [
     1,
     "Hot Spices"
    ]
   ],
   "learn": "Selling Fish, a Redridge quest. Kendor Kabonka in Stormwind sells the recipe.",
   "where": "Murlocs in Westfall and Redridge.",
   "status": "source"
  },
  {
   "id": 4593,
   "name": "Bristle Whisker Catfish",
   "skill": 100,
   "yellow": 140,
   "grey": 180,
   "level": 15,
   "buff": "8 Fishing Skill",
   "keep": false,
   "ingredients": [
    [
     1,
     "Raw Bristle Whisker Catfish"
    ]
   ],
   "learn": "Recipe from Catherine Leland in Stormwind, by the canals.",
   "where": "Fishing, or the Auction House.",
   "status": "source"
  },
  {
   "id": 1082,
   "name": "Redridge Goulash",
   "skill": 100,
   "yellow": 135,
   "grey": 175,
   "level": 5,
   "buff": "3 Intellect",
   "keep": true,
   "ingredients": [
    [
     1,
     "Crisp Spider Meat"
    ],
    [
     1,
     "Tough Condor Meat"
    ]
   ],
   "learn": "Redridge Goulash, a Redridge quest from Chef Breanna. Kendor Kabonka in Stormwind sells the recipe.",
   "where": "Dire Condors in Redridge for the condor meat. Spiders in Duskwood and the Wetlands for the spider meat.",
   "status": "source"
  },
  {
   "id": 1017,
   "name": "Seasoned Wolf Kabob",
   "skill": 100,
   "yellow": 140,
   "grey": 180,
   "level": 15,
   "buff": "5 Agility",
   "keep": true,
   "ingredients": [
    [
     2,
     "Lean Wolf Flank"
    ],
    [
     1,
     "Mild Spices"
    ]
   ],
   "learn": "Seasoned Wolf Kabobs, a Duskwood quest from level 18. Kendor Kabonka in Stormwind sells the recipe.",
   "where": "Dire wolves in Duskwood, levels 19 to 25.",
   "status": "source"
  },
  {
   "id": 3666,
   "name": "Gooey Spider Cake",
   "skill": 110,
   "yellow": 150,
   "grey": 190,
   "level": 15,
   "buff": "5 Stamina",
   "keep": true,
   "ingredients": [
    [
     2,
     "Gooey Spider Leg"
    ],
    [
     1,
     "Hot Spices"
    ]
   ],
   "learn": "Dusky Crab Cakes, a Duskwood quest from level 17. Kendor Kabonka in Stormwind sells the recipe.",
   "where": "Spiders in Duskwood, levels 21 to 27.",
   "status": "source"
  },
  {
   "id": 2685,
   "name": "Succulent Pork Ribs",
   "skill": 110,
   "yellow": 130,
   "grey": 170,
   "level": 15,
   "buff": "5 Strength",
   "keep": true,
   "ingredients": [
    [
     2,
     "Boar Ribs"
    ],
    [
     1,
     "Hot Spices"
    ]
   ],
   "learn": "Kendor Kabonka in Stormwind sells the recipe. Also a world drop.",
   "where": "Goretusks in Westfall and Redridge, and boars in Loch Modan.",
   "status": "source"
  },
  {
   "id": 3664,
   "name": "Crocolisk Gumbo",
   "skill": 120,
   "yellow": 160,
   "grey": 200,
   "level": 15,
   "buff": "5 Agility",
   "keep": true,
   "ingredients": [
    [
     1,
     "Tender Crocolisk Meat"
    ],
    [
     1,
     "Hot Spices"
    ]
   ],
   "learn": "Apprentice’s Duties, a Wetlands quest. Kendor Kabonka in Stormwind sells the recipe.",
   "where": "Crocolisks in the Wetlands, levels 21 to 24.",
   "status": "source"
  },
  {
   "id": 5527,
   "name": "Goblin Deviled Clams",
   "skill": 125,
   "yellow": 165,
   "grey": 205,
   "level": 15,
   "buff": "5 Stamina",
   "keep": true,
   "ingredients": [
    [
     1,
     "Tangy Clam Meat"
    ],
    [
     1,
     "Hot Spices"
    ]
   ],
   "learn": "Any Cooking trainer.",
   "where": "Thick-shelled Clams from Lake Threshers in Redridge.",
   "status": "source"
  },
  {
   "id": 3665,
   "name": "Curiously Tasty Omelet",
   "skill": 130,
   "yellow": 170,
   "grey": 210,
   "level": 15,
   "buff": "5 Stamina",
   "keep": true,
   "ingredients": [
    [
     1,
     "Raptor Egg"
    ],
    [
     1,
     "Hot Spices"
    ]
   ],
   "learn": "Ormer’s Revenge, a Wetlands quest. Kendor Kabonka in Stormwind sells the recipe.",
   "where": "Raptors in the Wetlands, levels 22 to 29.",
   "status": "source"
  }
 ]
};
