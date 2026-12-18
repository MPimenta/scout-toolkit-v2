# challenge-coverage Specification

## Purpose

How much of a challenge an activity covers, shown where people read activities and used by the automatic review checks, so a partial match (the activity contributes to the challenge) is told apart from a complete one (it fulfils it).

## Requirements

### Requirement: Coverage is derived, in three bands
The system SHALL measure the coverage of a challenge by an activity as the objectives the challenge requires, how many of them the activity has linked for the challenge's division, and which are missing. Dirigentes (leaders) SHALL use the objectives of the Clã. The band SHALL be **complete** when none is missing, **partial** when at least half are covered and some are missing, and **low** when fewer than half are covered. A complete and a partial coverage SHALL both count as a valid link; a low one SHALL NOT. Coverage SHALL NOT be stored: it is computed from the current links.

#### Scenario: Complete
- **GIVEN** a challenge that requires objectives A, B and C
- **WHEN** the activity has A, B and C linked for that division
- **THEN** the band is complete and nothing is missing

#### Scenario: Partial
- **GIVEN** a challenge that requires A, B and C
- **WHEN** the activity has A and B
- **THEN** the band is partial, 2 of 3 are covered and C is missing

#### Scenario: Low
- **GIVEN** a challenge that requires A, B, C and D
- **WHEN** the activity has only A
- **THEN** the band is low

#### Scenario: Follows the objectives
- **WHEN** an objective is added to or removed from the activity
- **THEN** the band of every linked challenge reflects it on the next read, with nothing to recompute

### Requirement: The activity page shows partial coverage
For each linked challenge, the activity page SHALL show its band. A partial challenge SHALL carry a text label with the counts (not colour alone) and SHALL list the missing objectives with their titles. A complete challenge SHALL look as it does without this requirement. The label SHALL be translated with the rest of the interface.

#### Scenario: Partial label
- **GIVEN** an activity linked to a challenge that requires 3 objectives and covers 2
- **WHEN** the activity page is opened
- **THEN** the challenge shows "Parcial: 2 de 3 objetivos"
- **AND** the missing objective is listed with its code and title

#### Scenario: Complete shows no label
- **WHEN** a linked challenge is complete
- **THEN** no partial label is shown

### Requirement: Automatic review suggests complete and partial links
The automatic checks of the activity review SHALL use the bands. A challenge that is not linked and is complete SHALL produce a suggestion to add it, with high confidence. When the activity has no complete challenge in a division, the checks SHALL also suggest adding the challenges of that division with the best partial coverage (at least half), with medium confidence, saying that the activity contributes and naming the missing objectives. A linked challenge that is partial SHALL produce no finding. A linked challenge that is low SHALL produce a suggestion to remove it. No challenge that is partial but not the best, and none that is low, SHALL be suggested.

#### Scenario: Not linked and complete
- **WHEN** a challenge is complete but not linked
- **THEN** the checks suggest adding it with high confidence

#### Scenario: Not linked, partial, and no complete challenge
- **GIVEN** an activity with no complete challenge in its division
- **AND** a challenge it covers 2 of 3 that is not linked, the best coverage in that division
- **WHEN** the automatic checks run
- **THEN** the checks suggest adding it with medium confidence
- **AND** the reason says the activity contributes and which objective is missing

#### Scenario: Partial, but the activity already has a complete challenge
- **GIVEN** the activity has a complete challenge in that division
- **WHEN** another challenge is partial and not linked
- **THEN** no finding is produced for it

#### Scenario: Linked and partial
- **WHEN** a linked challenge is partial
- **THEN** no finding is produced for it

#### Scenario: Linked and low
- **WHEN** a linked challenge is covered by fewer than half of its objectives
- **THEN** the checks suggest removing it

#### Scenario: Accepting a partial suggestion
- **WHEN** a reviewer accepts the suggestion to add a partial challenge
- **THEN** the link is created through the same validation as any accepted challenge suggestion
- **AND** the activity page shows it with the partial label

### Requirement: Existing proposals can receive the new suggestions
An admin SHALL be able to refresh the automatic checks of activities that already have a proposal. The refresh SHALL add the challenge findings that the proposal lacks, SHALL NOT change or delete any existing finding or decision, SHALL NOT re-raise a finding that matches one already on the proposal whatever its status, SHALL be safe to repeat, and SHALL NOT call a model. A proposal that gains a pending finding SHALL return to pending; a proposal that gains nothing SHALL keep its status. The refresh SHALL report how many findings it added and how many proposals it reopened.

#### Scenario: Finding added to a decided proposal
- **GIVEN** an activity whose proposal was decided before this requirement
- **AND** the activity now has a partial challenge to suggest
- **WHEN** an admin runs the refresh
- **THEN** the proposal gains that pending finding and becomes pending again
- **AND** its earlier findings and decisions are unchanged

#### Scenario: A rejected suggestion is not raised again
- **GIVEN** a proposal with a rejected suggestion to add challenge Y
- **WHEN** the refresh runs
- **THEN** it does not add that suggestion again

#### Scenario: Repeating the refresh
- **WHEN** the refresh is run again with no change to the activities
- **THEN** it adds nothing and reopens nothing

#### Scenario: Access
- **WHEN** a user who is not a reviewer calls the refresh
- **THEN** it is refused and nothing changes
