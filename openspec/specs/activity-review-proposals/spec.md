# activity-review-proposals Specification

## Purpose

Stores the reviewer's proposals and lets an admin accept or reject each finding in the admin area, with an audit trail and protection against applying a proposal to an activity that changed since.

## Requirements

### Requirement: Proposals and runs are stored
The system SHALL store each review run (who started it, model, rubric version, requested, completed and failed counts, tokens, status, error) and one proposal per activity and run, holding its findings and the activity's last-update time at review time. A proposal SHALL have a status of pending, decided, no change or failed. Deleting an activity SHALL remove its proposals.

#### Scenario: A batch creates proposals
- **WHEN** an activity is reviewed
- **THEN** a proposal is stored with its findings, the run, and the activity's update time at review

#### Scenario: Review with nothing to propose
- **WHEN** an activity is reviewed and nothing is found
- **THEN** its proposal has the status "no change" and no findings

### Requirement: Access is limited to reviewers and the feature flag
The review API and the admin screen SHALL be available only to admins, and, when `REVIEWER_EMAILS` is set, only to the admins named in it. When the `activity-review` feature is off, the routes SHALL answer 404 and the screen SHALL not exist. The model key SHALL stay on the server and never be exposed to the browser.

#### Scenario: Member tries to open the screen
- **GIVEN** a signed-in member who is not an admin
- **WHEN** they open `/admin/revisoes`
- **THEN** they see the access-denied page

#### Scenario: Admin not on the allow-list
- **GIVEN** `REVIEWER_EMAILS` names other admins
- **WHEN** this admin tries to accept a finding
- **THEN** the request is refused and nothing changes

#### Scenario: Feature off
- **GIVEN** `activity-review` is not listed in `FEATURES`
- **WHEN** any review route or the screen is requested
- **THEN** it answers 404

### Requirement: Admin screen to review proposals
The screen `/admin/revisoes` SHALL show counters (activities not yet reviewed, open findings, accepted, rejected), the per-dimension tally of accepted and rejected findings, tabs for open, decided and all proposals, and, per proposal, the activity, each finding with the current value next to the suggestion, its rationale, confidence and severity. Notes SHALL be shown but SHALL NOT be actionable. It SHALL be usable on a phone and in all three languages (the review text stays in Portuguese).

#### Scenario: Compare before accepting
- **WHEN** an admin opens a finding that suggests removing an objective
- **THEN** the objective's code and text are shown with the rationale
- **AND** accept and reject are available

#### Scenario: Decided proposals leave the open tab
- **WHEN** every actionable finding of a proposal has been decided
- **THEN** the proposal leaves the open tab and shows under decided

### Requirement: Accept or reject each finding
An admin SHALL be able to accept or reject each finding. Accepting SHALL apply the change in the same transaction as the decision, through the same validation as a manual admin edit, and SHALL record who decided and when. Rejecting SHALL store the decision and an optional reason without changing the activity. A decided finding SHALL NOT be decided again.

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

#### Scenario: Already decided
- **WHEN** a finding that was already decided is decided again
- **THEN** it is refused

### Requirement: Stale proposals cannot be applied
A finding SHALL NOT be accepted when the activity was edited after the review. The refusal SHALL say that the activity changed and must be reviewed again. Rejecting SHALL remain possible.

#### Scenario: Activity edited after review
- **GIVEN** a pending proposal for an activity that an admin then edited
- **WHEN** an admin tries to accept one of its findings
- **THEN** it is refused with a message that the activity changed after the review

### Requirement: Decisions are recorded as history
Accepted and rejected findings SHALL be kept with the decider, time and reason, and the run's rubric version, so they can be used to measure the rubric. The screen SHALL show, per dimension, how many findings were accepted and rejected.

#### Scenario: Acceptance rate
- **WHEN** an admin views the screen after a batch
- **THEN** it shows, per dimension, how many findings were accepted and rejected
