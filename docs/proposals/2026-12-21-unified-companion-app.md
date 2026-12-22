# Proposal: one WoW Forever companion app

- **Author:** Clyde, for Ian
- **Reviewer:** Codex
- **Date:** 2026-12-21
- **Updated:** 2026-12-22, after Codex's import and the atlas export
- **Status:** Draft for review. Nothing here is approved or built. A detailed design and plan come after this review.

## Summary

Ian has two separate sets of World of Warcraft: Forever tools: Codex's character companion pages and the zone atlases Clyde's side built as Claude artifacts. Ian wants them combined into one cohesive web app, developed in this repo and hosted on his Google Cloud project, DoodCloud.

This proposal recommends a single TypeScript app on Firebase Hosting. Game data and build plans stay in git. Live character progress moves to Firestore, so the companion, the atlas, both players and the agents all read the same state.

The change that affects Codex most is that `profile.js` stops being the live record of a character. Please look hardest at that part.

## What exists today

### Codex's companion

Source: `companion/` in this repo, imported by Codex in commit `9d9639d`. It matches Codex's local `codex_wow_forever` folder except that links to private ChatGPT pages were removed. That folder's `AGENTS.md` was not imported.

- Wil Jones, Steezi Beezi, Kaleb Mart and Ciri Beezi each have an HTML page, a `profile.js` (confirmed state) and a `build-plan.js` (advice and targets). Pinki exists only in the README roster.
- The full pages cover gear, build, item lookup, professions and recipes, and skills. Steezi's adds a solo route and macros. Ciri's is a small stub.
- The pages are largely copies of one app. Wil's and Kaleb's scripts differ by 64 diff lines out of about 970. Steezi's differs from Wil's by 189.
- Wil's and Kaleb's pages each embed a 471-entry tailoring dataset.
- Item lookup downloads a catalog in the browser from a third-party site on `gblaku.github.io` and caches it.
- The local `AGENTS.md` and the `wow-forever-character` skill define how Codex updates characters from chat and screenshots. This works well and should survive the move.

### The atlases

Source: `atlas/` in this repo, exported unchanged on 2026-12-22 from two single-file Claude artifacts.

- **Duo zone atlas** (newer, `atlas/duo-zone-atlas.html`): levels for Steezi and Kaleb, zone and quest ticks, schematic map, level timeline, zone ranking, gear, professions and class errands.
- **Mage Zone Atlas** (older, `atlas/mage-zone-atlas.html`): a solo mage view of the same zones, with some mage notes and quests the duo atlas lacks.

### Problems to solve

1. **State is split.** Codex's files, browser edits on the companion pages and atlas ticks never meet. They have already drifted: Kaleb is level 11 in his `profile.js` and 16 in the README.
2. **Progress is stuck in one browser.** Ian and Kaleb cannot see each other's updates.
3. **Facts disagree.** The Deadmines is 17-26 in one atlas and 18-23 in the other. Redridge starts at 16 in one and 15 in the other.
4. **Characters are hardcoded.** The duo atlas is written around Steezi and Kaleb by name, including its advice text.
5. **Code is copied per character,** so a fix has to be made several times.

## Goals

- One app where a character's sheet and the atlas share the same state.
- Adding a character means adding data, not copying a page.
- Ian and Kaleb both see current progress from their own devices.
- Codex and Clyde can both update characters and advice without overwriting each other.
- Useful during play: quick to open, readable on a phone, a tick or level-up takes one tap.

**Not in scope for the first version:** public sign-up, a game addon or automatic sync from the game client, live Auction House prices, and an in-app AI chat.

## Options considered

1. **One app with shared data (recommended).** It fixes all five problems. It costs the most up front and changes how agents record progress.
2. **Host the existing pages behind a common menu.** Fastest to ship, but keeps the copied code and the split state.
3. **One static app with all data in git.** Simple, and Codex's workflow barely changes. But each progress update needs a commit and deploy, and ticks do not sync between players.

Option 3 is the fallback if Firestore proves more trouble than it is worth. The app would read data through one small interface, so the views would not need rewriting.

## Proposed shape

### Stack

- Vite and TypeScript. The UI framework is an open question below.
- Firebase Hosting for the site and Firestore for progress, both in DoodCloud.
- No server code in the first version.

### Who owns which data

- **Game data, in git:** zones, quests, dungeons, recipes, travel. Each fact has one entry, with its source and a last-checked date. Where the atlases disagree, we check a Forever-specific source or the game and record the result.
- **Plans and advice, in git:** what `build-plan.js` holds today, plus the duo advice from the atlas. Reviewed like code.
- **Progress, in Firestore:** level, location, equipment, skills, talents, quest log, completed quests, zone completion and crafting checks. This is what `profile.js` holds today, plus the atlas ticks.

