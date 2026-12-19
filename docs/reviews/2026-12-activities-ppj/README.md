# Activities catalogue: PPJ review of objectives and desafios (December 2026)

A full review of every activity's educational objectives (Matriz de Progresso Pessoal v1.1) and *desafios*, done so the maintainer can trust the catalogue for release. Done acting as Akela (national scout leader agent), in two independent passes. **Nothing has been written to the activities sheet, the Preview database or Production.** This folder is the record; applying it is a separate, approved step (see the end).

## Scope and source

- Source of truth for the catalogue: the Google Sheet tab `atividades` (1,084 activities, rows 2–1085, ids `ATV-0001`–`ATV-1084`), loaded by `scripts/load-baseline-activities.ts`. Read only.
- Reference: `drizzle/seeds/data/progress-matrix.json` (6 areas, 174 specific objectives, 112 *desafios*).
- Columns reviewed: P (objectives per division) and T (*desafios*, a formula). Names, descriptions, divisions and instructions were read but not changed.

## Method

1. **Pass 1** (18 batches of ~60 activities). For each activity and each of its divisions: keep an objective only if the activity, as written, really exercises it and it fits the division's age; keep or add a *desafio* only if doing the activity is a credible way to complete or contribute to it (partial matches count, as already decided), and only for the activity's own divisions. Criteria: [`criteria-pass1.md`](criteria-pass1.md).
2. **Automatic check** on every record ([`check.py`](check.py)): codes exist, each objective belongs to its division, each kept *desafio* is of the activity's division and is at least 50% covered by the final objectives (so the app's coverage bands agree), and every *desafio* the final objectives cover fully is either kept or listed as excluded with a reason. All 1,084 records pass.
3. **Pass 2** (12 slices of ~91), an independent reviewer re-reading the sheet and checking every change: transcription, each removal and addition, the draft Portuguese behaviour sentences, *desafio* calls, status and safety. Criteria: [`criteria-pass2.md`](criteria-pass2.md). Its corrections replace the pass-1 record; its verdict and issues are kept on each record (`pass2`).

## Results

| | Count |
|---|---|
| Activities reviewed (both passes) | 1,084 |
| Changed | 783 |
| Uncertain (needs the maintainer, see notes) | 293 |
| Unchanged | 8 |
| Pass 2: agreed / fixed / question | 974 / 95 / 15 |
| Objective links before → after | 7,754 → 5,080 (4,998 removed, 2,324 added) |
| *Desafio* links before → after | 1,867 → 150 (on 137 activities) |
| Fully covered *desafios* deliberately excluded | 635 |
| *Desafios* whose text matches but the Matriz mapping blocks | 27 |

What pass 2 caught and fixed: 11 activities reviewed under a neighbouring row's name (rows 631–640 and 39), a handful of "before" codes copied from the wrong row (rows 466, 509, 895, 1059, 1081, 1082), inconsistent calls between near-identical games, Portuguese wording (pre-1990 "táctica", sentences copied from another game) and missed safety notes. Final names and ids match column C and W on every row.

## What was wrong (patterns)

1. **The same objectives stamped on almost every game.** 4E.1.x / 4E.2.x ("momentos de partilha", "o seu papel na comunidade") were on most short games with no real sharing moment; 5F.3-4 ("planear o seu desenvolvimento motor") on one-off running games; 4S.x leadership on games with no leader; 3F hygiene codes on fire, pioneering and canoe activities.
2. **The column T formula invents *desafios*.** When no *desafio* is fully covered, it takes any *desafio* with at least 50% coverage, regardless of what the *desafio* asks or the activity's divisions. That attached EVAS-M (2 km run, 20 km walk, swim, cycle), CC-K (3 good deeds outside your locality), CC-D, VE-O (a full annual planning cycle) and others to warm-ups and relays, often for divisions the activity does not have.
3. **One-objective *desafios* fire on everything.** EVAS-B ("3 jogos do KIM") needs only 5F.1, so every Lobitos motor game got it. CR-N (4I.4), VA-N (3C.4), CR-D (2A.1), CR-P, TU-A behave the same way.
4. **Children's games listed for every division.** Many simple games list Exploradores, Caminheiros and Dirigentes, where no objective fits honestly (110 uncertain records say so).
5. **Technique has no objective.** Knots, Morse, compass, first aid for Escoteiros and pioneering have no matching objective in the Matriz; the review used the best honest fit and marked them uncertain.

## Decisions the maintainer needs to take

1. ~~How *desafios* are stored.~~ **Decided 2026-12-19: freeze the reviewed list.** Column T becomes plain values from `desafios_after` (the formula would have re-attached rejected *desafios* on 927 activities). The app's review tool will still suggest the excluded ones; admins reject them. Recorded in `docs/context/decisions.md` #16.
2. **Older divisions on children's games** (about 110 activities): keep them with a weak objective, or remove those divisions.
3. **5F.3-4 reading**: strict ("plans" motor development, used here) or accept it for any sustained motor game for Exploradores and above.
4. **2,324 new behaviour sentences** (`objectives_added[].behaviour_pt`), drafted in European Portuguese, need approval before they go into column Q (repo rule: no new Portuguese user-facing text without asking).
5. **Matriz mappings to confirm with the AEP** (confirm): VAL-K ("3 métodos de fazer fogo") requires 1E.3 / 3F.3-4, which fire-making activities do not exercise (13 blocked); EVAS-B fires on 5F.1 alone; CR-F and VE-K require codes of another division.
6. **15 open questions** in [`questions.md`](questions.md).

Also found in activity text (not changed here): "escuteiros", "secção", "agrupamento" or a beaver puppet in rows 423, 451, 514, 521, 530, 531, 533, 534, 738, 923. About 350 records carry a safety or Safe from Harm note (contact, blindfolds, fire, knives, water, sensitive topics and disclosures); a few need content changes before release (e.g. rows 495, 760, 772, 777, 1013, 1083).

## Files

- [`activities-review.json`](activities-review.json): one record per activity: objectives and *desafios* before/after per division, every removal and addition with its reason, draft behaviour sentences, excluded and blocked *desafios*, status, notes, and the second-pass verdict and issues.
- [`activities-review.csv`](activities-review.csv): the same, flattened for a spreadsheet (one row per activity).
- [`questions.md`](questions.md): the 15 second-pass questions.
- [`check.py`](check.py): the validator (`python3 -I check.py activities-review.json`, reads the matrix from `drizzle/seeds/data/`).

## Applying it (not done yet)

After the decisions above: write the final objectives into column P (codes with their Matriz titles), the matching behaviour lines into column Q (existing lines kept, removed objectives' lines dropped, approved new lines added), and the reviewed *desafios* into column T as values; then reload Preview with `npm run db:load-baseline` from a fresh export and spot-check. Production only through the normal release.
