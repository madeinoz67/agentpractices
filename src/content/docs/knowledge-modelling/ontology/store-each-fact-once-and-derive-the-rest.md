---
title: Store each fact once and derive the rest
description: Store each fact in one place, derive values that depend on links or writes, and document every deliberate copy.
id: BP-0114
domain: D.KNO.ONT
type: guideline
roles: [planner, implementer]
stage: [plan, build, operate]
status: draft
version: 1.0.1
rule_ids: [R1, R2, R3, R4, R5, R6, R7]
updated: 2026-11-30
reviewed: 2026-11-30
review_by: 2027-11-30
related: [BP-0031, BP-0012, BP-0011, BP-0111]
superseded_by: null
sources:
  - title: "Palantir Foundry — Ontology design: Structural guidance"
    url: https://www.palantir.com/docs/foundry/ontology/ontology-structural-guidance/
    note: "Normalization, pre-computed versus dynamically derived values, the staleness anti-patterns and the performance guidance: rules 1 to 6"
  - title: "Palantir Foundry — Ontology: derived properties"
    url: https://www.palantir.com/docs/foundry/ontology/derived-properties/
    note: "Derived values stay correct as the underlying data changes, and two users can see different values for the same derived property: rules 2 and 7"
  - title: "Palantir Foundry — Ontology: derived properties reference"
    url: https://www.palantir.com/docs/foundry/ontology/derived-properties-reference/
    note: "Relative cost of each aggregation and the filter-before-aggregate guidance behind rule 6"
---
A copy of a fact drifts. A value copied from a linked object, or a count that a person or an agent keeps by hand, stays correct only until the next write that forgets it. The failure is silent: no error, no gate, and two values that both look authoritative.

Keep one source of truth per fact. Values that depend on stable inputs are computed upstream; values that depend on links or on writes are derived at read time; and any deliberate copy carries the evidence that keeps it honest.

## Rules

1. **MUST** store each fact in exactly one place, on the type where it semantically belongs, and reach it from elsewhere by a link.
2. **MUST** compute a value in the upstream pipeline when its inputs are stable and updated in the same job, and derive it at read time when it depends on linked objects or on writes made through the model.
3. **MUST NOT** maintain a count, sum or aggregate by hand in a property when the model can derive it from links.
4. **MUST** ensure every writer that can change a stored value also updates it, or make the value derived instead; an action path that forgets is a defect, not an operational risk.
5. **MUST** document every deliberate denormalisation with its source of truth, the reason for the copy and the strategy that keeps it in sync.
6. **SHOULD** keep derivation chains shallow, avoid deriving a value from another derived value, and measure query cost as the model grows.
7. **SHOULD** disclose when a derived value is viewer-relative: under row-level restrictions two consumers can see different values for the same field on the same record, and that breaks comparison, caching and export.

## When to apply

- When a type needs a value that another type already holds.
- When an aggregate, count or status appears on a record and changes with other records.
- When a property is updated by more than one path.
- When a value is expensive to compute and someone proposes caching it.

## Procedure

1. For each property, name the single place the fact belongs, and ask whether every write path can reach it.
2. If the inputs are stable and arrive in the same job, compute the value in the pipeline.
3. If the value depends on linked records or on model writes, derive it at read time.
4. If performance forces a stored copy, record the source of truth, the reason and the update strategy on the type, and add a check that the copy matches.
5. Review derivation depth and query cost as the model grows; a filter on the linked set before aggregation is usually cheaper than a wider derivation.

## Examples

```
Manager                              Manager
  directReportCount: 5                 directReportCount (derived):
  (updated by every join and             counts linked Employee records
   leave; one path forgets)              at query time

Employee                             Employee
  managerName: "Alice"                 manager (link to Manager)
  (breaks when the manager             (the name is read from the
   is renamed)                         linked record)
```

`fullName` = `firstName` + `lastName` is stable and arrives in the same job, so the pipeline computes it. A count of direct reports changes when records are reassigned through actions, so it is derived.

Where a value must be stored for performance, the type carries its source of truth and the check that keeps the copy current.

## Anti-patterns

- The same value stored as a property on several types, with no record of which one wins.
- A count maintained by every action path, with one path that silently skips it.
- Deriving a value from another derived value until the cost and the failure surface are both unknown.
- A derived value treated as shared truth when row-level restrictions make it viewer-relative.
- Caching a value because it is expensive, without a stated update strategy.

## Checklist

- [ ] Each fact is stored in exactly one place
- [ ] Values with stable inputs are computed upstream
- [ ] Values that depend on links or writes are derived
- [ ] No aggregate is maintained by hand
- [ ] Every stored copy names its source of truth and its update strategy
- [ ] Viewer-relative values are disclosed
