# admin-taxonomies Specification

## Purpose

Lets admins maintain educational areas, educational goals, and SDGs (including icons) without a code deploy.

## Requirements

### Requirement: Admin CRUD for the catalogue taxonomies

An admin SHALL create, update, and delete educational areas, educational goals, and SDGs. There SHALL be no activity-type taxonomy: `GET /api/taxonomies/activity-types` and the `activity-types` admin kind SHALL NOT exist (404). Public GET taxonomy endpoints SHALL stay readable by guests. Non-admins SHALL receive 403 on writes. An educational goal SHALL reference an existing general objective, SHALL belong to one or more age groups, and its `area_id` SHALL reference the area of that general objective. SDG `number` SHALL be unique in 1–17. Area and goal `code` SHALL stay unique. Areas, general objectives, goals and challenges that come from the Matriz are managed by the reference-data loader: an update or delete of such a row SHALL return 409 and change nothing. Admins SHALL still be able to add goals of their own.

#### Scenario: Admin adds a goal to an area

- **WHEN** an admin creates a goal with a valid general objective, at least one age group and a unique code
- **THEN** the public educational-goals list includes it with its general objective, area and age groups

#### Scenario: Goal in the wrong area

- **WHEN** an admin creates a goal whose `area_id` is not the area of its general objective
- **THEN** the API returns 400 and stores nothing

#### Scenario: Matriz row is read-only

- **WHEN** an admin updates or deletes the objective `1A.1` that came from the Matriz
- **THEN** the API returns 409 and the objective is unchanged

#### Scenario: Duplicate SDG number

- **WHEN** an admin creates an SDG whose number already exists
- **THEN** the API returns 409 or 400 and stores nothing

#### Scenario: Non-admin write

- **WHEN** a regular user posts a new SDG
- **THEN** the API returns 403

#### Scenario: No activity types

- **WHEN** a client requests `GET /api/taxonomies/activity-types` or the `activity-types` admin kind
- **THEN** the API returns 404

### Requirement: Icon management

Areas, goals, and SDGs SHALL keep an `icon` (emoji or short text). SDGs SHALL also accept `icon_url`. The system SHALL NOT invent new brand colour tokens for icons. Official SDG artwork colours SHALL be left as provided by the URL.

#### Scenario: Update area icon

- **WHEN** an admin sets an area icon to a different emoji
- **THEN** activity cards that show that area use the new icon

### Requirement: Referential delete rules for objectives and SDGs

Deleting an SDG or goal that is still linked to an activity SHALL return 409. Deleting a general objective that still has goals SHALL return 409. Deleting an educational area SHALL cascade to its goals only when those goals are unreferenced and the area has no general objectives; otherwise the delete SHALL return 409.

#### Scenario: Cannot delete an SDG in use

- **GIVEN** an activity linked to an SDG
- **WHEN** an admin deletes that SDG
- **THEN** the API returns 409 and the SDG remains

#### Scenario: Cannot delete a general objective with goals

- **GIVEN** an admin-created general objective that has one goal
- **WHEN** an admin deletes the general objective
- **THEN** the API returns 409 and both remain

### Requirement: Formats and focuses management
The taxonomies page SHALL list the formats and the focuses with their description, position, whether they come from the reference sheet, and how many activities use each. Values from the reference sheet SHALL be read-only (rename and delete return 409). An admin SHALL add values of their own with a name and a description, and SHALL rename and delete those (the position can be set through the API). Non-admins SHALL receive 403 on writes.

#### Scenario: Add a focus
- **WHEN** an admin adds the focus "Sustentabilidade" with a description
- **THEN** it appears in the focus list, the editor and the filter

#### Scenario: Sheet value is read-only
- **WHEN** an admin tries to rename the format *Jogo*
- **THEN** the API returns 409 and the name is unchanged

### Requirement: Move activities before deleting a value
An admin SHALL delete an own format or focus only when no activity uses it, or after choosing another value to move all its activities to. The move and the delete SHALL happen in one transaction, and the confirmation SHALL state how many activities move.

#### Scenario: Value in use
- **WHEN** an admin deletes an own focus used by 14 activities without choosing a target
- **THEN** the API returns 409 and nothing changes

#### Scenario: Move then delete
- **WHEN** an admin deletes an own focus and picks *Cooperação* as target
- **THEN** its 14 activities now have *Cooperação* as main or secondary focus as before
- **AND** the focus is deleted

#### Scenario: Move would duplicate
- **WHEN** an activity has the deleted focus as secondary and the target as main
- **THEN** its secondary focus becomes empty
