## Purpose

Stores the reviewer's proposals and lets an admin accept or reject each finding in the admin area, with an audit trail and protection against applying a proposal to an activity that changed since.

## ADDED Requirements

### Requirement: Proposals and runs are stored
The system SHALL store each review run (who started it, selector, rubric version, model, counts, cost) and one proposal per activity and run, holding its findings and a snapshot marker of the activity at review time. A proposal SHALL have a status of pending, partly decided, accepted, rejected, stale or no change.

#### Scenario: A run creates proposals
- **WHEN** the agent submits the review of an activity
- **THEN** a proposal is stored with its findings, the run, the rubric version and the activity snapshot marker

#### Scenario: Resubmitting the same activity in a run
- **WHEN** the agent submits the same activity twice in one run
- **THEN** the second submission replaces the first while it is still pending

### Requirement: Access is limited to admins and the review token
The review API and the admin screen SHALL be available only to admins and, for the agent's routes, to a request carrying the review service token. The token SHALL be compared server-side in constant time, SHALL give access to the review routes only, and SHALL never be exposed to the browser. When the `activity-review` feature is off, the routes SHALL answer 404 and the screen SHALL not exist.

#### Scenario: Member tries to open the screen
- **GIVEN** a signed-in member who is not an admin
- **WHEN** they open `/admin/revisoes`
- **THEN** they see the access-denied page

#### Scenario: Wrong token
- **WHEN** a request to the review API carries a wrong token
- **THEN** it is refused and nothing is stored

#### Scenario: Feature off
- **GIVEN** `activity-review` is not listed in `FEATURES`
- **WHEN** any review route or the screen is requested
- **THEN** it answers 404

### Requirement: Admin screen to review proposals
Admins SHALL see a list of proposals filterable by status, dimension, severity, confidence, source (rule or model), age group and run, with counts. Opening a proposal SHALL show the activity, each finding with the current value next to the suggestion, the rationale and the confidence. The screen SHALL be usable on a phone and in all three languages (the review text stays in Portuguese).

#### Scenario: Filter by severity
- **WHEN** an admin filters by high severity
- **THEN** only proposals with a high-severity finding are listed

#### Scenario: Compare before accepting
- **WHEN** an admin opens a finding that suggests removing an objective
- **THEN** the objective's code and text are shown with the rationale
- **AND** accept and reject are available

### Requirement: Accept or reject each finding
An admin SHALL be able to accept or reject each finding, or accept or reject all findings of a proposal. Accepting SHALL apply the change through the same validation as a manual admin edit and SHALL record who decided and when. Rejecting SHALL store the decision and an optional reason without changing the activity. A decided finding SHALL NOT be decided again.

#### Scenario: Accept an objective removal
- **WHEN** an admin accepts a finding that removes objective 4C.2
- **THEN** the activity no longer links 4C.2
- **AND** the finding shows the admin and the time of the decision

#### Scenario: Reject with a reason
- **WHEN** an admin rejects a finding and writes "o objetivo aplica-se no debriefing"
- **THEN** the activity is unchanged
- **AND** the reason is stored with the finding

#### Scenario: Invalid accepted change
- **GIVEN** a suggestion that would break an activity rule (for example removing the only objective)
- **WHEN** an admin accepts it
- **THEN** the change is refused with a Portuguese message and the finding stays pending

#### Scenario: Challenges follow the objectives
- **GIVEN** an accepted objective change that alters which challenges the activity supports
- **WHEN** the admin then opens the challenge finding
- **THEN** it shows the challenges recalculated from the current objectives

### Requirement: Stale proposals cannot be applied
A proposal SHALL be marked stale when the activity was edited after the review. Findings of a stale proposal SHALL be viewable but SHALL NOT be accepted. Reviewing the activity again SHALL create a new proposal.

#### Scenario: Activity edited after review
- **GIVEN** a pending proposal for an activity that an admin then edited
- **WHEN** the admin opens the proposal
- **THEN** it is marked stale and accept is disabled
- **AND** the screen offers to review the activity again

### Requirement: Decisions are recorded as history
Accepted and rejected findings SHALL be kept with the decider, time, reason and the rubric version, and SHALL be exportable as a table, so they can later be used to measure the rubric. Deleting an activity SHALL remove its proposals.

#### Scenario: Acceptance rate
- **WHEN** an admin views the summary of a run
- **THEN** it shows how many findings were accepted, rejected and pending, per dimension
