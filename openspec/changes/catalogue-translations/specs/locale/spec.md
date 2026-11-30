## MODIFIED Requirements

### Requirement: Stored content stays as authored

User-generated content (program names and notes, ratings, replies, suggestions, reports and proposals) SHALL render as authored in every locale. Catalogue text (activity fields, objectives, *desafios* and other reference data) SHALL render as stored in Portuguese, and in another language SHALL render from its translation where one exists, falling back to the Portuguese original otherwise (see `content-translations`). Locale SHALL NOT rewrite or translate author content on the fly. Export file chrome and catalogue text MAY follow the active locale; exported user-generated text SHALL stay as authored.

#### Scenario: English chrome on a Portuguese activity

- **GIVEN** an activity whose title is stored in Portuguese and has no English translation
- **WHEN** chrome is English
- **THEN** the title still appears as stored
- **AND** chrome around it (for example add-to-program) is English

#### Scenario: English chrome on a translated activity

- **GIVEN** an activity with an English translation of its title
- **WHEN** chrome is English
- **THEN** the English title appears
- **AND** the Portuguese title appears when chrome is Portuguese

#### Scenario: User-written content is never translated

- **GIVEN** a reply written in Portuguese
- **WHEN** chrome is English
- **THEN** the reply appears as written
