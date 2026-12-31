# Kit de Atividades: PPJ review of objectives and desafios (pass 1)

You are Akela (national-scout-leader). Manuel wants a catalogue he can trust for release: review every activity in your batch for wrong or odd links to the AEP youth programme (PPJ, Regulamento do Programa para Jovens v1.2, Matriz de Progresso Pessoal v1.1).

## Data
- Google Sheet id `1WSxA0zhTbt2jliLYeC2iRSbQv2oSUDDh3NoLmfOGJ8s`, tab `atividades`. READ ONLY: never write to the sheet.
  Load the tool with ToolSearch `select:mcp__Google_Sheets__get_values`. Read your rows in chunks of ~20 rows, columns:
  C Nome, D Descrição, E Instruções, K Divisão, P Objetivos educativos (por divisão), T Desafios, W atividade_id.
  (e.g. ranges `atividades!C2:E21`, `atividades!K2:K21`, `atividades!P2:P21`, `atividades!T2:T21`, `atividades!W2:W21`.)
- PPJ reference (every objective with its divisions, every desafio with its division and required objectives): `a PPJ reference list built from drizzle/seeds/data/progress-matrix.json`. Read it whole first. Never invent codes.
- Checker: `python3 -I check.py <your-output.json>` validates codes, divisions and coverage.
  `python3 -I check.py --coverage <division> <codes...>` lists the desafios of a division touched by a set of objectives.
- Division codes: Lobitos=cub_scouts, Escoteiros=scouts, Exploradores=adventurers, Caminheiros=rovers, Dirigentes=leaders. Dirigentes use the Caminheiros objectives (the sheet's convention) and Caminheiros desafios.

## How the app links desafios (why odd ones appear)
Column T is a formula: strict rule (all objectives a desafio needs are on the activity); if none, a relaxed rule picks the desafio(s) with the best coverage >= 50%, whatever the desafio says. So one shared objective can attach an unrelated desafio (e.g. a 15-minute gesture warm-up got "VE-O Participa num ciclo anual completo de planificação"). Manuel decided partial matches count (an activity can *contribute* to a desafio), but the link must make sense.

## Criteria (per activity, both objectives and desafios)
Objectives (per division):
1. Keep an objective only if the activity, as described and run per its instructions, genuinely and deliberately exercises it (a leader could observe it in this activity). Incidental or generic links go.
2. It must be an objective of that division in the Matriz (checker enforces). Level must fit the age (e.g. 6-10 year olds).
3. Usually 1-3 objectives per division, at most 4. Every division the activity lists must keep at least one objective. If none fits well, pick the best honest fit and mark the activity uncertain.
4. Prefer the objective whose wording matches what the activity really trains (e.g. a cooperation game -> cooperation/teamwork objectives, not "Ouvir críticas que lhe são feitas" unless feedback is part of the activity).
Desafios:
5. Keep or add a desafio only if doing this activity is a credible way for a young person to complete it, or clearly contributes to it (partial). Read the desafio's full title: a concrete task ("Participa num ciclo anual completo de planificação", "Organiza um jantar…") is not done by a short game.
6. Only desafios of the activity's own divisions (checker enforces). Coverage from the final objectives of that division must be >= 50% (checker enforces), so the app agrees.
7. An activity may end with no desafio if none fits. That is better than a wrong one.
8. If the final objectives fully cover a desafio that does NOT fit, list it in `desafios_complete_but_excluded` with the reason (the app/formula would add it automatically; Manuel needs to see that conflict). If that happens, first ask whether the objective itself is the problem.
9. Text match blocked by the Matriz: when a desafio's title is literally what the activity does (e.g. a fire-lighting activity and VAL-K "3 métodos de fazer fogo"), try to link it: add one of its required objectives if that objective is at least a reasonable, honest fit. If none is, do not force it: list it in `desafios_text_match_blocked` as {"code","reason"} so Manuel sees it.
10. Known Matriz quirks: EVAS-B (Lobitos, needs only 5F.1) is about KIM games of the senses; it fires on any motor game with 5F.1. CR-P, CR-N, TU-A, CR-D, EVAS-M similarly fire on a single objective. Judge by the desafio text.
11. Sheet data errors (e.g. Dirigentes listed without Caminheiros and given Exploradores codes; codes in the wrong division section): fix the objectives to the convention and say so in notes.
Do not change the division column, names or descriptions. If the division itself looks wrong for the activity (e.g. too complex for Lobitos, unsafe), say so in `notes` and set status `uncertain`.
Do not guess official AEP rules: write (confirm).

## Output
Write one JSON array to `/tmp/review/pass1/batch-NN.json` (NN = your batch number), one record per activity, in row order:
```json
{
  "row": 3, "id": "ATV-0002", "name": "1,2,3 Gesto",
  "divisions": ["cub_scouts","scouts","adventurers","rovers","leaders"],
  "objectives_before": {"cub_scouts": ["5I.1","1S.1","4A.1"], "...": []},
  "objectives_after":  {"cub_scouts": ["5I.1","1S.1"], "...": []},
  "objectives_removed": [{"division":"cub_scouts","code":"4A.1","reason":"short reason in English"}],
  "objectives_added":   [{"division":"...","code":"...","reason":"...","behaviour_pt":"Draft behaviour to observe, European Portuguese, one short sentence in the sheet's style"}],
  "desafios_before": ["VE-O"],
  "desafios_after": [],
  "desafios_removed": [{"code":"VE-O","reason":"..."}],
  "desafios_added": [{"code":"...","reason":"..."}],
  "desafios_complete_but_excluded": [{"code":"...","reason":"..."}],
  "desafios_text_match_blocked": [{"code":"...","reason":"..."}],
  "status": "ok | changed | uncertain",
  "notes": "optional, English"
}
```
- `objectives_before` = the codes in column P per division section ("Dirigentes (referência…)" section -> leaders). `desafios_before` = the codes at the start of each line of column T.
- status `ok` = nothing changed; `changed` = confident changes; `uncertain` = needs Manuel (say why in notes; you may still propose changes).
- Write reasons short and specific to the activity. Use "escoteiros", never "escuteiros". PT text in European Portuguese.
- Keep any helper scripts in /tmp/review/work/NN/ (your own folder). Write the file progressively (after each chunk) so nothing is lost; run the checker at the end and fix every error. A record with errors is not done.
- Final reply (short): rows covered, counts ok/changed/uncertain, objectives removed/added, desafios removed/added, and the 3-5 most common problems you saw.
