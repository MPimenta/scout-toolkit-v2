## MODIFIED Requirements

### Requirement: Exports include activity instructions

Program exports (Excel and PDF) SHALL include each activity's `instructions` when present, with line breaks preserved. The text SHALL be the one for the active locale (English translation where one exists, otherwise the stored Portuguese; see `content-translations`). Activities without instructions SHALL export with an empty value (Excel) or no instructions block (PDF), and the export SHALL NOT fail. The PDF SHALL keep its existing print-neutral styling.

#### Scenario: Excel activity details include instructions

- **GIVEN** a program containing an activity with instructions and the active locale is Portuguese
- **WHEN** the program is exported to Excel
- **THEN** the activity details sheet has an "Instruções" column with that text after "Materiais"

#### Scenario: PDF shows instructions

- **GIVEN** a program containing an activity with instructions
- **WHEN** the program PDF is generated
- **THEN** the instructions text appears for that activity, HTML-escaped

#### Scenario: Activity without instructions

- **GIVEN** a program whose activity has no instructions
- **WHEN** it is exported to Excel or PDF
- **THEN** the export succeeds with an empty instructions cell and no instructions block

#### Scenario: English export

- **GIVEN** a program whose activity has English instructions and the active locale is English
- **WHEN** the program is exported to Excel or PDF
- **THEN** the instructions are the English text and the column titles and labels are English

#### Scenario: English export without translation

- **GIVEN** an activity with no English instructions and the active locale is English
- **WHEN** the program is exported
- **THEN** the Portuguese instructions appear and the export succeeds

### Requirement: Exports include risk and objectives per division

The Excel activity details sheet SHALL include, for each activity, the physical and the psychological risk (level, risk and how to reduce it, with the five risk levels shown by their labels in the active locale) and the objectives grouped by division with the observable behaviour for each. An activity without them SHALL export with empty cells and the export SHALL NOT fail.

#### Scenario: Risk and objectives columns

- **GIVEN** a program containing an activity with a medium-to-high physical risk and objectives for two divisions, and the active locale is Portuguese
- **WHEN** the program is exported to Excel
- **THEN** the activity details sheet shows "Médio a alto" with its risk and mitigation, and the objectives listed under each division

#### Scenario: Risk labels in English

- **GIVEN** the same activity and the active locale is English
- **WHEN** the program is exported to Excel
- **THEN** the risk level is shown by its English label and the objectives and behaviours use their English text where translated

#### Scenario: Sparse activity

- **GIVEN** an activity with no risk analysis and no objectives
- **WHEN** the program is exported to Excel
- **THEN** the export succeeds with empty risk and objectives cells
