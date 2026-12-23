# Release 1 slice review

Reviewed `4256053ddf258432f238702df96ed3c861822ac2` on `release-1-slice` against the [unified companion app design](../superpowers/specs/2026-12-22-unified-companion-app-design.md). The review covers `shared/`, `firebase/firestore.rules`, `app/src/save.ts`, and `tools/legacy.ts`, with related callers and tests where they affect the result.

Resolve the two P1 findings before treating this slice as proof that reviewed updates and their history can be trusted.

## Findings

### [P1] Preserve the approved comparison across reconnect and retry

The transaction checks whether the stored state still matches the player's approved preview, but only when it receives that preview. The queue persists the patch and drops the preview when flushing after reconnect, after reload, or on Retry. A previously approved **Use new** choice carries a `settled` flag that bypasses the normal timestamp comparison. If another session changes the same fact while the patch is pending, reconnect can overwrite that intervening value without asking the player to review it. Queue tests exercise reconnect without an approved preview. [Transaction check](../../app/src/save.ts#L34) · [Queue persistence and retry](../../app/src/queue.ts#L38) · [Conflict resolution](../../shared/src/merge.ts#L46) · [Reconnect test](../../app/src/queue.test.ts#L20)

Persist the approved comparison with the queue item and check it on every attempt. Tie conflict choices to the facts displayed for that decision. If a fact changes, return the original patch for a fresh review. Keep the observation time separate from the time the player chose a value.

### [P1] Enforce the fact schema and matching history at the write boundary

The rules verify membership, revision increments, and the presence of a new history record. Inside the documents, `facts` only needs to be a map under the entry-count limit, and `changes` only needs to be a list under its limit. The rules never validate individual fact fields and timestamps, or check that history entries describe the accepted fact changes. The future-time check only covers the summary on the history document. An authorized save can therefore leave state and history inconsistent or store malformed facts that the character and history views assume are valid. The design's [newest-wins exception](../superpowers/specs/2026-12-22-unified-companion-app-design.md#access) leaves merge ordering to the app while explicitly requiring schema and history integrity at the rules boundary. [State rule](../../firebase/firestore.rules#L35) · [History rule](../../firebase/firestore.rules#L68) · [Rules coverage](../../firebase/test/rules.test.ts#L118)

Enforce the supported key and value shapes, observation times, and correspondence between each changed fact and its immutable history entry. If the current document shape prevents these checks in rules, revise it so the boundary can validate each changed record. Keep runtime schema validation on the common save path as well. Pasted inputs are validated, but the transaction consumes typed patches and the queue reloads JSON with a type assertion. Add emulator coverage for nested validation and for rejecting history that disagrees with the stored changes. [Shared validator](../../shared/src/validate.ts#L57) · [Save entry point](../../app/src/save.ts#L19) · [Queue hydration](../../app/src/queue.ts#L29)

### [P2] Retain route progress from the old Steezi export

The old page saves checked route stages as stable IDs in `soloSteps`. The importer reports that field as unknown and emits no route facts even though the shared schema already supports `goals/route.<id>`. A player can apply the import successfully and lose their saved checklist progress. Map explicit checked IDs to route facts and leave missing entries alone unless the exporter establishes an explicit uncheck. Add a fixture with saved route progress and verify that importing it again is a no-op. [Browser save format](../../companion/steezi.html#L413) · [Route controls](../../companion/steezi.html#L1390) · [Import mapping](../../tools/legacy.ts#L51) · [Route schema](../../shared/src/validate.ts#L40)

### [P2] Resolve quest IDs using the step as well as the title

The importer flattens the profile log and uses only the quest title to look up an ID. The seed's title map keeps only one value per exact title, and the fallback slug also collapses duplicate names. The current inputs already show the mismatch in the other direction. Steezi's profile records **The People's Militia** with Pillager and Looter objectives, and the catalog labels its ID 13 entry **The People's Militia, part two**. The exact-title lookup leaves the profile entry under a separate legacy key, so the catalog and imported log cannot refer to it by the same ID. Use verified aliases or step identifiers with zone and objectives where available. Keep ambiguous steps unresolved with distinct stable keys and expose them for owner review. [Profile mapping](../../tools/legacy.ts#L34) · [Seed lookup](../../fixtures/seed.ts#L18) · [Profile entry](../../companion/characters/steezi/profile.js#L192) · [Catalog entry](../../data/game/quests.json#L33)

### [P2] Preserve undo provenance when a fact becomes unknown

Undoing an update that introduced a fact deletes the fact, as required to restore the unknown state. That deletion also removes the update ID `undoPatch` uses to identify the last change. History offers **Undo** for the new undo entry, but the action reports that the deleted fact changed again even when nothing has touched it. Preserve enough deletion provenance to undo that entry safely while keeping unknown distinct from explicitly empty. Cover an introduced fact, its removal by Undo, and a subsequent Undo with and without an intervening edit. [Provenance check](../../shared/src/undo.ts#L8) · [Fact removal](../../shared/src/merge.ts#L65) · [History action](../../app/src/views/updates.ts#L83)

## Later scope

- The addon tie-break in `merge` is directional. For equal or unclear times, an incoming addon game fact wins, but an existing addon fact produces a conflict when the player observation arrives second. Before phase two, make both orders keep the addon value for game facts and retain timestamp precedence when the times differ. [Design merge table](../superpowers/specs/2026-12-22-unified-companion-app-design.md#how-an-update-works) · [Merge decision](../../shared/src/merge.ts#L46)
- The design allows both players to edit pair planning notes. This slice makes all pair documents read-only. Pair note editing is outside the listed release 1 acceptance cases. [Pair notes design](../superpowers/specs/2026-12-22-unified-companion-app-design.md#quests) · [Pair rules](../../firebase/firestore.rules#L23)

## Verification

- `npm ci` and `npm run build` passed. Vite reported a bundle size warning.
- `npm test` passed all 49 unit tests.
- `npm run test:rules` passed all 25 rules, save, and backup tests on the local emulator with Java 21.
- `npm run test:e2e` passed all 20 desktop and phone Chrome tests against the local emulator.
- Dependency-free checks confirmed that queue reload drops the preview, `soloSteps` is reported as unknown, Undo skips a fact removed by the prior Undo, and addon tie handling depends on arrival order. The rules finding is based on source and test review.
