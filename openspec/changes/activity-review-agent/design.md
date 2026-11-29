> **As built (2026-11-29).** The reviewer runs inside the app, not as a command-line agent: an admin starts a batch of fifty from `/admin/revisoes`, the server calls the model (`ANTHROPIC_API_KEY`, optional `REVIEW_MODEL`), and `REVIEWER_EMAILS` limits who may decide. There is no service token, no `agents/` folder, no cost cap in euros and no calibration or audit stage; a review made elsewhere can be imported as a file instead. The specs in this change describe what was built; the sections below keep the original plan for the record.

## Context

- About 1,080 activities live in PostgreSQL (private endpoint on Azure for Preview and Production). Each activity links to educational objectives (`activity_educational_goals`), challenges (`activity_challenges`) and has physical and psychological risk level, description and mitigation (`activities`). Valid objectives per age group come from `educational_goal_age_groups`; the objectives a challenge needs come from `challenge_goals`.
- The reference data (matrix v1.1) is already loaded and resolved (`progress-matrix`, `desafio-integration`).
- The maintainer's `atividades-*` skills were written for the Google Sheet workflow. `skills-assessment.md` lists what has to change for review use.
- `activity-import-agent`, `bulk-activity-ingest` and `activity-illustration-agent` are proposed but not built. There is no `agents/` folder yet. This change creates the shared shape (runner, `agents/skills/`, service token, proposals that a person approves) so the others can reuse it.
- Admin area, feature flags (`FEATURES`, `FEATURE_ROUTES`), Zod validation and the three message catalogues all apply.

## Goals / Non-Goals

**Goals:**
- Run a full or partial review of existing activities and get a queue of concrete, explainable proposals on objectives, challenges and risk assessment.
- A person decides every change. Nothing is applied automatically.
- Build the reviewer core so a later phase can call it for one new activity or a batch.
- Keep cost, privacy and prompt-injection risks under control.
- Make decisions measurable so the rubric can be tuned later.

**Non-Goals (this change):**
- Reviewing on upload, bulk ingest or after comments (phases 2 and 3).
- Reviewing format, focus, ODS, behaviours, descriptions or instructions.
- Rewriting activity text.
- Model training. "Tuning" means changing the rubric and prompts.
- Showing proposals to anyone but admins.
- A general service-token system (the ingest change owns that).

## What changed from the first plan (2026-11-27)

The maintainer chose to trust the most capable model and to start reviewing without assessing a reference set first, and wants named admins to approve in an admin page and a button to review the next batch. So: the reviewer runs **inside the app** (server side, after the response, three activities at a time) instead of as a separate command-line agent; there is **one model tier** (default the most capable Opus model, set by `REVIEW_MODEL`); the knowledge pack and rubric are written into the code (`src/lib/review/knowledge/`); the **feedback loop** puts the reviewers' recent accepted and rejected decisions, with their reasons, into the instructions of the next batch. Decisions 1, 2, 13, 14, 15 and 16 below describe the first plan and are superseded where they say otherwise. Calibration against a cheaper model, a reference set and an audit of silent results stay possible later (phase 4).

## Decisions

