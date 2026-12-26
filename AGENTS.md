# Working on the WoW Forever companion

Shared rules for every agent and person working here. Read [CONTRIBUTING.md](CONTRIBUTING.md) first: it covers which account to use, setup, branches and worktrees. The design is in `docs/superpowers/specs/`.

## Rules

- **This repo is public.** Never commit email addresses, credentials, tokens, private links, raw browser exports or backups.
- **The real project is `doodcloud`, and it holds real progress.** Develop and test on the emulator. `npm run local` and every test use only that.
- **Ian approves each release.** `npm run deploy` is the only way to put rules or the app online. Do not point any other tool at the real project, and do not turn on billing.
- `companion/` and `atlas/` are the original apps. Read them, but do not change them.
- Work on a branch and open a pull request. Do not push to `main` without Ian's approval.
- Run every check below before asking for review.

## What we are aiming for

The companion helps two players design their own characters while they play. It explains what works together and why. The aim is strong enough to have fun, not the best possible build.

Every character uses the same structure, and class, race, professions and zones fill it with different content. Show what is possible and track what the player chose. Label suggestions as suggestions, and never force a path. See "Direction" in the [design doc](docs/superpowers/specs/2026-12-22-unified-companion-app-design.md).

## Who owns what

- **Codex:** character views, gear comparison, item and recipe adapters, companion import mapping.
- **Clyde:** atlas, `shared/`, Firestore rules, hosting, atlas import.
- **Both review:** changes to `shared/`, stable IDs and the import mapping.

## How saving works

Every change is a patch, whether it comes from a tap, a pasted reply or an import. `shared/src/merge.ts` decides what happens, and `app/src/save.ts` is the only code that writes. Do not add a second way to save.

- A missing fact is unknown. A `null` value is known to be empty. Keep them apart.
- Completing a quest, having it in the log and planning it are separate facts. One never sets another.
- Use the game's quest ID. Use `legacy:<name>` only until the ID is confirmed.

## Commands

- `npm ci`: install. Needs Node 24 or later and Java 21 or later.
- `npm run local`: run the app with test characters at http://127.0.0.1:5180
- `npm run build`: check types and build
- `npm test`: logic tests
- `npm run test:rules`: access rule, saving and backup tests
- `npm run test:e2e`: browser tests with two players. Needs Google Chrome.

- `npm run deploy -- rules` or `npm run deploy -- app`: put the access rules or the app online, with Ian's approval. Needs a clean checkout and Ian's Firebase sign-in. Deploy new rules before an app that depends on them.

`test:rules`, `test:e2e` and `npm run local` share the same ports, so run one at a time.
`firebase-tools` stays on version 15 because version 16 needs Java 25.
