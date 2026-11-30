# mobile-layout Specification

## Purpose

Makes the existing Kit de Atividades web app usable on a phone-width viewport without horizontal scroll, hover-only actions, or a second native app.

## Requirements

### Requirement: Phone shell stays usable

At viewports under 768px the header SHALL show a hamburger that opens the same destinations as the desktop nav (Atividades, Programas, Sobre, and Admin when the user is an admin). The AEP lockup SHALL shrink so Sign-in and the menu button remain visible and tappable (minimum 44px target). The menu SHALL close after a destination is chosen. The page SHALL NOT require horizontal scroll for the shell.

#### Scenario: Hamburger reaches main destinations

- **WHEN** a phone-width user opens the menu
- **THEN** they can go to Atividades and Programas
- **AND** the lockup does not cover the Sign-in control

#### Scenario: Admin link only for admins

- **WHEN** a regular user opens the phone menu
- **THEN** Admin is not listed

#### Scenario: Sign-in is not buried under a second header

- **WHEN** a phone-width user opens `/auth/signin`
- **THEN** the eAEP button is in view without scrolling past a duplicate site header

### Requirement: Catalogue works without a wide filter bar

At viewports under 768px, activity filters SHALL open in a sheet or equivalent overlay, not a persistent multi-column bar that pushes content off-screen. The table view SHALL render as cards or a stacked list instead of a wide table. Search SHALL remain reachable.

#### Scenario: Filters on a phone

- **WHEN** a phone-width user opens Atividades
- **THEN** they can apply a search and at least one filter
- **AND** the result list is usable without horizontal scroll

#### Scenario: Table view degrades

- **WHEN** a phone-width user selects the table view
- **THEN** they see stacked rows or cards, not a clipped wide table

### Requirement: Activity detail and discussion stack

At viewports under 768px the activity detail SHALL stack image, facts, goals, and the ratings block in one column. Vote, reaction, and reply controls SHALL remain tappable. Dialogs (add to program, sign-in prompts) SHALL fit the viewport height.

#### Scenario: Detail does not clip discussion

- **WHEN** a phone-width user opens an activity with evaluations
- **THEN** they can expand a thread and reply without horizontal scroll

### Requirement: Program builder is vertical on a phone

At viewports under 768px the program builder SHALL present entries as a vertical list. The user SHALL reorder with explicit move-up and move-down (or equivalent) without relying on drag-and-drop. Adding an activity SHALL use a full-screen or sheet picker, not a dialog wider than the viewport.

#### Scenario: Reorder without drag

- **WHEN** a phone-width user moves the second entry up
- **THEN** the entry order updates and both entries stay fully visible

### Requirement: New surfaces inherit the shell

Public program gallery, admin pages, suggestion and UGC forms SHALL use the same phone header and SHALL NOT introduce a layout that needs a desktop width. Primary actions SHALL be visible without hover.

#### Scenario: Public gallery on a phone

- **WHEN** a phone-width user opens the public gallery (once it exists)
- **THEN** cards stack in one column and the preview is readable

### Requirement: Locale control stays in the phone header

When the `english-locale` feature is on, at viewports under 768px the locale control SHALL remain in the top header cluster next to the user widget (Entrar or avatar). It SHALL NOT live only inside the hamburger. The lockup, locale control (when shown), user widget, and menu button SHALL stay tappable (minimum 44px target) without horizontal scroll.

#### Scenario: Phone-width guest

- **GIVEN** `english-locale` is on
- **WHEN** a phone-width guest opens `/home`
- **THEN** they can switch locale from the header without opening the menu
- **AND** Entrar and the menu button remain visible

#### Scenario: Phone-width signed-in user

- **GIVEN** `english-locale` is on
- **WHEN** a phone-width signed-in user opens any page
- **THEN** the locale control sits next to the avatar in the header
- **AND** the page does not require horizontal scroll

#### Scenario: Feature off

- **GIVEN** `english-locale` is off
- **WHEN** a phone-width user opens any page
- **THEN** the header shows the lockup, the user widget, and the menu button only

### Requirement: Installed standalone window is usable on a phone

When the app runs in standalone display mode, content and fixed controls SHALL respect the device safe areas (notch, rounded corners, home indicator). Pages that rely on the browser back button SHALL provide an in-app back control. Links to other origins (Orgo, eAEP, GitHub) SHALL open in the system browser, and the Excel and PDF program exports SHALL still download or open.

#### Scenario: Safe areas

- **WHEN** the app is shown in standalone mode on a device with a notch
- **THEN** the header is not covered by the notch and bottom-fixed controls are not covered by the home indicator

#### Scenario: Back without a browser bar

- **WHEN** a user in standalone mode opens an activity from the catalogue
- **THEN** a visible back control returns to the catalogue with its filters kept

#### Scenario: External link

- **WHEN** a user in standalone mode selects a link to another origin
- **THEN** it opens in the system browser and the app window stays where it was

#### Scenario: Export in standalone mode

- **WHEN** a user in standalone mode selects the Excel or PDF export
- **THEN** the file is delivered without leaving the user on a blank page

### Requirement: Program page fits a phone

At viewports under 768px the program page (title, actions, summary, and schedule) SHALL fit the viewport width without horizontal scroll. Program facts (date, start, entries, total) SHALL take no more than one compact block. Each schedule entry SHALL offer move up, move down, edit, and remove.

#### Scenario: Builder at 390px

- **WHEN** a signed-in owner opens their program at 390px width
- **THEN** the page does not scroll horizontally
- **AND** every action button is fully visible

#### Scenario: Remove on a phone

- **WHEN** the owner removes an entry from the phone layout
- **THEN** the entry disappears and the remaining times are recalculated

### Requirement: Phone controls meet touch size and a missing image does not take a screen

On a phone, primary controls and standalone links SHALL have a hit area of at least 44 px high. When an activity has no image, its placeholder SHALL occupy no more than 96 px of height on the activity detail page and cards SHALL not reserve an empty image band, so the title and primary actions are visible without scrolling.

#### Scenario: Detail without image on a phone

- **WHEN** an activity without an image is shown at 390×844
- **THEN** the title and the "Adicionar ao programa" button are visible without scrolling

#### Scenario: Catalogue card without image

- **WHEN** an activity without an image is shown as a card
- **THEN** the card has no empty image band above the title

#### Scenario: Header controls

- **WHEN** the header is shown on a phone
- **THEN** "Entrar" and the account button each have a hit area of at least 44 px high
