## Why

The interface can be shown in Portuguese, English and French (change `multilingual-interface`), but the catalogue itself (activities, objectives, *desafios* and the taxonomies) is stored and shown in Portuguese only. A visitor who does not read Portuguese sees a translated menu around Portuguese content, which is the part they came to see. Translating the whole catalogue is a larger job than the labels: about a thousand activities, a dozen reference tables, a way to keep translations in step with the Portuguese, and a human review. It also depends on the catalogue being right first, because translating a wrong objective or *desafio* link copies the mistake into every language.

This change is the follow-up to `multilingual-interface`, split out so the labels can ship for the Congress without waiting for it.

## What Changes

- **Review the classification first.** Re-check how activities are linked to educational objectives and *desafios* (with the `atividades-classificar` skill), list suggested corrections, and have a person confirm them. Translation starts only on content that has been through this step. This review is also the basis of a recurring check of the activity list.
- **Stored translations for catalogue text**, read through one lookup that falls back to the Portuguese original when a translation is missing:
  - activities: name, description, materials, instructions, physical and psychological risk and mitigation;
  - per-division behaviours and SDG justifications on activities;
  - reference data: educational areas, paths, general objectives and objectives, *desafios* and their types, formats, focuses, sources, SDGs, group sizes, locations, effort levels, age groups.
- **A translation workflow, including a skill.** A project skill `atividades-traduzir` (next to `atividades-classificar` and `atividades-riscos-qualidade`) translates Portuguese records using the committed glossary, and writes them as *machine-translated*. A script runs it over the catalogue and reruns only on records whose Portuguese changed. Nothing is overwritten once a person has marked a translation *reviewed*.
- **Review in the admin.** An admin sees translation coverage and status per activity, edits a translated text, and marks it *reviewed*. A showcase selection of activities gets a human review pass before any event where the Kit is shown.
- **Stale detection.** Each translation remembers the hash of the Portuguese it came from. When the Portuguese changes the translation is *outdated*; the translated view keeps showing it until it is retranslated.
- **Translated search and exports.** Search matches the language being shown (and still the Portuguese). Filter labels, and the catalogue text in Excel and PDF exports, follow the active language; text written by users stays as authored.
- **Languages.** English first, French by the same mechanism: `locale` is a column, so adding French is a rerun, not a redesign. Requirement text below says English; it applies to French once the interface supports it.

## Capabilities

### New Capabilities
- `content-translations`: where translations of catalogue and reference text live, how they are read with fallback to Portuguese, and how they stay linked to the Portuguese source (hash, status).
- `translation-workflow`: the glossary, the `atividades-traduzir` skill and its batch run, statuses (*machine*, *reviewed*, *outdated*), the admin coverage and review screens.

### Modified Capabilities
- `locale`: catalogue content is no longer always shown as stored Portuguese; it follows the active language where a translation exists. "Stored content stays as authored" is narrowed to user-written content.
- `activity-browsing`: search and filter labels follow the active language.
- `program-export`: exported catalogue text follows the active language.

## Impact

- **Database:** a table for translations and a small one for the showcase selection, plus a committed migration. No existing column changes. Ask before running any `db:*` command.
- **Code:** a translation-aware read layer for activity and reference-data queries, the activity and program pages, exports and the admin list.
- **Skills and scripts:** `.claude/skills/atividades-traduzir`, the committed glossary (shared with `multilingual-interface`), and a batch script. Running it sends catalogue text to a model API: it is public content, but key, model and cost need the user's approval, and it is a separate explicit step.
- **Depends on:** `multilingual-interface` (locale list, glossary), and on the classification review above.
- **Tests:** unit (fallback, hash and status rules, glossary check), SQL-integration (translations read and write), Playwright (translated catalogue and activity, fallback to Portuguese, admin review).
- **Out of scope:** more languages than English and French; URL-prefixed locales; translating user-written content; translating the Orgo event pushed from a program; browser-language detection; a public translation-suggestion flow.
- **Open decisions:** which activities are the showcase selection, the translation model and budget, who reviews each language.
