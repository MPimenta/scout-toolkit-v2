## Context

`src/lib/review/rules.ts` already has `challengeCoverage(challenge, goalCodesByDivision)` returning a ratio, and `checkChallengeConsistency` uses it with two cut-offs (equal to 1 and under 0.5). The activity detail route (`src/app/api/activities/[id]/route.ts`) returns linked challenges without any coverage, and `ChallengeList` renders them. The reference sheet (column T) uses a strict rule and falls back to a relaxed one (best coverage, at least half) when nothing is strict, which is why partial links exist in the catalogue today. The maintainer decided that a partial match counts: the activity contributes to the challenge without fulfilling it.

## Goals / Non-Goals

**Goals:**
- One definition of coverage used by the review and the activity page.
- Partial coverage visible to readers and to reviewers, and a partial link treated as valid.
- The review suggests partial links in the same cases the sheet already links them, so the two agree.
- Existing proposals can get the new suggestions without a model call.

**Non-Goals:**
- Catalogue filters (they follow the stored links), the sheet formula, and the v1.0/v1.1 differences in the Matriz.

## Decisions

### One pure function, counts instead of a ratio
`src/lib/challenges/coverage.ts` exports `challengeCoverage(requiredCodes, linkedCodes)` returning `{ required, covered, missing, band }`. Counts are needed for the label and for the reason text. The 50 % threshold is kept so the "low" band equals today's "remove" rule. `rules.ts` imports it and its old ratio function is removed.

### Coverage is computed, not stored
It depends on the activity's objectives and the matrix, both of which change. A stored value would go stale. The detail route computes it for the handful of linked challenges from `challenge_goals` and the activity's `activity_educational_goals`.

### Partial suggestions follow the sheet's relaxed rule
Suggesting every partial would bury reviewers (many unlinked challenges are half covered). The rule per division: if any challenge is complete, suggest only complete ones that are not linked; otherwise suggest the not-linked challenges with the best partial coverage (ties all included, at least half). That is the sheet's rule, so a first run should mostly confirm links the catalogue already has. Confidence is high for complete and medium for partial, and the reason says "cumpre" or "contribui" and names the missing objectives. Findings stay kind `add` with dimension `challenges`, so accepting uses the existing apply path (`apply.ts`) unchanged.

### Linked and partial gives no finding
It is a valid link now. The activity page carries the label, so the information is not lost, and the review is not made noisier.

### Refresh of existing proposals is append-only
`POST /api/admin/review/refresh` (under the existing `activity-review` prefix and the same access check) loads the activities that have a proposal, runs the rule checks, keeps challenge findings, and inserts those not already on the proposal (matched on dimension, kind, target, division and source, **whatever the status of the existing finding**, so a rejected suggestion is not raised again). It never updates or deletes a finding. If a proposal gains a pending finding it returns to `pending` (a `decided` or `no_change` proposal becomes work again); a `failed` proposal keeps its status. It is deterministic and costs nothing, and processes in chunks of 100 activities.

### What happens to the activities already reviewed
Nothing changes by itself. Their proposals, findings and decisions stay exactly as stored, and the activity-page label works for them at once because it is derived. New challenge suggestions reach their proposals only when an admin runs the refresh, and only the ones that proposal lacks. A first batch imported from a file (`first-batch-review.json`) is covered the same way.

## Risks / Trade-offs

- **Reopening decided proposals can surprise people** → the refresh reports how many it reopened, and only adds findings the reviewer has not already seen or decided.
- **Medium-confidence suggestions may be rejected often** → that is useful signal; decisions feed the reviewers' lessons. The cap by "best coverage only" keeps volume low.
- **Dirigentes use the Clã's objectives** → handled by the existing `effectiveAgeGroup`, covered by a test.
- **App and sheet could drift again** → the rule here mirrors the sheet's; a change to one should change the other (noted in `docs/architecture.md`).

## Migration Plan

No data migration. Ship the code; run "Atualizar verificações automáticas" once on Preview after deploy to add the findings to the proposals that exist.

## Open Questions

- Closed: a partial match counts (maintainer, 2026-11-28).
- The pending v1.0/v1.1 differences for VAL-G, CC-H, CC-I, CC-M and CR-N still change which objectives a challenge requires, and so its band.
