## ADDED Requirements

### Requirement: Usage page is reached from the statistics area
The admin *Estatísticas* group and the statistics tabs SHALL link to the usage page alongside coverage and ranking, with the same admin-only rule and the same figures, and the usage page keeps its address. The usage views SHALL stay behind the `usage-tracking` feature; with it off, coverage and ranking SHALL remain available and no usage link is shown.

#### Scenario: Tracking on
- **WHEN** an admin opens the statistics area with `usage-tracking` on
- **THEN** a Utilização tab leads to the usage page

#### Scenario: Tracking off
- **WHEN** the `usage-tracking` feature is off
- **THEN** *Estatísticas* shows coverage and ranking and no usage view
