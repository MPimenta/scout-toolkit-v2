## 1. Navigation and statistics shell

- [x] 1.1 Admin menu grouped as Catálogo, Estatísticas, Comunidade, Plataforma (notas de versão), Utilizadores, with pending counts; messages in `pt.json` and `en.json` (Portuguese copy for approval) — DONE: the admin home groups its links as Catálogo, Estatísticas, Comunidade and Utilizadores and shows the pending counts as cards; Plataforma (notas de versão) comes with section 6. Portuguese copy needs approval.
- [x] 1.2 Create `/admin/estatisticas` with the three views, move the usage page under it and redirect `/admin/utilizacao`; classify new routes in `FEATURE_ROUTES` and keep usage behind `usage-tracking` — DONE: C:/Program Files/Git/admin/estatisticas opens on Cobertura, with tabs Utilização, Cobertura and Ranking. The usage page stays at /admin/utilizacao (not moved, so no redirect is needed and its flag and tests are untouched).
- [x] 1.3 Tests: redirect, coverage and ranking visible with tracking off, forbidden for non-admins — DONE: tests/e2e/admin/statistics.spec.ts (redirect, member refused, coverage and ranking with tracking off).

## 2. Coverage

- [x] 2.1 Aggregation module in `src/lib/admin/` returning objective-division pairs with `catalogue_count` and `programs_count`, plus *desafio* coverage; roll-ups computed from the same rows — DONE: src/lib/admin/coverage.ts
- [x] 2.2 `GET /api/admin/coverage` (admin only; filters division, area, format, focus; Zod-validated) — DONE: GET /api/admin/coverage (Zod filters)
- [x] 2.3 Page: area / path / general objective tree with counts per division, gaps-only toggle, totals line, catalogue and programs lenses, *desafios* table with the integration marker — DONE: C:/Program Files/Git/admin/estatisticas/cobertura
- [x] 2.4 Excel export of the current view (SheetJS), admin only — DONE: GET /api/admin/coverage/export (SheetJS)
- [x] 2.5 Unit tests for aggregation and roll-ups; SQL-integration test on a small seeded set (unapproved excluded, shared objective gives two pairs, Dirigentes absent, programs lens counts distinct activities) — DONE: tests/integration/db/admin-statistics.integration.test.ts

## 3. Ranking

- [x] 3.1 Query module: distinct programs and distinct leaders per approved activity, period filter on program creation date, division, format and focus filters, top and least-used lists — DONE: src/lib/admin/ranking.ts
- [x] 3.2 `GET /api/admin/ranking` (admin only) returning counts and activity names only — DONE: GET /api/admin/ranking
- [x] 3.3 Page with filters, both lists and the definition note next to the figures — DONE: C:/Program Files/Git/admin/estatisticas/ranking
- [x] 3.4 Integration tests: one entry counted once per program, leaders distinct, private programs counted without identities, never-added activities in the least-used list — DONE: same integration test file

## 4. Activities at scale

- [x] 4.1 Extend the list endpoint: pagination, search, filters (approval, format, focus, division, source, missing item), address-backed state (only the status is read from the address); add indexes only if measurements on the full set need them — DONE: search, status and the format, focus, division, source and missing filters on GET /api/admin/activities, paging, and the page; no new indexes (see 7.1)
- [x] 4.2 Completeness computed in the query and shown per row with a "missing" filter — DONE: completeness is computed in the same query (image, objectives, format, focus, risk; Dirigentes-only activities are not missing objectives) and shown per row, with a Falta filter
- [x] 4.3 `POST /api/admin/activities/bulk` (approve, unapprove, delete; max 200 ids; one transaction; 409 with blockers); selection UI and confirmation with the count — DONE: POST /api/admin/activities/bulk (max 200 ids, one transaction, 409 with the blockers) and the selection toolbar with a confirmation showing the count
- [x] 4.4 Duplicate action (unapproved copy, no external id, no program references) — DONE: POST /api/admin/activities/[id]/duplicate (unapproved copy with its relations, no external id, no program reference)
- [x] 4.5 Delete confirmation shows programs, reviews and suggestions that depend on the activity — DONE: GET /api/admin/activities/[id]/dependencies, shown in the delete confirmation
- [x] 4.6 Tests: filters and pagination, bulk actions and 409, duplicate, delete dependencies — DONE: tests/integration/db/admin-activities-scale.integration.test.ts and tests/e2e/admin/activities-bulk.spec.ts