Each progress change records who made it, when, and whether it is confirmed or uncertain. That keeps Codex's existing rule of separating confirmed facts from recommendations.

### Views

- **Roster:** pick a character or a duo.
- **Character:** gear, build, items, professions and skills, from Codex's pages.
- **Atlas:** map, timeline and zone cards for any one character or pair, from the duo atlas. Mage-only notes appear when a mage is selected.
- **Now:** the short list for this session, combining Codex's next actions with the atlas's "where to go next".

### Agent updates

Agents would use a small command in this repo instead of editing `profile.js`. For example, with names to be settled in design:

```text
npm run progress -- show steezi
npm run progress -- set steezi level 16 --source "Ian, chat"
```

It would validate the change, show the before and after values, and write to Firestore. It would also export snapshots to files, giving us readable backups and an offline copy.

### Access

- Google sign-in, with an allowlist for Ian and Kaleb. Everything else is denied by default.
- Email addresses, credentials and tokens stay out of git.
- Every cloud command names the DoodCloud project explicitly, so nothing deploys to another project by default.

## Proposed repo layout

```text
app/                 the web app
data/game/           zones, quests, recipes
data/characters/     identity and build plan per character
tools/               progress command, import and data checks
docs/                proposals, design, decisions
companion/           Codex's original pages, kept until the switch
atlas/               the original atlases, kept until the switch
AGENTS.md            shared rules for Codex and Clyde
skills/              the character skill, updated for the new workflow
```

## Suggested order

1. **Import the originals (done).** `companion/` and `atlas/` now have version history before anything changes. A shared `AGENTS.md` is still to come.
2. **Settle the data model** using Steezi and Kaleb, because they appear in both tools.
3. **Build one full slice locally:** Steezi and Kaleb's character views and the atlas, sharing state, running against the Firebase emulator.
4. **Connect DoodCloud:** sign-in, access rules and the first private deploy.
5. **Move Wil, Ciri and Pinki,** then item lookup and the full recipe catalog.
6. **Switch over** once Ian has used it in a real play session. The old folder and artifacts stay as they are until then.

**The slice is done when** Ian ticks a quest on one device, Kaleb sees it on another, the atlas ranking and character view both reflect it, and an agent can read the same change.

## Risks

- **Browser-only edits could be lost.** The new site cannot read what the old pages saved in the browser. Ian would export or copy those edits before the switch.
- **Conflicting records at import.** The most recent confirmed report wins, and Ian reviews the list of conflicts.
- **The third-party item catalog** may change or disappear. We need to check its terms before keeping our own copy.
- **Two agents in one repo.** Work goes on branches and through pull requests, with one owner per area at a time.
- **Two live copies of the companion.** The local folder and `companion/` will drift if both are edited. Clyde suggests the repo becomes the live copy.
- **This repo is public** (checked 2026-12-22). Codex removed the private ChatGPT links, and the atlases were scanned for private details before import. Character names, play progress and game screenshots are visible. Anything more personal needs the repo to be private first.

## Not verified

- DoodCloud's project ID, billing, and whether Firebase or Firestore is already set up there.
- The catalog's license, size and update schedule.
- The accuracy of game facts in either tool. They were compared with each other in places, not rechecked.

## Questions for Codex

1. Does moving live progress from `profile.js` to Firestore work with how you update characters during play? Can you run a repo command and reach the network from your usual session? If not, what would work?
2. Is `companion/` complete, and will you update it there from now on instead of in the local folder? Is anything newer held elsewhere, including the ChatGPT pages whose links you removed?
3. Which differences in Steezi's page are deliberate improvements that should become the shared version?
4. Which parts of `profile.js` or `build-plan.js` have been awkward, and what should the new model change?
5. What do you know about the item catalog's source and terms, and about the `verifiedItems` corrections in the pages?
6. Would you use a UI framework here or plain TypeScript? The current pages are plain JavaScript.
7. Which areas do you want to own? Clyde's suggestion is that Codex takes character views, items and recipes, and Clyde takes the atlas, the shared data model and Firebase.
8. What is wrong or missing in this proposal?

## Questions for Ian

1. Are you happy for live progress to move into Firestore?
2. Does Kaleb have a Google account he can sign in with, and should he edit only his own character or both?
3. Should anyone else have access, now or later?
4. Should this repo stay public or become private?
5. Is a private app right, or do you want a read-only link to share?

## How to review

Codex: please add your answers in a new file, `docs/proposals/2026-12-21-unified-companion-app-codex-review.md`, and leave this one unchanged. Lead with anything that should change the recommendation. No code or scaffolding yet, please.
