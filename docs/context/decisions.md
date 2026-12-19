# Key product decisions

Decisions already taken. Each line points to where it is recorded. Do not reverse one without the maintainer; propose the change as an OpenSpec change instead.

| # | Decision | Recorded in |
|---|---|---|
| 1 | The product is called **Kit de Atividades** (*Activity Kit*, *Kit d'activités*). Do not rename it or rewrite its Portuguese copy without asking. | `openspec/config.yaml`, `docs/translation-glossary.md` |
| 2 | Sign-in is **eAEP (Orgo) OAuth only**. Google sign-in was removed. | commit `b283fa9`, `src/lib/auth/orgo-provider.ts` |
| 3 | Admins are promoted from the `ADMIN_EMAILS` list on their next sign-in; admins can "view as member" without losing the role. | `src/lib/auth/roles.ts`, spec `admin-access` |
| 4 | **Portuguese is the default.** English and French translate the interface only (cookie switch, no URL prefix); catalogue text stays Portuguese. | `CLAUDE.md`, spec `locale`, `docs/translation-glossary.md` |
| 5 | The **curated reference spreadsheet** is the definitive source for the catalogue and its reference values; it is loaded as a snapshot, repeatably, with a report of what did not match. | spec `reference-sheet-sync`, spec `catalogue-reference-values` |
| 6 | Activities link to the AEP's **Matriz de Progresso Pessoal v1.1** (objectives per division and *desafios*), loaded as reference data. | specs `progress-matrix`, `activity-objectives`, `challenge-coverage` |
| 7 | **OpenSpec is the working spec** for new work; `docs/planning.md` is the historical epic log. Finished changes go into `docs/release-notes.md`. | `openspec/project.md`, `docs/release-notes.md` |
| 8 | **Hosting is Azure, on the AEP's infrastructure** (App Service, the AEP's PostgreSQL, Key Vault, Blob). Vercel and Neon are history. Production is provisioned but not live yet. | spec `azure-hosting`, `README.md`, change `migrate-production-to-azure` |
| 9 | Schema changes ship as **committed migrations**; deploys run `drizzle-kit migrate`, never `push --force`. | `CLAUDE.md`, `.claude/rules/database.md` |
| 10 | **Tests never touch a hosted database.** SQL tests use `scout_toolkit_test` only and fail if it is down. | `docs/testing.md` |
| 11 | Features outside the MVP stay **behind flags** until switched on. | spec `feature-flags`, `src/lib/features.ts` |
| 12 | **Programmes are private by default**; a leader chooses to make one public as a template. | `docs/security.md`, spec `public-programs` |
| 13 | The **assisted reviewer only proposes**; admins accept or reject each proposal. Its rubric and safeguarding knowledge are versioned in the repo. | spec `activity-review-agent`, `src/lib/review/knowledge/` |
| 14 | **Brand colours come only from the AEP brand** (`src/app/globals.css`); no invented tokens; WCAG 2.1 AA contrast. | `docs/brand-handoff.md`, spec `visual-system` |
| 15 | Usage statistics are **pseudonymous**, first-party, kept 13 months, with an opt-out. | `docs/security.md`, spec `usage-tracking`, `/privacy` |
| 16 | **Desafios are a reviewed list, not computed** (maintainer, 2026-12-19). An activity's *desafios* are stored as chosen values; they are no longer derived from its objectives by the sheet formula (full match, else ≥50%). The coverage bands still describe how much a linked *desafio* is covered. | `docs/reviews/2026-12-activities-ppj/README.md` |

Add a line here when a new product decision is taken, with the place it is recorded.
