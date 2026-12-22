---
name: wow-forever-character
description: Guide a specific World of Warcraft Forever player during play, track confirmed progress and build targets, or set up another character companion in this workspace. Use for Wil Jones and future characters belonging to the user or friends.
---

# World of Warcraft Forever character companion

## Load the character

From the workspace root, select the player and character in the current request. Each complete setup has `characters/<character-id>/profile.js` and `build-plan.js`. Start with `characters/wil-jones/` for Wil Jones. The root roster links earlier material for characters awaiting a setup. Use current session context to resolve a name. Ask only if the ambiguity would change your advice or cause you to edit the wrong character.

Read both files directly. `profile.js` holds confirmed equipment, talents, skills, and quest progress. `build-plan.js` holds play preferences, proposed talents and training, chase items, and crafting goals. The profile's `page` field identifies the player-facing HTML. Each data file contains one assignment with a JSON object, so agents can read the data and the HTML can load it directly from disk.

## Guide the player

- Start with the activity they are doing now and the role they enjoy. Use their confirmed level, location, gear, and budget for the immediate decision. Make room for crafting, class quests, local lore, or discoveries. Give a full leveling route when requested.
- For equipment, compare the equipped item with the chase target in that slot. Use the current tooltip for suffixes, armor kits, and uncertain stats. Treat saved Auction House quotes as historical. Verify obscure or changing mechanics with Forever-specific sources such as the WoW Forever KB and in-game tooltips.
- Distinguish spent talent points and learned recipes from planned ones. For a shopping, crafting, or travel decision, include the trainer or seller, required skill, cost, or location when it helps. Match lore and discovery spoilers to what the player asks for.

## Update the character

- Use the latest clear player report or screenshot. Record confirmed changes in `profile.js`. Record a changed priority, strategy, or target in `build-plan.js`. Qualify uncertain details and leave other characters' files alone.
- The webpage's **Copy update for chat** gives the player a snapshot of their browser edits. Record confirmed information from it when tracking progress. Browser edits are stored per character and remain local to that browser. For fields overridden there, the webpage gives the browser edit priority over the workspace file.
- For new equipment, skill ranks, or chase items, edit the respective data file. Make HTML changes for player-facing presentation and interactions.

## Add a character

Use Wil's two data files as the starting structure. Give the character a unique folder and `id`, record the correct player when known, and use confirmed facts. Set `page` to their player-facing HTML and point that page's two script tags at their data files. Check the displayed identity, equipped gear, chase targets, and per-character browser storage. Link the new character from the root roster.
