## ADDED Requirements

### Requirement: Search follows the displayed language

When the active locale is English, a search term SHALL match an approved activity whose English name, description, materials or instructions contain the term, ignoring letter case, and SHALL also match its Portuguese text, so Portuguese terms still find activities. Filter option labels (areas, objectives, *desafios*, formats, focuses, SDGs) SHALL be shown in English when translated. When the active locale is Portuguese, search behaves as before.

#### Scenario: English word finds a translated activity

- **GIVEN** an approved activity named "Jogo do Fogo" whose English name is "Fire Game", and the active locale is English
- **WHEN** a user searches for "fire"
- **THEN** that activity is in the results

#### Scenario: Portuguese word in English view

- **GIVEN** the same activity and the active locale is English
- **WHEN** a user searches for "fogo"
- **THEN** that activity is in the results

#### Scenario: Untranslated activity

- **GIVEN** an activity with no English text and the active locale is English
- **WHEN** a user searches for a word in its Portuguese name
- **THEN** that activity is in the results

#### Scenario: Filter labels in English

- **GIVEN** the active locale is English and the formats are translated
- **WHEN** a user opens the format filter
- **THEN** the options are shown in English and filtering still works by the same values
