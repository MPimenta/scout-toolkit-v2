# Kit de Atividades (scout-toolkit-v2)

Platform for Escoteiros de Portugal leaders to browse activities, build programs, and manage content. Keep the product name; do not rewrite Portuguese copy.

This file is self-contained: you do not need any other repository to work here. Business context lives in [`docs/context/`](docs/context/README.md); open only the file your task needs.

## What the Kit is for

- **Who it serves:** volunteer adult leaders (*dirigentes*) of the Associação dos Escoteiros de Portugal (AEP), a plural, non-religious scout association, member of WOSM. Often on a phone, with little time. Admins (a small team) curate the catalogue; guests can browse.
- **Problem:** leaders plan activities from memory and scattered files, without knowing whether an activity suits the age group, which educational objectives it serves, or what its risks are.
- **What it does:** one reviewed activity catalogue linked to the AEP youth programme (PPJ); a programme builder; export to Excel/PDF or an eAEP event; ratings, proposals and suggestions that admins approve.
- Context: [`aep-and-users.md`](docs/context/aep-and-users.md) · decisions already taken: [`decisions.md`](docs/context/decisions.md).

## Scouting domain in brief

- Age groups are **divisões** (never *secções*): **Alcateia** (Lobitos, 6/7–10½), **Tribo de Escoteiros** (Escoteiros, 10½–14), **Tribo de Exploradores** (Exploradores, 14–17), **Clã** (Caminheiros, 17–21), plus adult **Dirigentes**. App codes: `cub_scouts`, `scouts`, `adventurers`, `rovers`, `leaders`. Details: [`divisions-and-ages.md`](docs/context/divisions-and-ages.md).
- Activities link to the **PPJ**: 6 development areas, educational objectives (general and per division), and *desafios* of 7 types, from the *Matriz de Progresso Pessoal*. Never invent objectives, *desafios* or codes. Details: [`programme-ppj.md`](docs/context/programme-ppj.md).
- Local unit is the **Grupo** (not *Agrupamento*). Members' system is **eAEP**, on the **Orgo** platform. Words: [`glossary.md`](docs/context/glossary.md).
- The CNE (Catholic scouts) is a different association with different words (*escuteiros*, *Pioneiros*, *agrupamento*). Never mix them into AEP text.

## Language rules

- Always **escoteiro(s)**, **escotista**, **escotismo**, **Método Escotista**. Never *escuteiro*, *escutista*, *escutismo* (CNE forms; only when quoting the CNE).
- Everything users read is **European Portuguese** (PT-PT, not Brazilian). Code, comments, specs and these docs are in English.
- Say **progresso pessoal**, never *progressão pessoal*.

## Safety and safeguarding

The users plan activities for children from 6. Read [`safety-and-safeguarding.md`](docs/context/safety-and-safeguarding.md) before touching activity content, risks, the reviewer, images or personal data. In short: no real safeguarding cases or young people's data anywhere in the repo; the assisted reviewer only proposes; risks name a concrete situation and mitigations say who does what.

For deeper AEP policy questions (regulations, PPJ, governance), ask the maintainer, who can consult the AEP agents (Akela) in his Life Hub. Do not guess an official rule: mark it **(confirm)**.

## Stack

- Next.js 15.5 (App Router, Turbopack), React 19, TypeScript (strict), Tailwind + shadcn/ui
- Auth.js v5 with eAEP/Orgo OAuth (`src/lib/auth/orgo-provider.ts`); roles in `src/lib/auth/roles.ts`, admin "view as member" in `src/lib/auth/view-as*.ts`
- PostgreSQL + Drizzle (`drizzle/schema`, seeds in `drizzle/seeds`); the AEP's PostgreSQL server on Azure for Preview/Production (App Service)
- TanStack Query for client data fetching (`src/hooks/queries`, `src/hooks/mutations`)
- Zod for all input validation; Azure Blob Storage for images; SheetJS for Excel, Playwright for PDF
- Vitest (unit + integration), Playwright (E2E)

