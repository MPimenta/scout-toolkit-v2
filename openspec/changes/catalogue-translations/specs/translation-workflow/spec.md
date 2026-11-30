## Purpose

Defines how English translations are produced, reviewed and kept current: a shared Scout glossary, a translation skill that runs over the whole catalogue, review statuses, and the admin screens to see and fix them.

## ADDED Requirements

### Requirement: A committed glossary governs every translation

The project SHALL keep a glossary of Portuguese-to-English terms (divisions, Scout method terms, programme areas, *desafios*, risk levels, formats and focuses) in the repository. Automated translation SHALL follow it, and a translation that contradicts a glossary term SHALL be reported by a check. The product name "Kit de Atividades" SHALL stay unchanged.

#### Scenario: Division name

- **GIVEN** the glossary maps a division name to its approved English name
- **WHEN** a text containing the Portuguese division name is translated
- **THEN** the English text uses the approved English name

#### Scenario: Glossary violation

- **GIVEN** a stored translation uses a different English term than the glossary for a glossary term in its source
- **WHEN** the glossary check runs
- **THEN** that translation is listed with the expected term

### Requirement: A skill translates the catalogue in batch

A project skill SHALL translate catalogue and reference text from Portuguese to English following the glossary, and a batch run SHALL cover every translatable field of every activity and every reference table. A run SHALL translate only fields that have no translation or whose translation is outdated, SHALL NOT change a translation marked *reviewed*, and SHALL record each result as *machine*. A run SHALL support a dry run that lists what it would translate without writing, and a limit to a chosen set of activities.

#### Scenario: First full run

- **GIVEN** a catalogue with no translations
- **WHEN** the batch runs
- **THEN** every translatable field has an English translation marked machine
- **AND** a summary reports how many fields were translated and how many failed

#### Scenario: Rerun after one Portuguese edit

- **GIVEN** a fully translated catalogue where one activity's description changed in Portuguese
- **WHEN** the batch runs again
- **THEN** only that description is translated again

#### Scenario: Reviewed translation is kept

- **GIVEN** a translation marked reviewed whose Portuguese changed afterwards
- **WHEN** the batch runs
- **THEN** it is not overwritten
- **AND** it is listed as outdated for a human to decide

#### Scenario: Dry run

- **WHEN** the batch runs in dry-run mode
- **THEN** nothing is written and the list of fields it would translate is printed

#### Scenario: Failed field

- **GIVEN** the translation service fails for one field
- **WHEN** the batch finishes
- **THEN** the other fields are saved, the failed field is reported, and a rerun picks it up

### Requirement: Translations have a review status

Each translation SHALL have one status: *machine* (written by the batch), *reviewed* (confirmed or written by an admin) or *outdated* (its Portuguese source changed). An admin edit SHALL set the status to reviewed. The status SHALL be visible to admins only; visitors see the text without any machine-translation marker.

#### Scenario: Admin edits a machine translation

- **GIVEN** a machine-translated description
- **WHEN** an admin changes the English text and saves
- **THEN** the status is reviewed

#### Scenario: Visitor sees no status

- **WHEN** a non-admin views a machine-translated activity in English
- **THEN** no machine-translation label or status is shown

### Requirement: Admins can see coverage and review translations

The admin area SHALL show translation coverage (translated, reviewed and outdated counts per activity and per reference table) and SHALL let an admin filter activities by translation status, open an activity's translations beside the Portuguese text, edit them and mark them reviewed. Access SHALL be limited to admins.

#### Scenario: Coverage list

- **GIVEN** a catalogue with some reviewed and some machine translations
- **WHEN** an admin opens the translation coverage page
- **THEN** each activity shows how many of its fields are reviewed, machine and missing
- **AND** the list can be filtered to activities that are not fully reviewed

#### Scenario: Side-by-side edit

- **WHEN** an admin opens an activity's translations
- **THEN** the Portuguese text and the English text appear side by side for every field
- **AND** saving marks the edited fields reviewed

#### Scenario: Non-admin

- **WHEN** a member opens the coverage page or its API
- **THEN** the response is forbidden

### Requirement: The showcase selection can be prioritised

An admin SHALL be able to mark a set of activities as the showcase selection, and the coverage view SHALL show whether every activity in that selection is fully reviewed. Marking SHALL NOT change what visitors see.

#### Scenario: Selection readiness

- **GIVEN** a showcase selection of 20 activities of which 18 are fully reviewed
- **WHEN** an admin opens the coverage page
- **THEN** it reports 18 of 20 ready and lists the two that are not
