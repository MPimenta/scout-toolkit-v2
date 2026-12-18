# Assessment of the `atividades-*` skills (before first use)

Assessed on 2026-11-27 from the maintainer's synced skills: `atividades-classificar`, `atividades-riscos-qualidade`, `atividades-escutismo`. Each is a single short SKILL.md.

## What they are good for

- A clear list of formats (8) and focuses (10) that **matches the app's reference data** (`activity-format-focus`).
- Sound rules of thumb: objectives depend on the age group, challenges are cross-division, every activity has at least one objective, risks must be specific, not generic.
- The risk skill names the right concerns (two adults, touch, blindfolds, exclusion, humiliation, competition pressure, privacy and images) and asks for concrete mitigation actions with a reference to the division's age.
- A usable quality checklist and terminology (Escoteiro; Dirigentes 21+).

## What does not fit a review of existing activities

1. **They are built to create rows in the Google Sheet** (`atividades_v2`, 943 activities, columns B to AP, MAP formulas). The app has about 1,080 activities in a database. The column letters and sheet notes are noise for the agent and some are stale.
2. **`atividades-escutismo` is an orchestrator for the sheet workflow** (new sources, PDF flow, copying rules, "answer only with result or blocker"). Only its terminology and permanent rules are useful. It should not be used as is.
3. **Challenges are computed, not judged.** The skill says the challenge column is a formula (strict: every required objective is in the activity; relaxed: at least 50% coverage). The model should not "decide" challenges. A code check should compare the stored challenge links with the derived ones, and the model should only judge the objectives that drive them.
4. **A stale open decision.** The skill says the v1.0 and v1.1 differences (VAL-G, CC-H, CC-I, CC-M, CR-N) await a decision. The app already uses v1.1 (`desafio-integration`). The skill text must be updated so the reviewer never reopens it.
5. **The objectives rule is too thin for review.** "Choose objectives the activity really exercises" has no threshold, no maximum, no age-fit rule and no way to say "this objective is a stretch". The reviewer must be given the objective texts and the age-group table from the database, and a rule such as: propose removal only when the activity text gives no support, propose an addition only when the activity clearly exercises it.
6. **The risk skill has no scale.** The app stores five levels (low, low-medium, medium, medium-high, high) for physical and psychological risk. The skill gives no criteria for assigning a level, no examples of a good and a bad mitigation, and no rule about generic text repeated across activities.
7. **The AEP youth-protection policy and code of conduct are referenced but not included.** The reviewer cannot check against text it does not have. The relevant extract has to be supplied (and its source recorded) before the risk review can be trusted.
8. **No output contract.** There is no severity, confidence, schema, or instruction to stay silent when nothing is wrong. Without that, a model reviewer tends to suggest changes to everything and swamps the admin with false positives.
9. **Focus rule 3 depends on a table (`analise!U:V`) that is not in the skill**, and the skill itself says Bem-estar físico is inflated by the objective 5F and needs manual review. Format and focus checks are therefore out of scope for phase 1 (the app already enforces their validity); they can be added once the mapping is available.
10. **ODS review is not asked for in phase 1.** The risk skill also covers ODS and behaviours; those stay out of phase 1 and can be added as a dimension later.

## Update: policy sources obtained (2026-11-27)

The maintainer supplied the three public documents; point 7 is now a matter of building the knowledge pack rather than finding the text. What they contain:

- **Child and Youth Protection Policy** (v1.0, 2017-06-06, 2 pages): responsibilities, reporting, alcohol, tobacco and drugs, bullying.
- **Code of Conduct** (v1.1, 2017-12-07, 7 pages): never alone with a child, no initiation rituals or "praxes", careful physical contact in games (leaders joining games are a named risk), privacy and hygiene, night-time separation of adults and children, minimum two adults in every activity (ratios follow the Youth Programme regulation), no corporal or humiliating punishment, photos and communication.
- **Youth Programme regulation** (2023, 47 pages): division structure, minimum sizes and adult ratios per division, activity rules, and Annex 1 (educational goals and objectives per age group) and Annex 2 (methodology per division).

The skills' risk concerns map directly onto the Code of Conduct (touch, exclusion, humiliation, privacy and images). What the skills lack, and the pack must add, is *when each rule applies*: tags on the activity features that trigger it.

## Decisions for phase 1

- Create copies in `agents/skills/`, rewritten for review: an `objectives-review` skill, a `risk-review` skill, and a short shared terminology note. Remove sheet specifics and stale notes.
- Compute challenge consistency in code.
- Add a strict output schema with severity, confidence and a "no change" result.
- Ask the maintainer for the AEP policy extract and 5 to 10 examples of good and bad objective and risk entries before the pilot.
- **No run before the maintainer approves the adapted skills** (task 2.5).
