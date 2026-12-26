# Design: release 2, four characters with gear, cooking and macros

- **Author:** Clyde, for Ian
- **Date:** 2026-12-24
- **Status:** Approved by Ian on 2026-12-24. On 2026-12-25 Ian approved putting the first version online with Steezi and Kaleb Mart. Wil Jones and Ciri follow. The server checks, undo rules, splitting, data files, and the cooking and macro screens are built. The next steps and gear screens and the wider import are next.
- **Extends:** [the approved design](2026-12-22-unified-companion-app-design.md)

## Goal

Ian and Kaleb open one address and see, for each of their characters, which gear to get next, what to cook next, and any macro they need. Both can save progress from their own homes.

Ian owns Steezi, Wil Jones and Ciri. Kaleb owns Kaleb Mart.

## How the server checks each fact

Release 1 rules confirm who is saving and that history matches the change. They do not check what each fact contains, so a player who skips the app could save a level of 99. The server must refuse that before launch.

Firebase allows 1,000 evaluated expressions and 10 document lookups for one write, and 20 lookups for one batch. Rules cannot loop. Three methods were measured in the emulator with the same checks:

| Method | Facts in one save | Documents read to open a character |
| --- | --- | --- |
| A. Facts stay together, and the rules check a limited number per save | 1 or 2 | 3 |
| B. Each fact is its own document | 18 to 27 in the emulator, about 7 by Firebase's documented limits | One per fact, so 60 or more and growing |
| **C. Facts stay together, and each changed fact also gets a small history record, called a slip** | **14 in the emulator, 7 by Firebase's documented limits** | **3** |

**Choice: method C, with at most 7 facts in one save.** Method A is too small to use. Method B works, but a page view would cost 20 times more of the 50,000 free reads a day, and the way facts are stored would change. Method C keeps the current storage.

### How method C works

```text
characters/{id}/state/{section}                     as now, plus the list of facts this save changed
characters/{id}/updates/{updateId}                  who, when, source and note
characters/{id}/updates/{updateId}/changes/{fact}   one slip: the fact before and after
```

- Each slip's rule checks one fact: its name, value, source, confidence and times, that the earlier value is true, and that newest wins.
- The state rule checks that every changed fact is listed and has a new, matching slip.
- All of them are saved together or not at all.
- Times are stored as Firestore timestamps, because rules cannot compare the text times used now.

The trial refused all 16 bad facts and all 9 attempts to cheat with the slips themselves, and accepted the good saves used as controls.

### What changes in the app

- A save with more than 7 facts, such as an import, is split into numbered parts. Each part is a complete update. If one part fails, the others stay saved, and running the import again skips what is already there.
- The check that nothing changed since the player approved it looks at the facts in that part.
- Undo writes a new update as now. The rules allow an older value, or a removed fact, only when it matches the slip being undone and nothing has touched the fact since. This was built first, because the trial did not cover it.
- A slip is named after its fact, with `_` in place of `/`, because Firestore does not allow `/` in a name and some skill names have one.
- Opening the history reads the slips of the last 20 updates, once each.
- Backups include the slips. Older backups still restore, and are turned into slips on the way in.

### What the emulator cannot prove

- The emulator let one write look up 21 documents from its own batch. Firebase documents a limit of 10, which is where the limit of 7 facts comes from.
- Firebase says repeated lookups of the same document *may* not count, and does not say whether the 1,000 expressions cover one write or the whole batch. Method C depends on both.

So the first tests after the database exists, before any real progress is imported, are three real writes:

1. An ordinary save of 7 facts in one section.
2. A save of 7 facts spread over all three sections.
3. An undo of that second save, which changes 7 facts across all three sections.

The undo is the most likely to be refused. Each undone fact also looks up the slip it undoes. Counting each document once, and a changed section as two because it is read before and after, a save of 7 facts across three sections looks up about 17 documents. Its undo looks up about 24, over the documented 20 for one batch. If any of the three is refused, lower the limit, for undo alone if only the undo fails. If even one fact is refused, stop and choose again with Ian, because the remaining option is Cloud Functions on the paid plan.

Run the trial with `npm run emulate -- "node firebase/spikes/fact-checks/measure.ts"`. It takes about 20 seconds.

## Data files

These files are in git and change with a deploy. Everything in them is our own short list in our own words, with a link to its source. The stats copied from the item database for the current pages stay out of the repo until its terms are confirmed.

| File | Contents |
| --- | --- |
| `data/plans/{character}.json` | Gear picks and their order, slots to leave alone, cooking steps, macro class, rotation, milestones |
| `data/game/cooking.json` | About 28 foods, what to cook at each skill, ranks, trainers |
| `data/game/macros.json` | Macros by class, plus commands, conditions, basics and fixes |

One gear pick:

```json
{ "slot": "Chest", "itemId": 10399, "name": "Blackened Defias Armor", "level": 19, "why": "...", "source": "...", "stopgap": "...", "links": ["..."] }
```

A `null` level means nobody has confirmed it. The page then says so and does not guess.

`npm test` checks the files:

- IDs are unique, and every reference points to something that exists.
- Every gear slot is one the app knows, and has a reason and a source. Release 2 adds the slot `Ranged`, which hunters need.
- Levels are 1 to 60, or `null`.
- Every macro is at most 255 characters and has a status of `source`, `tested` or `unverified`. A `source` macro has a link.

## Screens

The three screens follow the pages Ian has now. Each works on a phone and with a keyboard.

- **Next steps,** at the top of a character. The first three gear picks the character does not have, ready ones first, and the next thing to cook. Both follow the saved level, gear and Cooking skill.
- **Gear.** Every slot with its pick, the reason, where to get it, a cheap option until then, and the second pick. **Mark equipped** saves the item as worn, through the normal save path. A player who has only picked an item up does not press it, so the sheet never claims an upgrade is worn before it is.
- **Cooking.** What to cook at each skill, foods worth keeping, recipe search and trainers. The player can update the skill here. An unknown skill shows as unknown, never as zero.
- **Macros.** Search, a class filter, and a copy button that gives exactly the text shown. Each macro shows its status.

`Copy for Codex` becomes `Copy for chat`.

## Import

The importer from release 1 gains Wil and Ciri. It reads profiles and exported browser saves, shows a preview, and lists what is unclear. Build plans and gear targets are never imported as progress.

## Who does what

The owners in `AGENTS.md` stay the same.

- **Clyde:** rules, saving, `shared/`, the cooking and macro data, those two screens, and hosting.
- **Codex:** next steps and gear screens, the Wil and Ciri import, and review of the rules.

## Release 2 is done when

- The rules refuse every bad save in the trial and every false undo, and the release 1 tests still pass.
- A save of 7 facts, a save of 7 facts across all three sections, and the undo of that save all work in the real project.
- All four characters show their gear picks, next cooking step and macros.
- Both real accounts are tried: each edits only their own characters (Ian, as admin, can edit all), and a signed-out visitor can only view.
- A backup is downloaded, and restores into the emulator with the same data.
- Ian and Kaleb play one session with it.

## Not in release 2

Item lookup with stats, the full recipe catalog, Pinki, the dwarves, Shaman macros, pair notes and the addon.

## Question for Ian

The database location cannot be changed later. Is `us-west1` (Oregon) right?