1. **Agent talks to the app only through an API.** The database is on a private network, and a laptop or CI cannot reach it. The agent calls `GET /api/admin/review/activities` (paged, with links and risk fields and the objective texts), `GET /api/admin/review/reference` (objectives per age group, challenges with required objectives, risk scale) and `POST /api/admin/review/proposals`. Against a local dev server the same routes work. *Alternative:* direct SQL from the agent. Rejected: needs network access to the database and bypasses validation.
2. **Auth: admin session or one review token.** The token is a long random secret held in the app settings as `REVIEW_AGENT_TOKEN` and compared in constant time, accepted on review routes only. When `activity-import-agent` or `bulk-activity-ingest` introduce a proper token table, this can move onto it. *Alternative:* wait for the ingest token system. Rejected: it would block the first review and none of it is built.
3. **Rules first, model second.** Code computes the challenges an activity should have (all required objectives present, else at least half), checks objective validity per age group, and checks risk fields for missing or repeated text. The model is only asked about meaning. This is cheaper, repeatable and keeps challenges out of the model's hands.
4. **One structured call per activity.** The prompt contains the quoted activity, the objectives valid for its age groups with their text, the risk scale and the policy extract, and the rubric skills. The result is validated with Zod and retried once. *Alternative:* separate calls per dimension. Kept as an option if the single call proves too diffuse in the pilot.
5. **Findings, not rewrites.** A finding has a dimension, kind, current value, suggested value, rationale, confidence and severity. The agent may suggest a replacement mitigation text but never touches description or instructions.
6. **Silence is an answer.** The rubric says to propose a change only when the evidence in the text is clear. "No change" is stored, so coverage is visible and a rerun can skip those activities.
7. **Proposals are separate from activities.** Two tables: `activity_review_runs` and `activity_review_proposals` (findings as validated JSON, status, activity snapshot marker, decision fields per finding). Accepting goes through the existing activity update path, so every rule that applies to a manual edit applies here. *Alternative:* a column on `activities`. Rejected: no history and no multiple runs.
8. **Staleness by marker.** The proposal keeps the activity's `updated_at` (or a content hash if the column is unreliable) at review time. If it differs when the admin opens or accepts, the proposal is stale.
9. **Admin screen** at `/admin/revisoes`, a list with filters and a detail view with a side-by-side current and suggested value per finding, a reject reason field, and bulk accept or reject for low-risk finding groups only after the pilot proves them. Strings come from the three catalogues. Layout checked at 360 px.
10. **Feature flag `activity-review`**, off in the MVP, routes in `FEATURE_ROUTES`. On for Preview when used.
11. **Skills in the repo.** `agents/skills/objectives-review/SKILL.md`, `agents/skills/risk-review/SKILL.md` and a terminology note, versioned in a front-matter field. The maintainer approves them before a run (a flag file or a field in a spec file that the runner checks).
12. **Cost control.** A price table per model, a running estimate, a hard cap, concurrency 2 by default, skip activities already in the run. A pilot of 30 to 50 activities measures real cost before the full run is chosen. The default model is configurable.
13. **Two tiers of model, with a knowledge pack in between.** A high-capability model builds, once and with your review, (a) indexed knowledge entries from the three AEP documents and the matrix, and (b) a reference set of about 60 reviewed activities with rationales. A lower-cost model then reviews the catalogue using the entries selected for each activity and a few matching reference examples. The pack is small (the policy and the code of conduct are about 4,000 words together), so the safeguarding entries can sit in a cached prompt prefix; objective notes are chosen in code by the activity's objective codes and age groups, not by embeddings. *Alternative:* the high-capability model for everything. Kept as the fallback if calibration shows the cheaper model misses too much.
14. **The reference set is not ground truth.** It is a strong model's opinion. You spot-check a sample, and your accept/reject decisions on real proposals become the labels. Explanations written by the assistant are marked as such in the pack so they are never mistaken for official AEP text.
15. **Calibrate before scaling.** The cheaper model runs over the reference set first and is compared with the strong model per dimension. After the full run, a sample of "no change" results is audited by the strong model, since silence is where a cheaper model fails without anyone noticing.
16. **Sources recorded, not copied wholesale.** `agents/knowledge/sources.json` holds each document's address, version, retrieval date and hash, and a script downloads and extracts the text when the pack is built. Current sources: Política de Proteção de Crianças e Jovens v1.0 (2017-06-06), Código de Conduta v1.1 (2017-12-07), Regulamento do Programa para Jovens (2023).
17. **Privacy.** The payload builder takes an explicit allow-list of fields from the activity. User ids, names and emails are never in it. A test checks the payload.

## Risks / Trade-offs

- **False positives swamp the admin.** Mitigated by the "silence is an answer" rule, confidence and severity, and by tuning on the pilot before the full run. The accept-rate per dimension tells where to tighten.
- **The policy extract may be incomplete.** Risk findings are only as good as the text supplied. The rubric says what it was checked against, and the maintainer owns that extract.
- **Model cost for a full run is unknown.** Measured on the pilot. The cap protects the budget.
- **Prompt injection through activity text.** Reduced by quoting as data and by giving the agent no tools beyond submitting a proposal. Tested with a malicious description.
- **A token on the server is a new secret.** Single purpose, review routes only, rotated by changing the app setting; the later ingest change can replace it.
- **Applying a suggestion changes safety information.** Each risk change is accepted by a person who sees the old and new text. No bulk accept for risk findings in this phase.
- **Skill adaptation is a judgement call.** The adapted rubric is reviewed by the maintainer before use, and the changes from the original skills are listed.

## Open Questions

- Which concrete models for building, reviewing and auditing (the cost of the build stage is measured on the first slice and reported before the rest runs)?
- Are the 2017 policy and code of conduct the current versions? The Code of Conduct refers to "the rules foreseen in the Youth Programme regulation" for the minimum number of adults, so adult ratios come from that regulation (2023).
- How many reference activities will you spot-check (suggested: 20 of 60)?
