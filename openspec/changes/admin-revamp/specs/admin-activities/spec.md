## ADDED Requirements

### Requirement: Activity list at scale
The admin activity list SHALL page on the server (50 per page), search by name or reference-sheet code, and filter by approval state, format, focus, division, source and a missing item. It SHALL show for each activity its name, approval state, code and what it lacks. The approval filter SHALL be read from the address (so the dashboard can link to the pending list); the other filters are kept in the page.

#### Scenario: Filter by format and approval
- **WHEN** an admin filters by format *Jogo* and state *Pendentes*
- **THEN** only unapproved activities with that format are listed, with the total

#### Scenario: Dashboard link
- **WHEN** an admin opens the pending count on the dashboard
- **THEN** the list opens with the pending filter on

### Requirement: Completeness indicator
Each activity SHALL show which of these it lacks: image, educational objectives, format, main focus and risk analysis (a missing physical or psychological level). An activity for Dirigentes only SHALL NOT be missing objectives, since Dirigentes have none of their own. The list SHALL filter by a missing item.

#### Scenario: Missing objectives
- **WHEN** an activity for the Escoteiros has no educational objectives
- **THEN** its row shows that objectives are missing and the missing-objectives filter includes it

#### Scenario: Dirigentes only
- **WHEN** an activity is only for Dirigentes
- **THEN** it is not reported as missing objectives

### Requirement: Bulk actions
An admin SHALL select activities and approve, unapprove or delete up to 200 of them in one action. The page SHALL ask for confirmation stating the number before a delete, the system SHALL apply the action in one transaction, and the page SHALL report how many were changed (an activity that already had the target state is not counted). A delete SHALL be refused as a whole with 409, naming the activities that block it, when any of them is used in a program. A non-admin SHALL receive 403.

#### Scenario: Bulk approve
- **WHEN** an admin selects 12 unapproved activities and chooses approve
- **THEN** all 12 become approved and the page says 12 were changed

#### Scenario: Bulk delete with a used activity
- **WHEN** one of the selected activities is in a program
- **THEN** the request returns 409 naming that activity and how many programs use it
- **AND** none of the selected activities is deleted

### Requirement: Duplicate an activity
An admin SHALL duplicate an activity into a new unapproved activity with the same content and relations (age groups, group sizes, locations, objectives with their behaviours, SDGs and desafios) and a name ending in " (cópia)". The copy SHALL have no external id and no program references.

#### Scenario: Duplicate
- **WHEN** an admin duplicates an approved activity
- **THEN** a new unapproved activity exists with the same relations and no external id

### Requirement: Delete shows what depends on the activity
Before a single delete the admin SHALL see how many programs use the activity and how many ratings and edit suggestions it has, and SHALL be told that ratings and suggestions are deleted with it.

#### Scenario: Used in programs
- **WHEN** an admin starts deleting an activity that is in 3 programs
- **THEN** the confirmation says it is used in 3 programs
