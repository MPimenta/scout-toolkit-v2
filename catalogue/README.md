# Catalogue change sets

From December 2026 the Preview database is the catalogue's source of truth (the activities sheet is archived; do not run `db:load-baseline` against Preview, it would overwrite reviewed data).

Reviewed edits live here as JSON (`changes/YYYY-MM-DD-<slug>.json`, schema in `src/lib/catalogue/change-set.ts`) and are applied to **Preview only** by the "Catalogue apply" workflow when a pull request touches them. Each change gives the full new value of the fields it touches (divisions, objectives with behaviours, desafios, risks); absent fields stay as they are. Dropping a division also drops its objectives and desafios. Dirigentes (`leaders`) carry no objectives or desafios. A change prepared against an activity that an admin edited since (`expected_updated_at`) is skipped and reported. Applying twice changes nothing. Production gets the reviewed catalogue at release, not from here.

A desafio in `challenges` is either a bare code, which keeps the link's current match type and note, or `{ "code", "match_type": "complete" | "session" | "part" | "objectives", "note" }` with a Portuguese note of at most 400 characters for leaders (decision 18 in `docs/context/decisions.md`). The workflow brings the Preview schema up to the committed migrations before it applies.

The repository is public: change sets hold codes, ids and the Portuguese text that is published in the app anyway; the workflow prints counts only.

A change can also set `image_url` (a path the app serves or an https URL), or `null` to remove the activity's own image so it shows a brand placeholder (decision 19). An image is presentation, not reviewed content: an image-only change keeps the activity's `updated_at`, so change sets prepared against it still apply.

A set can also carry `doubts`: questions only an admin can settle. The apply script queues them in the review area (`/admin/revisoes`) as notes, once per set.

The December 2026 review applied, in order: divisions, objectives with observable behaviours, risks, desafios (judged list), vague risk texts, and 15 doubts. Anything else is adjusted ad hoc in the admin activity editor, which only offers objectives and desafios of the activity's youth divisions.

## Private sets (activity texts)

The repository is public, so sets that carry activity texts (`texts`: description, instructions, materials) are
committed encrypted as `catalogue/private/<id>.json.enc` (AES-256-CBC, PBKDF2 200,000 iterations, key in the
`CATALOGUE_TEXT_KEY` secret). The workflow decrypts them into `catalogue/changes/` on the runner only; the
decrypted file is never committed and the logs show counts and ids only. To encrypt a set:

```
openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:CATALOGUE_TEXT_KEY -in <id>.json -out catalogue/private/<id>.json.enc
```
