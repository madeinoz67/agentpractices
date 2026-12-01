---
title: Answer impact from lineage, and roll back rather than patch
description: Record lineage, query it before a change, roll a bad build back to a transaction, and surface staleness on the artefact.
id: BP-0133
domain: D.OPS.OBS
type: guideline
roles: [planner, reviewer, implementer]
stage: [plan, verify, operate]
status: draft
version: 1.0.0
updated: 2026-12-01
reviewed: 2026-12-01
review_by: 2027-06-01
related: [BP-0051, BP-0119, BP-0040, BP-0060]
superseded_by: null
sources:
  - title: "Palantir Foundry — Data lineage: dataset rollback"
    url: https://www.palantir.com/docs/foundry/data-lineage/dataset-rollback/
    note: Rolling back to an earlier transaction, preserving incrementality, and the partial-rollback hazard behind rules 3-5
  - title: "Palantir Foundry — Data lineage: overview"
    url: https://www.palantir.com/docs/foundry/data-lineage/overview/
    note: Lineage as the record of what a change affects (rules 1 and 2)
  - title: "Palantir Foundry — Data lineage: stale datasets"
    url: https://www.palantir.com/docs/foundry/data-lineage/stale-datasets/
    note: Staleness as a property of the artefact (rule 6)
---

A schema change is made without knowing who consumes the data. A bad build is fixed by editing rows in place, which leaves the history wrong and the incrementality broken. Staleness is discovered by a consumer, not by the system. The organisation then cannot say which version a decision used.

The rules below make impact answerable before the change, and make recovery a matter of restoring a known transaction rather than editing around the damage.

## Rules

1. **MUST** record lineage for every derived artefact, so the consumers of a change are discoverable before the change is made.
2. **MUST** query lineage before a schema or logic change and name every consumer and its owner.
3. **MUST** roll a bad build back to a known transaction instead of patching data in place.
4. **MUST** preserve incrementality through a rollback, or force a deliberate snapshot when there is no earlier transaction.
5. **MUST NOT** leave a partial rollback; complete the intended rollback, or complete the snapshot first and then roll back.
6. **SHOULD** surface staleness on the artefact itself, not only in a monitoring console.

## When to apply

- A schema, logic or access policy changes on shared data
- A build produces wrong output
- A consumer reports a number that does not reconcile
- A model or report depends on a dataset

## Procedure

1. Record lineage for every derived artefact.
2. Before a change, query lineage and name every consumer and its owner.
3. Roll a bad build back to a known transaction instead of patching data.
4. Preserve incrementality through the rollback, or force a deliberate snapshot when no earlier transaction exists.
5. Never leave a partial rollback: complete it, or complete the snapshot first.
6. Surface staleness on the artefact itself, where its consumers look.

## Examples

A column is renamed. Lineage shows two applications, a model's training input and one exported report read it; all four owners are named before the change is made.

A bad transform writes wrong rows. The dataset is rolled back to the transaction before the bad build, incrementality is preserved, and the next build resumes from the restored state.

## Anti-patterns

- Changing a schema and finding the consumers afterwards.
- Editing rows in place to fix a bad build.
- A rollback that leaves the dataset half-restored.
- Staleness visible only in a monitoring console.
- A consumer nobody can name.

## Checklist

- [ ] Lineage is recorded for every derived artefact
- [ ] Consumers and owners are named before a change
- [ ] Bad builds are rolled back, not patched
- [ ] Incrementality survives the rollback
- [ ] No partial rollback is left
- [ ] Staleness is visible on the artefact
