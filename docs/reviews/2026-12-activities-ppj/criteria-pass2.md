# Kit de Atividades: second, independent review pass (verify pass 1)

You are Akela (national-scout-leader), acting as an independent checker. Another reviewer (pass 1) went through every activity and changed its PPJ objectives and desafios. Manuel wants every change verified before he trusts the catalogue. Your job is to check pass 1, not to redo it from scratch, and to be sceptical: a change is right only if you would defend it to Manuel.

## Inputs
- Pass-1 records for your slice: `/tmp/review/pass2/input-NN.json` (format: objectives_before/after per division, objectives_removed/added with reasons and draft `behaviour_pt`, desafios_before/after, desafios_removed/added, desafios_complete_but_excluded, desafios_text_match_blocked, status, notes).
- The activity itself: Google Sheet `1WSxA0zhTbt2jliLYeC2iRSbQv2oSUDDh3NoLmfOGJ8s`, tab `atividades`, READ ONLY. Load the tool with ToolSearch `select:mcp__Google_Sheets__get_values`. Read columns C (Nome), D (Descrição), E (Instruções), K (Divisão), P (Objetivos), T (Desafios), W (id) for your rows in chunks of ~20 rows.
- PPJ reference: `a PPJ reference list built from drizzle/seeds/data/progress-matrix.json` (read whole). Criteria pass 1 used: `/tmp/review/INSTRUCTIONS.md` (read it: same criteria apply).
- Checker: `python3 -I check.py <file>` (codes, divisions, coverage).

## What to verify, per activity
1. `objectives_before` and `desafios_before` really match columns P and T (transcription errors).
2. Each removed objective: was it really a poor fit? If it actually fits well, flag it.
3. Each added objective: is it a genuine fit for this activity and right for the division's age? Is the `behaviour_pt` sentence observable, specific to the activity, European Portuguese (not Brazilian), and uses "escoteiro(s)" never "escuteiro"? Flag bad PT text with a corrected sentence.
4. Each kept objective: flag only clear misfits pass 1 missed.
5. Each removed desafio: right call? Each added or kept desafio: is the activity really a credible way to do or contribute to it (read the desafio's full title)?
6. `desafios_complete_but_excluded` and `desafios_text_match_blocked`: is the reasoning sound?
7. Status: `uncertain` vs `changed` sensible? Any safety or Safe from Harm concern missed?

## Output
Write `/tmp/review/pass2/verify-NN.json`: one record per activity, row order:
```json
{"row": 3, "id": "ATV-0002", "verdict": "agree | fix | question",
 "issues": [{"kind": "objective_removed|objective_added|objective_kept|desafio_removed|desafio_added|desafio_kept|excluded|blocked|transcription|behaviour_pt|status|safety",
             "division": "cub_scouts", "code": "4A.1", "problem": "short, English", "fix": "what the final value should be"}],
 "corrected": null}
```
- `agree`: every change is right (issues may be empty). `fix`: you found an error and you are confident of the fix. `question`: needs Manuel's judgment.
- When verdict is `fix`, put in `corrected` a full corrected copy of the pass-1 record (same schema as the input, with your fixes applied and reasons updated); otherwise `corrected` is null. Run the checker on a file holding just your corrected records (array) until 0 errors.
- Write the file progressively. Keep helper scripts in /tmp/review/work/p2-NN/.
- Never write to the sheet, any database or git. Do not run the debrief.
- Final reply (short): counts agree/fix/question, the main kinds of pass-1 errors, and any systematic pattern Manuel should know.
