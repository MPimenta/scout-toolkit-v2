## Context

See `proposal.md`. What exists today, found by reading the repository when this was planned:

- **Catalogue text is Portuguese `text` columns:** `activities` (name, description, materials, instructions, physical and psychological risk and mitigation), `activity_educational_goals.observable_behaviour`, `activity_sdgs.justification`, and the name, title or description columns of about fifteen reference tables in `drizzle/schema/taxonomies.ts` (areas, paths, general objectives, objectives, *desafios* and types, sources, formats, focuses, SDGs, group sizes, locations, effort levels, age groups).
- **Rule to change:** `openspec/specs/locale/spec.md` and the Conventions in `CLAUDE.md` say catalogue content is "shown as authored". This change narrows that to user-written content; `CLAUDE.md` is updated when it lands.
- **Interface languages** come from `multilingual-interface` (cookie, `pt`/`en`/`fr`, glossary).
- **Existing skills** (`atividades-classificar`, `atividades-riscos-qualidade`, `atividades-escutismo`) encode Portuguese catalogue rules; there is no translation skill.

## Goals / Non-Goals

**Goals:**
- A visitor in English or French can read the catalogue without meeting Portuguese except where a translation is missing.
- The Portuguese data model, import paths and tests keep working unchanged.
- Translating is repeatable: a rerun costs only what changed, and human edits are never lost.
- A quality bar a person can verify, starting from classification that has been reviewed.

**Non-Goals:**
- Languages other than English and French, or URL-prefixed locales.
- Live machine translation at request time or a browser widget.
- Translating user-written content, or the Orgo event text.
- A public suggestion flow for translations.

## Decisions

### D0. Review the classification before translating

Wrong objective or *desafio* links would be translated into every language. A first task re-judges each activity's links with `atividades-classificar`, produces a list of suggested changes (add, remove, wrong division), and applies only what a person confirms. The same list format is reusable as a recurring review of the catalogue.

### D1. Translations live in one table, not in sibling columns

A table `content_translations` with `entity_type`, `entity_id` (text, so composite keys can be joined), `field`, `locale`, `value`, `source_hash`, `status` (`machine` or `reviewed`), `updated_by`, timestamps, and a unique key on the first four.

*Alternatives:* `name_en`, `description_en` columns on about 17 tables (many columns, a migration per table, hard-codes the languages, every import and form must know them); one translation table per entity (same sprawl). The generic table is one migration, one read layer and one admin screen, and it keeps the Portuguese tables untouched, so the Excel import, bulk ingest, suggestions and existing tests do not change.

### D2. "Outdated" is derived, not stored

`source_hash` is a hash of the normalised Portuguese text at translation time. A translation is outdated when its hash differs from the hash of the current Portuguese. Nothing has to run when Portuguese is edited, so every write path (admin form, Excel import, bulk ingest, accepted suggestions) is covered without touching it. The translated view keeps showing outdated text.

*Alternative:* a trigger or an update in each write path. Rejected: easy to miss a path, and imports write in bulk.

### D3. One overlay step at the read edge

A small module takes already-loaded Portuguese rows plus a locale and replaces fields from the translations in one extra query per entity type (`entity_id = ANY(...)`), with per-field fallback. Activity list and detail queries, filter and taxonomy endpoints, program pages and exports pass through it. Portuguese skips the extra query.

*Alternative:* join translations in every SQL query. Rejected as invasive and slow to review.

### D4. Locale reaches the server from the cookie, and the cache key carries it

Server components and API routes read the same cookie as the interface. With the flag off the locale is Portuguese. Client query keys for catalogue data include the locale, so switching language refetches.

### D5. Search matches both languages when the locale is not Portuguese

In English or French the search condition is "translated text OR Portuguese text contains the term", via an `EXISTS` over the translation rows. Portuguese search stays as it is. At the expected size (a few hundred to about a thousand activities) no index is needed; measure on the full set.

### D6. The skill holds the rules, a script does the batch

- `.claude/skills/atividades-traduzir`: faithful, plain register for volunteer leaders, keep line breaks and list structure, never translate the product name or programme names, use the glossary, keep numbers and units, say nothing the Portuguese does not say, flag text it cannot translate with confidence.
- `scripts/translate-catalogue.ts` walks every translatable field, skips fields with a current or reviewed translation, batches one record per request with the skill and glossary as a cached prefix, validates the structured reply, writes `machine` rows. Flags: `--dry-run`, `--only`, `--limit`, `--locale`, `--export`, `--import`. Failures are logged per field and the run continues.
- It needs a Claude API key from `.env.local` (never printed), or the `--export` / `--import` path to translate interactively with no key. The user approves model and budget from the dry-run estimate before the first real run.

### D7. Human review focuses on the showcase selection

A small `showcase_activities` table marks activities to review before an event. The admin coverage page reports readiness ("18 of 20 ready") and what is left. Marking does not change what visitors see.

### D8. Environment

The batch runs on the local database first, then the Preview database after approval. Production follows the production migration.

## Risks / Trade-offs

- [Wrong Scout terms in machine translation] → committed glossary, glossary check test, human review of the showcase selection.
- [Cost or privacy of sending text to an external API] → public content, dry-run estimate, approval of key, model and budget first; no user-written content is sent.
- [Slower translated view] → one batched query per entity type, none for Portuguese; measure on the full set.
- [Translations drift as Portuguese is edited] → derived outdated state, coverage page, rerun only changed fields.
- [Mixed-language pages where translation is partial] → per-field fallback is intended; coverage shows the gaps.
- [Reviewed text overwritten] → the batch never touches reviewed rows; tested.
- [Mistaken links translated] → D0 first.

## Migration Plan

1. Commit the migration for `content_translations` and `showcase_activities` (generated with `db:generate`, reviewed; ask before any `db:*` command). Both tables are new; rollback drops them.
2. Ship the read layer behind the existing language flag.
3. Review classification, approve glossary, dry run, approve cost, run locally and spot-check, then on the Preview database.
4. Review the showcase selection in the admin.

## Open Questions

- Which activities form the showcase selection.
- Claude model and budget for the batch.
- Reviewer per language.
