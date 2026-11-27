## 1. Foundation

- [x] 1.1 Add the `activity-review` flag to `FEATURES` with its routes in `FEATURE_ROUTES` and a line in `docs/deployment.md`; verify `feature-routes-coverage.test.ts` passes
- [x] 1.2 Add the run, proposal and finding tables to `drizzle/schema`, generate the migration (`0009_activity_review.sql`), review the SQL and apply it locally; verify a SQL-integration test creates and reads a run with proposals and findings
- [x] 1.3 Limit access to admins, and optionally to the admins named in `REVIEWER_EMAILS`; verify with unit tests of the allow-list and an e2e that a member is refused
- [x] 1.4 Add `GET /api/admin/review/summary`, `GET /api/admin/review/proposals`, `POST /api/admin/review/runs` and `POST /api/admin/review/findings/[id]` with Zod validation and the shared response shape; verify the prompt payload test shows no user name, email or id

## 2. Rubric and knowledge

- [x] 2.1 Read the three `atividades-*` skills and assess them for review use (`skills-assessment.md`)
- [x] 2.2 Write the review rubric and the risk scale in `src/lib/review/knowledge/rubric.ts` (evidence rule, age fit, silence is an answer, confidence and severity); the rubric carries a version recorded on every run
- [x] 2.3 Write the safeguarding knowledge in `src/lib/review/knowledge/safeguarding.ts` from the Child and Youth Protection Policy (2017), the Code of Conduct (2017) and the Youth Programme regulation (2023): cited entries with the situations they apply to, each marked as quotation or explanation
- [ ] 2.4 Maintainer reads the rubric and the safeguarding entries when convenient. The first batches run without this gate by decision of the maintainer (2026-11-27); corrections go in as rubric changes and are visible in the next batch

## 3. Reviewer

- [x] 3.1 Implement the code checks as pure functions (objective not defined for the division, stored challenges against the matrix, risk level without description, description without mitigation, repeated mitigation text); verify with unit tests
- [x] 3.2 Implement the model review with one structured tool call per activity, quoted data, schema validation and one retry; verify with unit tests including an activity that tries to give orders
- [x] 3.3 Implement the feedback loop: recent accepted and rejected decisions, with the reviewer's reasons, are added to the next batch's instructions; verify with unit and integration tests
- [x] 3.4 Implement the batch: next 50 unreviewed approved activities, three at a time, token counts per run, one batch at a time, failures stored per activity; verify with an integration test using a fake model

## 4. Admin screen

- [x] 4.1 Add `/admin/revisoes` behind the flag: counters, "Review next batch" button with progress, tabs for open, decided and all proposals, proposals with findings; verify with an e2e
- [x] 4.2 Accept applies the change in the same transaction as the decision and refuses invalid results; reject takes an optional reason; verify with integration and e2e tests
- [x] 4.3 Staleness: a proposal for an activity edited after the review cannot be accepted; verify with an integration test
- [x] 4.4 Strings in `pt.json`, `en.json` and `fr.json`; verify the parity test
- [ ] 4.5 Add `/admin/revisoes` to the language walk and the layout check at 360 px and 768 px

## 5. First run

- [ ] 5.1 Maintainer sets `ANTHROPIC_API_KEY` (and optionally `REVIEW_MODEL`, `REVIEWER_EMAILS`) in the Preview app settings and in `.env.local` for local use, enables `activity-review`, and clicks "Review next batch" for the first fifty activities
- [ ] 5.2 Maintainer and the named admins work through the queue; their rejection reasons shape the following batches
- [ ] 5.3 Read the accept rate per dimension on the page after the first batch and decide whether to tighten the rubric or move on to the next fifty

## 6. Finish

- [x] 6.1 `npm run typecheck`, `npm run lint`
- [ ] 6.2 `npm run test:run` and `npm run test:e2e` pass after the last change
- [ ] 6.3 Sync the new specs, update `docs/architecture.md`, and run `openspec validate activity-review-agent --strict`
