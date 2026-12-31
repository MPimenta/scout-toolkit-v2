# Key product decisions

Decisions already taken. Each line points to where it is recorded. Do not reverse one without the maintainer; propose the change as an OpenSpec change instead.

| # | Decision | Recorded in |
|---|---|---|
| 1 | The product is called **Kit de Atividades** (*Activity Kit*, *Kit d'activités*). Do not rename it or rewrite its Portuguese copy without asking. | `openspec/config.yaml`, `docs/translation-glossary.md` |
| 2 | Sign-in is **eAEP (Orgo) OAuth only**. Google sign-in was removed. | commit `b283fa9`, `src/lib/auth/orgo-provider.ts` |
| 3 | Admins are promoted from the `ADMIN_EMAILS` list on their next sign-in; admins can "view as member" without losing the role. | `src/lib/auth/roles.ts`, spec `admin-access` |
| 4 | **Portuguese is the default.** English and French translate the interface only (cookie switch, no URL prefix); catalogue text stays Portuguese. | `CLAUDE.md`, spec `locale`, `docs/translation-glossary.md` |
| 5 | The **curated reference spreadsheet** was the definitive source for the catalogue and its reference values, loaded as a snapshot with a report of what did not match. Superseded for activities by #17. | spec `reference-sheet-sync`, spec `catalogue-reference-values` |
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
| 17 | **The Preview database is the catalogue's source of truth** from December 2026; the activities sheet is archived. Reviewed edits ship as change sets in `catalogue/changes/`, applied to Preview only by the "Catalogue apply" workflow. **Dirigentes** carry no objectives or *desafios*: the Matriz has none for adults, so that division is a judgement on the activity alone. (maintainer, 2026-12-19) | `catalogue/README.md`, `src/lib/catalogue/change-set.ts` |
| 18 | **Each desafio link says how the activity serves the desafio**: a match type saying how far the link goes (*completa*, *parcial – uma sessão*, *parcial – uma parte*, *pelos objetivos*) and a note explaining it: what the activity does, how the desafio reaches the same objectives, what they share and what is still missing. Every activity links to the desafios whose objectives it covers at least by half; all links show in one list, strongest first, never split into tiers. Notes never claim the desafio is done unless the type is *completa*. (maintainer, 2026-12-20) | `drizzle/schema/activities.ts` (`activity_challenges`), `catalogue/README.md` |
| 19 | **Activity images are AEP brand placeholders, not borrowed or generated art**, out of respect for artists. An activity without its own image shows one of six brand placeholders (`public/activity-placeholders/`), picked from its id, so new activities get one too; an image an admin or an artist uploads replaces it. The earlier illustrations and image links are kept in `backup/activity-illustrations/`, not served. The "Sobre" page says why and invites artists, big and small, to contribute their own interpretations. (maintainer, 2026-12-20) | `src/lib/activities/placeholder-image.ts`, `catalogue/changes/2026-12-20-placeholder-images.json` |

Add a line here when a new product decision is taken, with the place it is recorded.
