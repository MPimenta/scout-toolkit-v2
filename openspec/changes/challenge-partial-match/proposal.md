## Why

A challenge (desafio) is linked to an activity through the objectives it needs. Today the rule that checks those links only reacts to a **complete** match (every objective the challenge needs is on the activity) or a **poor** one (under half). A partial match (half or more, but not all) is invisible: the review says nothing, and the activity page shows a linked challenge as if it were fully covered. The maintainer has decided that a partial match **counts**: an activity can contribute to a challenge without completing it. The app should say which one it is, and the review should treat both as valid links with different confidence.

## What Changes

- Add one shared, pure way to measure how much of a challenge an activity covers: objectives required, objectives covered, and which are missing. Three bands: **complete** (activity fulfils the challenge), **partial** (at least half covered, something missing: the activity contributes) and **low** (under half: does not count).
- The activity page shows each linked challenge with its band. A partial one carries a text label ("Parcial: 2 de 3 objetivos") and lists the missing objectives. Complete ones look as they do today.
- The review rules use the bands. Not linked and complete: suggest adding, high confidence, "cumpre". Not linked and partial: suggest adding, medium confidence, "contribui", naming the missing objectives, but only for the best partial coverage and only when the activity has no complete challenge in that division (the same relaxed rule the reference sheet uses). Linked and partial: valid, no finding. Linked and low: suggest removing, as today.
- Already reviewed activities keep their proposals and findings unchanged. An admin action, **"Atualizar verificações automáticas"**, adds the new challenge suggestions to existing proposals (append-only, idempotent, no model call). A proposal that gains a pending suggestion becomes pending again.

## Capabilities

### New Capabilities
- `challenge-coverage`: how challenge coverage is measured, how the activity page shows it, how the automatic review checks suggest complete and partial links, and how existing proposals get the new suggestions.

### Modified Capabilities
<!-- None: `activity-review-agent` and `activity-review-proposals` are still a change in progress and have not been synced to `openspec/specs/`. -->

## Impact

- Code: `src/lib/review/rules.ts` (uses the shared function), new `src/lib/challenges/coverage.ts`, `src/app/api/activities/[id]/route.ts` (adds coverage to each challenge), `src/components/features/activities/ActivityDetailSections.tsx`, a new admin route and button under the review area, and `src/lib/review/apply.ts` is unchanged (adding a link is already supported).
- Data: no schema change, no migration. Coverage is derived from existing links.
- Strings: new keys in `pt.json`, `en.json` and `fr.json`.
- Not in scope: the catalogue's challenge filter (it already follows the stored links, so partial links are included), the sheet formula, and the pending v1.0/v1.1 differences in the Matriz (VAL-G, CC-H, CC-I, CC-M, CR-N).
