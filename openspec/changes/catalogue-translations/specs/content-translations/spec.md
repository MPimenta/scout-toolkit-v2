## Purpose

Defines how English versions of catalogue and reference text are stored, shown and kept linked to their Portuguese source, so an English visitor reads the catalogue in English while Portuguese stays the source of truth.

## ADDED Requirements

### Requirement: Catalogue text is shown in the active locale

When the active locale is English, every catalogue text a visitor reads SHALL be shown in English where an English translation exists: activity name, description, materials, instructions, physical and psychological risk and mitigation, the behaviour per division, the justification per SDG, and the names and descriptions of areas, educational paths, general objectives, objectives, *desafios* and their types, formats, focuses, sources, SDGs, group sizes, locations, effort levels and age groups. When the active locale is Portuguese, the stored Portuguese text SHALL be shown, exactly as today.

#### Scenario: English activity page

- **GIVEN** an activity with an English translation of its name, description and instructions, and the active locale is English
- **WHEN** a visitor opens the activity page
- **THEN** the name, description and instructions are in English
- **AND** the surrounding chrome is English

#### Scenario: Portuguese is unchanged

- **GIVEN** the same activity and the active locale is Portuguese
- **WHEN** a visitor opens the activity page
- **THEN** the stored Portuguese text is shown

#### Scenario: Objectives and desafios in English

- **GIVEN** the active locale is English and the objective and *desafio* tables have translations
- **WHEN** a visitor opens the catalogue filters or an activity's goals
- **THEN** area, path, objective and *desafio* names are English

### Requirement: Missing translations fall back to Portuguese

When a text has no English translation, the English view SHALL show the Portuguese original for that text and SHALL NOT show an empty value, a placeholder or an error. Fallback SHALL apply per field: a translated name next to an untranslated description is valid.

#### Scenario: Untranslated field

- **GIVEN** an activity with an English name but no English materials, and the active locale is English
- **WHEN** a visitor opens the activity page
- **THEN** the name is English and the materials are the Portuguese original

#### Scenario: Activity with no translation at all

- **GIVEN** a newly created activity and the active locale is English
- **WHEN** a visitor opens it
- **THEN** every field is shown in Portuguese and the page renders without error

### Requirement: Translations stay linked to their Portuguese source

Each stored translation SHALL record which Portuguese text it was made from, so the system can tell when the Portuguese changed afterwards. When the Portuguese text of a field changes, the translation of that field SHALL be treated as outdated. The English view SHALL keep showing an outdated translation until it is replaced. Editing Portuguese text SHALL NOT delete its translation.

#### Scenario: Portuguese edited after translation

- **GIVEN** an activity whose description was translated
- **WHEN** an admin changes the Portuguese description
- **THEN** the English description is marked outdated
- **AND** the English view still shows the previous English text

#### Scenario: Portuguese unchanged

- **GIVEN** an admin saves an activity without changing the Portuguese description
- **THEN** the English description is not marked outdated

### Requirement: User-generated content is never translated

Program names and notes, ratings, replies, edit suggestions, issue reports and proposals written by leaders SHALL be shown as authored in every locale. Activities created by leaders enter the catalogue in Portuguese and follow the missing-translation rule until translated.

#### Scenario: Program name in English view

- **GIVEN** a program named "Acampamento de Verão" and the active locale is English
- **WHEN** it is shown in a list, its page or an export
- **THEN** the name is "Acampamento de Verão"

### Requirement: Translations are public catalogue text

English translations SHALL be readable by anyone who can read the Portuguese text they belong to, and SHALL be changed only by admins and by the translation workflow. A visitor SHALL NOT be able to read translations of unapproved activities that the Portuguese rule already hides.

#### Scenario: Unapproved activity

- **GIVEN** an unapproved activity with an English translation
- **WHEN** a non-admin requests it in English
- **THEN** the response is the same as for the Portuguese request (not found)

#### Scenario: Non-admin writes a translation

- **WHEN** a member or guest tries to create or change a translation
- **THEN** the request is refused with 403