## Commands

- `npm run dev` – dev server
- `npm run lint` – ESLint
- `npm run test:run` – Vitest once (`npm test` is watch mode)
- `npm run test:e2e` – Playwright
- `npm run db:start` – local Postgres via docker-compose
- `npm run typecheck` – `tsc --noEmit` over app and tests
- `npm run db:generate | db:push | db:migrate | db:seed` – **ask before running any of these**

Schema changes ship as committed migrations: edit `drizzle/schema`, `npm run db:generate`, review the SQL, commit it. Deploys apply them with `drizzle-kit migrate` (`scripts/ensure-hosted-db.mjs`), never `push --force`. `db:push` is only for local throwaway databases.

Playwright uses its own database (`scout_toolkit_e2e`) and port (3200); it never touches `scout_toolkit_dev`.

## Conventions

- UI defaults to Portuguese. English and French are chrome only (labels, dates, number formats, export headings), chosen from the language menu in the header (cookie, no URL prefix, behind the `english-locale` flag). Strings live in `src/messages/pt.json`, `en.json` and `fr.json`; update all three (`messages-parity.test.ts` checks keys and placeholders). Wording follows `docs/translation-glossary.md`. Never hard-code visible text in a component: use `t()`, and `src/lib/locale/format.ts` for dates and numbers.
- Catalogue and user-generated content are stored as plain Portuguese `text` columns and shown as authored; only the UI chrome is translated.
- Shared types go in `src/types/`; avoid `any` (use `unknown` + type guards in `src/types/guards.ts`).
- Errors: use `src/lib/errors/` (API handler, logger, messages). User-facing error messages are in Portuguese. No stray `console.log`.
- Brand colours come only from CSS variables in `src/app/globals.css`; do not invent new ones (see `docs/brand-handoff.md`). Primary buttons/links must meet WCAG 2.1 AA contrast.
- Feature flags: non-MVP features sit behind `FEATURES` (`src/lib/features.ts`). Hide UI with `useFeature(flag)`; routes are blocked in `src/middleware.ts` (Next ignores a root-level `middleware.ts` when `src/` exists, at least in dev) via `FEATURE_ROUTES`; method-specific endpoints use `featureOffResponse(flag)`. A new route must be classified or `tests/unit/lib/feature-routes-coverage.test.ts` fails.
- Naming: components PascalCase, functions camelCase, constants UPPER_SNAKE_CASE, DB tables snake_case.

## Specs and planning

- OpenSpec is the working spec for new changes: `openspec/specs/`, `openspec/changes/`, context in `openspec/config.yaml`. Use the `/opsx:*` commands (propose, explore, apply, update, sync, archive).
- `docs/planning.md` is the historical epic log and roadmap. Don't duplicate full task lists in both places.
- Node 24 LTS is pinned in `.nvmrc` (the OpenSpec CLI needs Node >= 20.19).

## Testing

- SQL-integration tests use only the local `scout_toolkit_test` DB (`test_user` / `test_password`). If it's down, `npm run test:run` must fail: never skip-to-green, and never point tests at a hosted database.
- Add tests with new work: unit tests in `tests/unit/`, API/DB tests in `tests/integration/`, critical flows in `tests/e2e/`.

## Safety

- Ask before deleting files or folders, clearing or fully rewriting a file, or bulk operations across many files.
- Ask before any command that changes database schema or data (migrate, push, seed, reset).
- If asked to "diagnose and plan", stop after the plan; only implement when asked to fix.
- Never read or print `.env.local`; use `.env.example` for variable names.

## Pull requests

- Work on a branch and open a PR; never push to `master` (Production is deployed by running `.github/workflows/deploy.yml` by hand; pull requests deploy the Preview).
- Fill in `.github/pull_request_template.md`, including the scouting impact.
- If a change makes a file in `docs/context/` wrong, update it in the same PR.
