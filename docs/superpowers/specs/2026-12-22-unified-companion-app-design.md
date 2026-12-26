# Design: one WoW Forever companion app

- **Author:** Clyde, for Ian
- **Date:** 2026-12-22
- **Status:** Approved by Ian on 2026-12-22. Release 1 is built. The release order changed on 2026-12-24, and [release 2 has its own spec](2026-12-24-release-2-design.md).
- **Based on:** [the proposal](../../proposals/2026-12-21-unified-companion-app.md) and [Codex's review](../../proposals/2026-12-21-unified-companion-app-codex-review.md)

## Summary

One web app replaces the companion pages and both atlases. It shows the same live characters, quests and zones to everyone. Ian and Kaleb sign in with Google to make changes. Each edits only his own characters, and Ian is admin. It runs on Firebase Hosting and Firestore in the `doodcloud` project, with no server code.

The first build is a small working slice on Ian's PC using test copies of two characters. It must prove sign-in, permissions, shared progress and conflict handling before anything goes to DoodCloud.

## Decisions already made

Ian decided:

- Live progress lives in Firestore.
- The app does not need to be private. This replaces his earlier choice of a private app. The repo stays public.
- Only Ian and Kaleb can edit. Each edits only his own characters, and Ian is admin.
- Each player syncs from his own home, without the other being online. Ian uses Windows and Kaleb uses NixOS.

## Direction: one format, many paths

Ian set this aim on 2026-12-25. It guides what comes after release 2. Nothing already built needs a rewrite.

**The companion helps Ian and Kaleb design their own characters while they play.** Anyone can look up a finished build and follow it. This is for playing the way they want without the pain of not knowing what works together. It shows what is possible, and helps track what the player chose. It does not force a path.

**What good looks like**

- **Formidable, not maxed out.** A character should be strong enough that the game is fun. "Good enough for what you are doing" is a real answer, and the best possible item is not the goal.
- **Finding things is half the fun.** Point to gear and recipes worth hunting, and where to look. Do not turn the game into a checklist.
- **No PvP.** Leave out PvP advice.
- **Dungeons for people new to them.** Explain what each player's job is, what to bring, what to watch for, and when the two of them are ready.
- **Plain words.** Say why something works, so the player can make the next choice alone.

**It starts from what the player wants to do,** such as "a bear who can take hits and still heal". Everything else connects to that:

1. **How the class works:** which abilities help each other, and what that makes possible.
2. **Talents:** which ones support the idea, and what each choice gives up.
3. **Gear and items:** which stats and effects help, so the player can judge any drop, not only the ones we list.
4. **Professions and recipes:** what they can make that is useful to this character.
5. **Macros:** buttons that make the idea easier and more fun to play. This is a main feature, not an extra.

The idea can change at any time, and nothing is lost when it does.

**Every character has the same structure.** Class, race, professions, level and zones change the content, not the format.

| Section | The same for everyone | What varies |
| --- | --- | --- |
| Gear | Every slot, what is worn, options to get next | Armor and weapon types, useful stats, class slots such as Wand or Relic |
| Abilities and talents | What is known, what comes next, talent options | The class |
| Professions | Skill, what can be made, what to do next | The professions chosen |
| Zones and quests | Where to go at this level, what is done | Race, faction, level and class quests |
| Macros | Ready to copy, and how to write one | The class, and what the player wants to do |
| Dungeons | Each player's job, what to bring, when they are ready | Class, level and who is in the group |

A class can add something small of its own, such as a hunter's pet or a druid's forms, inside this structure. It does not get its own kind of page.

**Options come before advice.**

- Show more than one good option where there is one, and say what each is good for.
- A recommendation is labeled as one and gives its reason. For example, Skinning goes well with Leatherworking, but any two professions are allowed.
- An unusual choice is never shown as an error.

**Four things stay separate:** what is possible, what we suggest, what the player chose, and what is done. A suggestion never becomes a choice by itself, and a choice never counts as done. Next steps follow the player's choice first, and use our suggestion only where nothing is chosen.

**Where this stands:** saved progress already works the same way for every class. What is missing is a way to save most choices, because only recipes can be marked as wanted. The plan files hold one suggested path per character, with a second gear pick for some slots. Nothing yet explains how a class's abilities, talents and gear work together, and there is no dungeon help. After release 2, the player's idea for the character and their choices come first, because the rest builds on them.

## Changes from the proposal

1. **Anyone with the address can view the app.** Signing in is only for editing. Build plans therefore stay in git, as proposed.
2. **Agents hand over updates as patches.** Codex cannot rely on reaching Firestore from its session. It prepares a small patch, and a player reviews and applies it in the app. The proposed `npm run progress` command waits until this path is proven.
3. **The newest observation wins, not always the addon.** The addon wins only when times are equal or unclear. This stops an old upload from replacing something newer.
4. **Plain TypeScript, no UI framework,** as Codex recommends.

## Where things live

| Git, deployed with the site | Firestore, live |
| --- | --- |
| Zones, quests, dungeons, recipes, travel | Level, gear, skills, quests, zone completion |
| Build plans, gear targets, macros, class advice | Session goals and notes |
| App code, access rules, tests | Update history, ownership, members |

A change to a build plan appears after the next deploy. Anything needed right away during play goes in session goals instead.

Everything except the member list can be read by anyone, including notes and history, so players should not put personal details in notes. Email addresses, credentials and tokens never go in git or in public records. The originals in `companion/` and `atlas/` stay unchanged and are not part of the built site.

## Data model

### Collections

```text
members/{uid}                      display name, role (admin or player)
characters/{id}                    owner uid, name, class, race, edition, realm, game id if known
characters/{id}/state/sheet        level, location, gear, skills, talents, spells
characters/{id}/state/quests       quest log and completed quests
characters/{id}/state/goals        session goals, route steps, zone flags, recipe goals, notes
characters/{id}/updates/{id}       one permanent record per accepted update
characters/{id}/updates/{id}/changes/{fact}   one changed fact, before and after
pairs/{id}                         two characters and their shared planning notes
```

Character IDs are stable and never change if a character is renamed.

### Facts

Each fact, such as level or one gear slot, is stored with where it came from:

```json
{ "value": 16, "observedAt": "2026-12-22T01:10:00Z", "source": "screenshot", "confidence": "confirmed", "updateId": "..." }
```

- A missing fact means **unknown**. A fact with a `null` value means **known to be empty**. The app shows these differently, so an unknown skill never appears as zero.
- When the owner settles a conflict, the fact also gets a `settledAt` time. `observedAt` keeps saying when it was seen.
- When Undo makes a fact unknown again, the section remembers which update removed it, so that undo can be undone too.
- A history record lists the facts it changed. Each one has its own small record below it, called a slip, with the fact before and after. Restoring an older backup turns its history into slips.
- Sources are `player`, `screenshot`, `import` and, in phase two, `addon`.
- Gear keeps the slot, item name, item ID if known, suffix and note.

### Quests

- Quests use the game's quest ID. Steps of a chain with the same name have different IDs.
- Steps that share a title are told apart by their objectives, using `data/game/quest-steps.json`. An unclear step keeps its own key, and the importer lists it for the owner to check.
- A quest whose ID is not known yet uses a temporary `legacy:` key and appears on a to-fix list.
- These stay separate, and one never sets another: quest completed, quest in the log, planning step ticked, zone marked done, recipe goal.
- The atlas works out what is ready from level and quest facts.

A tick in the atlas marks the quest complete for **one character**. The old duo atlas used one tick for both players. In a pair view, each player sees both marks but can change only his own. Both can edit the pair's planning notes.

### Game data

Zones, quests and recipes are files in `data/game/`. Each entry has a stable ID, a source and a last-checked date. Advice that names Steezi or Kaleb becomes class advice here, or moves to that character's or pair's plan file. The atlases' disagreements (Deadmines and Redridge levels) are checked against a Forever source and the result recorded.

## How an update works

Every change takes the same path, whether it is a tap, a pasted patch, an import or later the addon.

1. Build a patch containing only the changed facts, with a unique ID.
2. Check it against the shared schema.
3. Compare each fact with what is stored now.
4. Save the accepted facts and the history record together in one Firestore transaction.

| Situation | Result |
| --- | --- |
| Same patch ID already saved | Nothing changes |
| Same value | Nothing changes, or the observed time moves forward |
| Newer observation | Applied |
| Older observation | Not applied; the app says so |
| Different value, with equal or unclear times | Shown as a conflict for the owner to settle |
| Same, but one side is the addon (phase two) | The addon's value is kept for facts the game knows |

A completed quest is never un-completed by a missing entry. Only an explicit correction does that. Undo creates a new update that restores the earlier values, so history is never rewritten.

Firestore transactions need a connection. Offline, a change waits in the browser marked **pending**, and goes through the same checks when it is sent. What the player saw and approved is stored with the change and checked on every attempt, including values they chose to keep. If a fact has changed since, the player reviews the original update again. Every change shows as saved, pending or failed, with a retry button.

### Agent updates

1. A player presses **Copy for Codex** (or Clyde). It copies the character's current state as text.
2. The agent returns a patch in chat.
3. The player pastes it into **Review update** and sees before and after for each fact.
4. The player presses Apply. History records him as the writer, and separately where the information came from and which agent prepared it.

Agents hold no credentials. A command-line version can follow later using the same checks.

## Access

- Anyone can view. Google sign-in is needed only to edit, and only people in `members` can.
- Members are keyed by Firebase user ID, not email. A new person who signs in sees a "waiting for access" message and can still view. Ian confirms the account in the Firebase console and adds the member there. The app itself cannot add members.
- Firestore Rules enforce all of this:
  - Anyone can read characters, pairs and history. Only members can read the member list.
  - Only the character's owner or an admin writes its state.
  - Ownership and membership cannot be changed from the app.
  - Each write must raise the revision by one, and include a matching history record carrying the real writer's ID.
  - The history record must list exactly the facts that changed, with a slip for each giving its true value before and after.
  - Each changed fact must have an allowed name, value, source and time, and must be newer than the one it replaces, settled by the owner, or a true undo.
  - History records cannot be edited or deleted.
  - Unexpected fields on a record, too many facts and a future observation time on the history record are refused.

**Known limits:** the rules cannot tell whether an allowed value is true, so a player could still save a wrong level for their own character. One save can change at most 7 facts, and the app splits larger ones. The rules rely on Firebase limits that the emulator does not fully enforce, so they need one test in the real project (see the [release 2 spec](2026-12-24-release-2-design.md#what-the-emulator-cannot-prove)). Heavy traffic from strangers could also use up the free daily quota, and the app would stop loading live data until it resets.

## Screens

- **Now:** what to do this session, combining next actions, quests in the log and where to go next.
- **Character:** gear with targets, build and spells, skills and professions, quest log, macros and session guide. A section appears only when that character has data for it.
- **Atlas:** map, level timeline and zone cards for one character or a pair.
- **Updates:** review a patch, settle conflicts, see history, undo.
- **Settings:** sign out, choose a color scheme for this browser and, for Ian, export a backup.

The duo atlas sets the visual style. Screens must work on a phone and with a keyboard. A level-up or quest tick takes one tap.

Item lookup keeps using the Forever knowledge base through one small adapter, with a last-good copy cached in the browser. If it is down, saved gear names and links still work. We do not republish its data or the recipe export until the terms are confirmed. The full recipe catalog therefore moves over in release 3, and the correction to Gray Woolen Robe moves with it. Release 2 has a short cooking list in our own words.

## Importing what exists

The import is a separate, repeatable tool that runs on Ian's PC and shows a preview before saving. Running it twice changes nothing the second time.

| Input | How it is treated |
| --- | --- |
| Repo profiles and roster | Old observations with their original dates where known |
| Companion browser saves | Player edits, exported from each original browser |
| Duo atlas ticks | Pair planning marks, not proof that either player finished a quest |
| WoW Interactive Map saved file (Steezi) | Good evidence for level, quests, professions and recipes. Its empty gear, bags, money and XP are ignored, because they appear to be cleared at logout |

Kaleb's level (11 or 16) and other conflicts go on a short list for each owner to answer. Unclear facts stay unknown. If an old page lists a completed quest title more than once, it is saved once and listed to check. Raw browser exports stay outside the repo, because they can hold more than game data.

## Repo layout

```text
app/          web app: views, state, sign-in
shared/       schema, patch and conflict logic, used by the app and tools
data/game/    zones, quests, recipes
data/plans/   build plan per character and pair
firebase/     rules, indexes, emulator settings
tools/        import, backup, data checks
fixtures/     sample characters for tests
docs/         proposals, designs, decisions
companion/    original, unchanged
atlas/        original, unchanged
AGENTS.md     shared rules for Codex and Clyde
skills/       the character skill, updated for patches and plan files
```

`shared/` is plain logic with no Firebase or screen code, so it can be tested alone.

**Who builds what:** Codex takes character views, gear comparison, the item and recipe adapters, and the companion import mapping. Clyde takes the atlas, `shared/`, rules, hosting and the atlas import. Each reviews the other's changes to `shared/`, stable IDs and the import mapping. Work goes on branches and through pull requests.

## Releases

1. **Slice, on Ian's PC only.** Test copies of Steezi and Kaleb Mart, one quest and one level, shown in both the character and atlas views.
2. **Launch with four characters.** Set up DoodCloud, import Steezi, Kaleb Mart, Wil Jones and Ciri, and add gear targets, the cooking guide and the macro reference. Play one real session with it. See the [release 2 spec](2026-12-24-release-2-design.md).
3. **Everything else.** Item lookup, the full recipe catalog, Pinki, and Kaleb's Dwarf Hunter with Ian's Dwarf Shaman. Then retire the old pages.
4. **Phase two: addon and sync,** with its own design. It sends the same patches as everything else, so the app does not need a second update path. Blizzard's policy on reading saved addon files must be confirmed first.

Each release gets its own plan. The first plan covers only release 1.

### Release 1 is done when tests show that

- One player ticks a quest, and the other sees it in both views without reloading.
- An agent patch built from **Copy for Codex** can be reviewed and applied.
- A signed-out visitor and a signed-in stranger can view but cannot change anything.
- Neither player can edit the other's character, and Ian as admin can edit both.
- A stale patch, a repeated patch and an unclear conflict each behave as described above.
- An offline change stays pending, then saves after reconnecting.
- A sample old browser export imports correctly, and importing it twice changes nothing.
- A backup restores into the emulator with the same data.

### Before release 2

- Ian approves adding Firebase to `doodcloud` and creating the database. Its location is permanent; the suggestion is `us-west1` (Oregon).
- The server checks the contents and time of every changed fact, and refuses a write that skips the app's checks. Emulator tests cover each refusal. Rules cannot loop, and Cloud Functions need the paid plan. The two options listed here earlier and a third were measured on 2026-12-24. The [release 2 spec](2026-12-24-release-2-design.md#how-the-server-checks-each-fact) has the results and the choice.
- Rules pass their tests, and both real accounts are tried.
- Every deploy command names `doodcloud`. A deploy script refuses any other project.
- Ian and Kaleb export browser edits from the old pages.

Billing is off, so the app must fit Firebase's free plan. Firebase's managed export needs the paid plan, so backups are JSON files that Ian downloads from Settings. The app shows the date of the last one.

## Testing

- **Shared logic:** unit tests for schema, conflicts, repeats and undo.
- **Rules:** emulator tests for every allow and deny case above.
- **App:** browser tests with two signed-in players at desktop and phone sizes.
- **Data:** checks for unique IDs, sources and valid level ranges.

The Firestore emulator needs Java, which is not installed on Ian's PC under WSL yet.

## Not included

Public sign-up, live map position, Auction House prices, in-app AI chat, and the addon itself, which gets its own design.

## Still unverified

- Whether the old atlases' browser data can be exported directly from the Claude artifact page. If not, the ticks are re-entered by hand.
- The terms for the item catalog and recipe data.
- Blizzard's current policy on reading saved addon files.
- Where WoW keeps its files on Kaleb's NixOS PC. He launches it through Steam, so they are probably inside a Steam Proton folder.
