---
title: Recognise the anti-patterns that break a shared model
description: Name the seven design mistakes that break a shared model, and know the indicator that reveals each one.
id: BP-0116
domain: D.KNO.ONT
type: anti-pattern
roles: [planner, reviewer, any]
stage: [plan, build, verify]
status: draft
version: 2.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8]
updated: 2026-12-01
reviewed: 2026-12-01
review_by: 2027-12-01
related: [BP-0024, BP-0031, BP-0068, BP-0074, BP-0111, BP-0112]
superseded_by: null
sources:
  - title: "Palantir Foundry — Ontology design: Anti-patterns"
    url: https://www.palantir.com/docs/foundry/ontology/ontology-anti-patterns/
    note: "All eight rules: each anti-pattern with its causes, indicators, impact table and remedy, including the numeric indicators for action sprawl and the god object"
  - title: "Palantir Foundry — Ontology design: Best practices"
    url: https://www.palantir.com/docs/foundry/ontology/ontology-best-practices/
    note: "The remedies named in each rule, including the composition-over-hierarchy and curate-properties guidance"
---
The same design mistakes recur in shared models. Each one is reasonable when it is made and expensive after the model is large. A team sees them early only when it has a name for each one and knows the indicator that reveals it.

This practice is a catalogue. Use it in design review and when a consumer reports that the model is hard to use; the indicator tells you which anti-pattern you are looking at, and the rule tells you the remedy.

## Rules

1. **MUST NOT** create one type per source system (System Silos); the remedy is [BP-0112](/knowledge-modelling/ontology/model-the-domain-not-the-source-systems/)'s single merged type. Indicator: the same entity exists once per source system.
2. **MUST NOT** expose technical columns as properties (Kitchen Sink); the remedy is [BP-0112](/knowledge-modelling/ontology/model-the-domain-not-the-source-systems/)'s property curation. Indicator: ETL, audit or internal-id columns appear as properties.
3. **MUST NOT** let each department build its own version of a shared entity (Department Silos); create one type and use properties and links for department-specific data.
4. **MUST NOT** let one type represent several distinct entities (God Object); the remedy is [BP-0112](/knowledge-modelling/ontology/model-the-domain-not-the-source-systems/)'s split, with shared shape as an interface. Indicators: mostly-null properties, meaning that changes with a `type` field, "what kind of X is this?".
5. **MUST NOT** use one mechanism for every problem (Golden Hammer); match the layer to the job, and check before defaulting to the one the team knows.
6. **MUST NOT** create one operation per property (Action Sprawl); the remedy is [BP-0115](/knowledge-modelling/ontology/design-writes-as-named-business-operations-not-field-edits/)'s business operation. Indicator: more than ten operations for one entity.
7. **MUST NOT** model each version of an entity as a separate record or type (Time Machine); [BP-0031](/knowledge-modelling/knowledge-graphs/build-agent-knowledge-graphs/) states the rule. Indicator: record count grows with changes, not entities.
8. **MUST NOT** name elements vaguely or misleadingly (Misnomer); use specific, qualified, self-documenting names, and treat frequent "what does this mean?" questions as the indicator.

## When to apply

- Design review of a new or extended model.
- When a consumer reports that the model is hard to navigate or slow to query.
- When the same concept, operation or report has been built more than once.
- When a team is choosing which mechanism should carry a piece of work.

## Procedure

1. Walk the model and score each anti-pattern against its indicator.
2. For each hit, record the indicator and the affected types, properties or operations.
3. Apply the remedy in the matching rule; prefer one refactor that removes several hits.
4. Re-run the design validation set ([BP-0121](/knowledge-modelling/ontology/validate-a-shared-model-with-real-questions-people-and/)) to confirm the remedy helped.

## Examples

**God Object.** An `Asset` type represents trucks, software licences, property and financial instruments. It has 150 properties, most null for any one record, and `value`, `location` and `status` mean different things by `assetType`. Remedy: split into `Equipment`, `Vehicle`, `Software License`, `Property`, `Financial Instrument`, with a `Depreciable Asset` interface for the shared fields.

**Action Sprawl.** An `Employee` type has 25 operations: `Update Employee First Name`, `Update Employee Last Name`, and so on. Remedy: two operations, `Update Employee Contact Information` and `Transfer Employee to New Department`.

**Time Machine.** Contracts exist as `Contract v1`, `Contract v2` and `Contract v3`, with links copied across each version. Remedy: one `Contract` record for current state, linked `Contract Amendment` records for history.

## Anti-patterns

- Renaming an anti-pattern without changing the design.
- Fixing one hit in one type while the same concept remains duplicated elsewhere.
- Treating the catalogue as a checklist to satisfy rather than a set of indicators to read.
- Adding a fourth copy of a concept because a refactor was deferred.

## Checklist

- [ ] No type exists per source system
- [ ] No technical columns are exposed as properties
- [ ] No shared entity has a department-specific copy
- [ ] No type mixes distinct entities
- [ ] No single mechanism carries every kind of work
- [ ] No entity has more than ten write operations
- [ ] No entity is versioned as copies
- [ ] No vague or misleading names remain
