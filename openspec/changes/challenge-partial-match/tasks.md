## 1. Coverage

- [x] 1.1 Add `src/lib/challenges/coverage.ts` with `challengeCoverage(required, linked)` returning counts, missing codes and band (complete, partial at half or more, low) — verify unit tests for 3 of 3, 2 of 3, 1 of 2, 1 of 4, a challenge with no required objectives, and the Dirigentes-use-Clã mapping
- [x] 1.2 Make `rules.ts` use it and remove the old ratio function — verify the existing review rule tests still pass

## 2. Review rules

- [x] 2.1 Suggest adding complete challenges (high confidence, "cumpre"); where a division has no complete challenge, suggest the not-linked ones with the best partial coverage (medium confidence, "contribui", missing objectives named); no finding for a linked partial; remove for a linked low as before — verify unit tests for each scenario in the spec, including ties and a division with a complete challenge
- [x] 2.2 Check that accepting a partial suggestion creates the link through `apply.ts` and shows the partial label — verify an integration test

## 3. Activity page

- [x] 3.1 Return `coverage` (required, covered, missing with code and title) for each linked challenge from the activity detail route — verify an integration test for complete and partial, in the existing response shape
- [x] 3.2 Show the partial label and the missing objectives in `ChallengeList`, with `pt.json`, `en.json` and `fr.json` strings — verify a component test for partial and complete, and the messages parity test
- [x] 3.3 Check the layout at 360 px and 768 px with a long list of missing objectives — verify with Playwright screenshots

## 4. Existing proposals

- [x] 4.1 Add the refresh in `src/lib/review/refresh.ts`: append-only, idempotent, chunks of 100, challenge findings only, no re-raise of a finding already on the proposal in any status, reopens a proposal that gains a pending finding — verify an integration test on a decided proposal (finding added, reopened, earlier decisions unchanged), a rejected suggestion (not re-raised), a repeat run (zero) and a `failed` proposal (status kept)
- [x] 4.2 Add `POST /api/admin/review/refresh` with the reviewer access check and the shared response shape, and the "Atualizar verificações automáticas" button on `/admin/revisoes` with strings in three languages — verify 401/403/200 per role and a unit test of the result message

## 5. Close

- [x] 5.1 Run typecheck, lint, the unit and integration suites and the review e2e — verify all pass
- [ ] 5.2 After deploy, run the refresh on Preview once and check one reviewed activity — verify the suggestion appears and earlier decisions are unchanged
- [x] 5.3 Sync the spec (`/opsx:sync`), note the change and the app/sheet rule match in `docs/architecture.md`, and run `openspec validate challenge-partial-match --strict` — verify it passes
