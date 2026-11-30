## 1. Review the classification

- [ ] 1.1 Re-judge every activity's objective and *desafio* links with `atividades-classificar` and write the suggested changes (add, remove, wrong division) to a list in this change folder; verify the list covers every approved activity
- [ ] 1.2 Walk the list with the user, apply only the confirmed changes (ask before any bulk data change), and keep the list format for the recurring review; verify the applied changes match the confirmed list

## 2. Translation storage and read layer

- [ ] 2.1 Add `content_translations` and `showcase_activities` to `drizzle/schema`, with a unique key on entity type, entity id, field and locale; run `db:generate` and review the SQL (ask before any `db:*` command); verify the migration is committed and applies on the local database
- [ ] 2.2 Translation module in `src/lib/translations/`: source hash, status derivation (machine, reviewed, outdated), and the overlay with per-field fallback; verify unit tests for fallback, outdated, reviewed, and Portuguese skipping the query
- [ ] 2.3 Registry of translatable fields per entity (activity, goal behaviour, SDG justification, each reference table); verify a test fails if a listed column no longer exists in the schema
- [ ] 2.4 Resolve the locale on the server from the cookie and the flag; verify unit tests for cookie on/off and flag on/off
- [ ] 2.5 Apply the overlay in the activity list, detail and by-id endpoints, filter and taxonomy endpoints and program pages; include the locale in the TanStack Query keys; verify integration tests on `scout_toolkit_test` for translated, Portuguese and fallback, and that unapproved activities stay hidden
- [ ] 2.6 Search in a translated language matches translated or Portuguese text (spec `activity-browsing`); verify integration tests for the four scenarios and note timings on the full set
- [ ] 2.7 Apply the overlay to the Excel and PDF exports; verify export tests for translated, Portuguese and fallback
- [ ] 2.8 Admin API for reading and writing translations (admin only, Zod-validated, edits set `reviewed` and store the current source hash); verify API tests for 403 as member and guest, validation errors in Portuguese, and the status change

## 3. Skill and batch

- [ ] 3.1 Glossary check unit-testable function plus a script over catalogue translations (glossary from `multilingual-interface`, extended with activity and taxonomy terms); verify tests with a passing and a failing pair
- [ ] 3.2 Write `.claude/skills/atividades-traduzir` (rules from design D6, input and output format, flagging low confidence); verify a sample of five activities translates correctly by hand check against the glossary
- [ ] 3.3 `scripts/translate-catalogue.ts` with `--dry-run`, `--only`, `--limit`, `--locale`, `--export`, `--import`; verify unit tests with a stubbed translator for first run, rerun after one edit, reviewed kept, dry run and a failed field
- [ ] 3.4 Dry run on the full local catalogue and report fields, tokens and estimated cost; verify the user approves key, model and budget before any real run
- [ ] 3.5 Real run on the local database, spot-check 20 activities and all reference tables; verify the check script reports no violations and notes are recorded
- [ ] 3.6 Rerun on the Preview database after approval; verify zero failed fields and the translated catalogue renders there

## 4. Admin review

- [ ] 4.1 Coverage page `/admin/traducoes` (admin only, classified in `FEATURE_ROUTES`) with per-activity and per-table counts of reviewed, machine, outdated and missing; verify unit and Playwright tests
- [ ] 4.2 Side-by-side edit view per activity (save marks reviewed); verify a Playwright test edits a field and sees the status change
- [ ] 4.3 Showcase selection with a readiness line and the list of what is left; verify integration and Playwright tests, and that visitors see no change
- [ ] 4.4 Admin menu entry and messages in all three languages; verify the language walk from `multilingual-interface` includes the page

## 5. Wrap-up

- [ ] 5.1 Review the showcase selection to `reviewed`; verify the coverage page reports it fully ready
- [ ] 5.2 Update `CLAUDE.md` (catalogue is translated, user content is not), `docs/architecture.md`, `docs/api.md`, `docs/planning.md` and the `locale` spec via sync; verify `openspec validate catalogue-translations --strict` passes
- [ ] 5.3 `npm run typecheck`, `npm run lint`, `npm run test:run`, `npm run test:e2e`; verify all pass
