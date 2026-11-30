# locale Specification

## Purpose

Lets leaders keep Portuguese as the default chrome and switch the product chrome to English from the header, without locale-prefixed URLs and without translating stored catalogue or UGC text.

## Requirements

### Requirement: Default locale is Portuguese

A first visit with no saved locale SHALL render product chrome in Portuguese. Routes SHALL stay unprefixed (`/home`, `/activities`, `/programs`, `/auth/signin`). The document language SHALL be `pt`.

#### Scenario: First visit

- **WHEN** a visitor opens `/home` with no saved locale
- **THEN** they see Portuguese chrome (for example Entrar, Atividades, Programas)
- **AND** the address has no `/pt` or `/en` prefix

### Requirement: Header control switches chrome locale

When the `english-locale` feature is on, the product SHALL show a language control to guests and signed-in users: in the header next to the user widget (Entrar when signed out, avatar when signed in), in the mobile menu, and on pages that have no header menu (sign-in and error pages). The control SHALL list Portuguese, English and French, each written in its own language, mark the active one, and be operable by keyboard and screen reader. Choosing a language SHALL switch chrome (navigation, buttons, forms, empty states, and user-visible errors) to that language and set the document language to its tag (`pt`, `en`, `fr`). Choosing Portuguese SHALL restore Portuguese chrome. When the feature is off, the control SHALL NOT be shown and chrome SHALL be Portuguese even if a stored locale choice says English or French. The product name **Kit de Atividades** SHALL stay unchanged in every language.

#### Scenario: Guest switches to English

- **GIVEN** `english-locale` is on and a guest on `/activities` sees Portuguese chrome
- **WHEN** they open the language control and choose English
- **THEN** navigation and filter chrome are English
- **AND** the URL is still `/activities`

#### Scenario: Guest switches to French

- **GIVEN** `english-locale` is on and a guest sees Portuguese chrome
- **WHEN** they choose Français
- **THEN** chrome is French and the document language is `fr`

#### Scenario: Signed-in user switches back to Portuguese

- **GIVEN** `english-locale` is on and a signed-in user's chrome is English
- **WHEN** they choose Português in the language control
- **THEN** chrome returns to Portuguese including Sair on the user menu

#### Scenario: Languages are shown by their own names

- **WHEN** the language control is open
- **THEN** it lists Português, English and Français
- **AND** the active language is marked

#### Scenario: Keyboard use

- **GIVEN** the language control has focus
- **WHEN** the user opens it, moves with the arrow keys and presses Enter on a language
- **THEN** that language is applied and focus returns to the control

#### Scenario: Available without the header menu

- **GIVEN** `english-locale` is on
- **WHEN** a guest opens the sign-in page, or the mobile menu
- **THEN** the language choice is available there

#### Scenario: Feature off with an English cookie

- **GIVEN** `english-locale` is off and the browser holds an English locale choice (or a French one)
- **WHEN** the user opens any page
- **THEN** chrome is Portuguese
- **AND** no locale control is shown

### Requirement: Locale choice persists across visits

The chosen locale SHALL persist so a later request in the same browser renders that chrome without the user choosing again. Clearing the saved locale, or a saved value that is not a supported language, SHALL fall back to Portuguese. The language SHALL NOT be guessed from the browser's language settings.

#### Scenario: Reload keeps English

- **GIVEN** the user chose English or French
- **WHEN** they reload `/programs`
- **THEN** chrome is still in that language

#### Scenario: No saved locale

- **WHEN** there is no saved locale
- **THEN** chrome is Portuguese

#### Scenario: Unsupported saved value

- **GIVEN** the saved locale is not one of Portuguese, English or French
- **WHEN** the user opens any page
- **THEN** chrome is Portuguese

#### Scenario: Browser in English, no saved choice

- **GIVEN** the browser prefers English and there is no saved locale
- **WHEN** the user opens `/home`
- **THEN** chrome is Portuguese

### Requirement: Stored content stays as authored

Activity titles, descriptions, educational goals, program names, ratings, and replies SHALL render as stored. Locale SHALL NOT translate or rewrite author content. Export file chrome MAY follow the active locale; exported activity and program body text SHALL stay as stored.

#### Scenario: English chrome on a Portuguese activity

- **GIVEN** an activity whose title is stored in Portuguese
- **WHEN** chrome is English
- **THEN** the title still appears as stored
- **AND** chrome around it (for example add-to-program) is English

### Requirement: Existing Portuguese tests keep their default

Automated browser tests that do not set a locale SHALL see Portuguese chrome. A dedicated locale test MAY set English. This change SHALL NOT require rewriting the existing Portuguese Playwright suite.

#### Scenario: Default e2e session

- **WHEN** a Playwright test opens the app without setting a locale
- **THEN** it sees Portuguese chrome (Entrar, Atividades)

### Requirement: Every screen has chrome in each language

When the `english-locale` feature is on and the active language is English or French, every user-visible label, button, message, empty state, error, dialog, form hint and page title in the product SHALL be in that language, on every screen a guest, member or admin can reach. No screen SHALL mix Portuguese chrome into English or French chrome, except the product name, catalogue and user-written text (which stay as authored), and a short documented list of server messages. The Portuguese, English and French message catalogues SHALL contain exactly the same keys, with no empty values.

#### Scenario: Walk through the main flows in English or French

- **GIVEN** the active language is English (or French)
- **WHEN** a member browses the catalogue, opens an activity, builds a program, exports it and opens the Orgo event dialog
- **THEN** no Portuguese chrome text appears on those screens

#### Scenario: Catalogues stay in step

- **WHEN** the test suite checks the Portuguese, English and French message files
- **THEN** all three contain exactly the same keys and no value is empty

#### Scenario: Portuguese unchanged

- **GIVEN** the active language is Portuguese
- **WHEN** the same flows are walked
- **THEN** the Portuguese copy is exactly as before this change

#### Scenario: French fits on a phone

- **GIVEN** the active language is French and the screen is 360 px wide
- **WHEN** the main screens, the language control and the dialogs are shown
- **THEN** no text overflows its container and no button label is cut off

### Requirement: Dates, numbers and exports follow the active language

Dates, numbers and durations that the product formats SHALL follow the active language, and the labels of Excel and PDF exports (column titles, sheet names, headings) SHALL be in the active language. Catalogue text and user-written text in exports SHALL stay as stored.

#### Scenario: Date in French

- **GIVEN** a program dated 12 December 2026 and the active language is French
- **WHEN** the program page shows the date
- **THEN** it is formatted as French (for example "12 décembre 2026")

#### Scenario: Excel export in English

- **GIVEN** the active language is English and a program with a Portuguese activity
- **WHEN** the program is exported to Excel
- **THEN** column titles and sheet names are English
- **AND** the activity text is as stored

#### Scenario: Portuguese export unchanged

- **GIVEN** the active language is Portuguese
- **WHEN** the program is exported
- **THEN** the labels are exactly as before this change