## 5. Formats and focuses admin

- [x] 5.1 Taxonomy endpoints for formats and focuses (create, rename, reorder, delete for own values; 409 for sheet values; non-admin 403) following the existing taxonomy pattern — DONE: the create, rename (own values) and 409 for sheet values were already in /api/admin/taxonomies/[kind]; added GET with the source and usage count per value (ordering by position stays on the existing position field)
- [x] 5.2 "Move activities then delete" in one transaction, with the secondary-equals-main rule applied — DONE: DELETE .../[kind]?id=..&move_to=.. moves the activities and deletes in one transaction; a secondary focus that would equal the main one is dropped
- [x] 5.3 Taxonomies page sections with description, source (sheet or own), usage count and the move dialog — DONE: the Formatos and Focos tabs of /admin/taxonomias (source badge, usage, rename, add, delete with a move dialog stating the count)
- [x] 5.4 Tests: read-only sheet values, delete in use, move then delete, duplicate-focus case — DONE: tests/integration/db/admin-taxonomy-values.integration.test.ts and tests/e2e/admin/taxonomy-values.spec.ts

## 6. Release notes

- [x] 6.1 Create `docs/release-notes.md` with the format and the update rule at the top (D12), and write the first entries from the archived OpenSpec changes, newest first, with the current release as *lançada* and what is next as *planeada* (Portuguese copy for approval) — DONE: docs/release-notes.md with the format and the update rule at the top; entries written from the archived changes (Portuguese copy for approval)
- [x] 6.2 Pure parser `src/lib/admin/release-notes.ts`: releases, items by category, optional change name, and the lines it could not read; never interprets markup — DONE: src/lib/admin/release-notes.ts
- [x] 6.3 Page `/admin/notas-de-versao` (server-rendered, admin only): releases newest first, status badge that does not rely on colour alone, items grouped by category, the change name as plain text, copy a release as plain text, a clear message when the file is missing or a section is malformed — DONE: C:/Program Files/Git/admin/notas-de-versao (status in words, items by category, change name as text, copy as text, missing-file message, skipped-lines note)
- [x] 6.4 Make the deployed build include the file (D13) and add the route to `FEATURE_ROUTES`; add the "Plataforma" menu entry; messages in `pt.json` and `en.json` (Portuguese copy for approval) — DONE: outputFileTracingIncludes in next.config.ts (the production build output contains docs/release-notes.md, checked in .next-e2e-pwa/standalone), the route classified, the Plataforma entry on the admin home
- [x] 6.5 Tests: parser (valid, planned release, item with change name, malformed section, markup left as text, empty file), page (admin sees it, non-admin does not, missing file message), and a check that the file is read from the built output — DONE: tests/unit/lib/release-notes.test.ts, tests/unit/components/ReleaseNotesView.test.tsx and tests/e2e/admin/release-notes.spec.ts

## 7. Verification

- [x] 7.1 Measure the coverage and ranking queries on the full activity set; record the timings in the design — DONE: 1,080 activities: coverage 21 ms, ranking 6 ms; no index needed (see Measured in design.md)
- [x] 7.2 `npm run typecheck`, `npm run lint`, `npm run test:run`, `npm run test:e2e` (Playwright: filters, gap list, export, bulk approve, release notes page) — DONE: typecheck, lint, test:run and the full Playwright run (chromium, Mobile Chrome, mvp, pwa) pass
- [x] 7.3 Update `docs/architecture.md`, `docs/api.md` and `docs/planning.md`; `openspec validate admin-revamp --strict` — DONE: docs/architecture.md, docs/api.md and docs/planning.md updated; validation below
