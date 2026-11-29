> **As built (2026-11-29).** The reviewer runs inside the app, not as a command-line agent: an admin starts a batch of fifty from `/admin/revisoes`, the server calls the model (`ANTHROPIC_API_KEY`, optional `REVIEW_MODEL`), and `REVIEWER_EMAILS` limits who may decide. There is no service token, no `agents/` folder, no cost cap in euros and no calibration or audit stage; a review made elsewhere can be imported as a file instead. The specs in this change describe what was built; the sections below keep the original plan for the record.

## Why

The catalogue has about 1,080 activities, each linked to educational objectives and challenges and described with physical and psychological risk, risk level and mitigation. Those links and texts were produced over time from several sources and by several hands, and nobody has checked them end to end. We want an expert reviewer that reads every activity and says where the objectives, challenges or risk assessment look wrong, so a person can approve or reject each suggestion.

This is phase 1 of four. It only covers a **one-off, full or partial review of existing activities**, with manual approval. The same reviewer is meant to be reused later, so the core is built as a reusable agent, not a throwaway script.

Planned phases (each its own change, not part of this one):

1. **`activity-review-agent` (this change):** reviewer agent, review proposals, admin screen to accept or reject, full or partial runs from the command line.
2. `activity-review-on-upload`: review each new activity after a single upload, an Excel import or a bulk ingest, so it arrives in the queue already reviewed.
3. `activity-review-comments`: a nightly pass over new reviews, replies, edit suggestions and issue reports that flags safety or mismatch signals per activity.
4. `activity-review-quality`: use the accept/reject history as a measured gold set to track rubric quality and tune it.

## What Changes

> Update 2026-11-27: the reviewer runs inside the app with one capable model and a "Review next batch" button, and learns from the reviewers' decisions. See `design.md`, "What changed from the first plan". The bullets below are the original plan.

- Add the **reviewer agent** (`agents/activity-reviewer/`, run with `npm run agent:review`), built on the Claude Agent SDK. It reviews one activity at a time and returns a structured verdict. It never writes to the catalogue; it only submits **review proposals**.
- Add a **rubric** as versioned skills in the repository (`agents/skills/`), taken from the maintainer's existing `atividades-*` skills and **adapted to the app** (the assessment is in `skills-assessment.md`). The first run is blocked until the maintainer has approved the adapted rubric.
- Build a **knowledge pack** first, with a high-capability model and your review: indexed, source-cited explanatory notes made from the AEP Child and Youth Protection Policy (2017), the Code of Conduct (2017) and the Youth Programme regulation (2023, including the educational objectives and the methodology of each division), plus the matrix data already in the app. The notes cover safeguarding rules and their triggers (touch, blindfolds, night games, being alone with a child, photos, initiation or "praxe" practices), what each objective means at each age and what really exercises it, and anchors for each of the five risk levels.
- Build a **reference set** of about 60 activities, chosen to cover age groups, formats and risk levels, each reviewed by the high-capability model with written rationales. It is used as worked examples, to calibrate and to compare models. It is not ground truth until you have spot-checked it; your accept/reject decisions on real proposals are the real labels.
- Review the catalogue with a **lower-cost model that uses the knowledge pack and the reference examples**. Before the full run it is compared with the high-capability model on the reference set, and its "no change" results are audited on a sample by the high-capability model.
- Run **deterministic checks in code before any model call**: are the stored challenge links the same as the ones derived from the activity's objectives (matrix v1.1 rule: all required objectives present, else at least half); is every linked objective valid for the activity's age groups; is a risk level set without a description or mitigation; does a mitigation repeat the same generic text on many activities. These cost nothing and give findings with source "rule".
- Use the **model** for what code cannot judge: does the activity really exercise each linked objective, which obvious objectives are missing, are the risk descriptions and levels plausible for the activity and age group, and are the mitigations concrete and consistent with the youth-protection policy.
- Store each result as a **review proposal** (new tables) holding findings with a suggested change, rationale, confidence and severity.
- Add an **admin screen** (`/admin/revisoes`) to list proposals, filter them, see the current value next to the suggestion, and **accept or reject each finding** (or the whole proposal). Accepting applies the change through the same validation as a manual admin edit and records who decided. A proposal becomes **stale** if the activity changed after the review, and cannot be accepted until it is reviewed again.
- Support **full and partial runs**: all activities, a list of ids, one age group, one format, activities not reviewed since a date, and a pilot sample of N. Runs are resumable, have a cost cap, and have a dry run that only writes a local report.
- Put the whole feature behind a new `activity-review` feature flag (off in the MVP).
- Give the agent a **scoped service token** (review routes only) so it can read activities and submit proposals from the maintainer's machine without a browser session or direct database access.

## Capabilities

### New Capabilities
- `activity-review-agent`: the runner, rubric and skills contract, deterministic checks, model review, safety restrictions, run selection, cost cap and run reports.
- `activity-review-proposals`: proposal storage, review API, the admin screen, accept/reject with audit, staleness.

### Modified Capabilities
- (none)

## Impact

- New: `agents/activity-reviewer/`, `agents/skills/` (rubric skills), a section in `docs/agents.md`, `npm run agent:review`.
- Schema: two new tables (runs and proposals; a committed migration, `db:generate` and review before applying; ask before applying).
- API: `GET/POST /api/admin/review/*` for the agent and the screen; classified in `FEATURE_ROUTES` under `activity-review` (the coverage test must pass) and accessible only to admins or the review token.
- UI: `/admin/revisoes` with strings in `pt.json`, `en.json` and `fr.json` (the review text itself is Portuguese).
- Secrets: `ANTHROPIC_API_KEY` and the review token stay in the operator's environment, never in the app bundle. The app compares the token server-side.
- Cost: each run uses model tokens; every run has a hard cost cap, and the first run is a dry-run pilot.
- Reuse: the runner, skill folder and safety rules are shared with `activity-import-agent` if that change is built.
- Security: activity text and comments are user-written, so they are quoted to the model as data, and the agent has no tools except reading the given activity and submitting a proposal.
