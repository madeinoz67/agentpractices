---
title: Test an access change before it lands
description: Simulate a propagating control's blast radius, test decisions with an emulated reduced identity, and audit searches of the audit record.
id: BP-0135
domain: D.SEC.PRV
type: guideline
roles: [implementer, reviewer, planner]
stage: [plan, verify, operate]
status: draft
version: 1.0.0
updated: 2026-12-01
reviewed: 2026-12-01
review_by: 2027-06-01
related: [BP-0120, BP-0032, BP-0040]
superseded_by: null
sources:
  - title: Palantir Foundry — Protecting sensitive data
    url: https://www.palantir.com/docs/foundry/security/protecting-sensitive-data/
    note: Markings propagate along lineage, so applying one can lock out downstream users and should be simulated first (rule 1)
  - title: Palantir Foundry — Emulation mode
    url: https://www.palantir.com/docs/foundry/security/emulation-mode/
    note: A session scoped to a subset of your groups and markings, to test behaviour rather than infer it (rule 2)
  - title: Palantir Foundry — Classification-based access controls
    url: https://www.palantir.com/docs/foundry/security/classification-based-access-controls/
    note: Classification can hide data while the dataset's existence and metadata stay visible (rule 3)
  - title: Palantir Foundry — Monitor audit logs
    url: https://www.palantir.com/docs/foundry/security/monitor-audit-logs/
    note: Intent-level categories remove the need to know service or event names (rule 6)
  - title: Palantir Foundry — Audit Explorer overview
    url: https://www.palantir.com/docs/foundry/security/audit-explorer-overview/
    note: Searching the audit record is itself logged (rule 5)
---

Access changes are applied and their effect discovered afterwards. A restrictive control propagates down a pipeline and locks out a downstream team. A policy is reasoned about instead of tested. Nobody notices that metadata still reveals a resource's existence, and the audit record itself is searched with no trace of who searched it.

The rules below make an access change something you exercise before you ship it.

## Rules

1. **MUST** simulate the blast radius before applying or removing a control that propagates, and name the consumers it will reach.
2. **MUST** test each access decision with an emulated reduced identity, not by reasoning from the policy.
3. **MUST** decide discoverability separately from data access, because metadata and the existence of a resource can remain visible when the data itself is not.
4. **MUST** express access rules as allow rules only, and **MUST NOT** express them as a negation over a membership or attribute.
5. **MUST** log every search and export of the audit record, so that use of the audit data is itself auditable.
6. **SHOULD** keep audit categories at the level of intent rather than product or event name, so an analyst can search behaviour without knowing the system's architecture.

## When to apply

- Applying or removing a control that propagates
- Changing a row or column policy
- Introducing a new role or grant
- Investigating why someone can or cannot see a resource

## Procedure

1. Map the consumers that a propagating control will reach, using lineage.
2. Simulate the change and record the blast radius before applying it.
3. Test the decision with an emulated reduced identity rather than reading the policy.
4. Decide separately whether the resource's existence and metadata should be visible.
5. Express every rule as an allow rule, and remove any negation.
6. Confirm that searching and exporting the audit record is itself logged.

## Examples

A marking is applied to a source dataset to protect one column. Lineage shows four derived datasets and two applications downstream; the simulation shows three teams would lose access. The change is scoped or a second marking is introduced before it is applied.

A policy is reviewed on paper and looks correct. An emulated session with only the requester's groups shows the requester can see every row, because one condition was written as a negation over a membership.

## Anti-patterns

- Reasoning about the policy instead of running it.
- Applying a propagating control without a blast-radius check.
- Treating metadata visibility as covered by data access.
- A negation over a group or attribute.
- Audit searches that leave no trace.

## Checklist

- [ ] Blast radius is simulated and recorded
- [ ] Decisions are tested with an emulated reduced identity
- [ ] Discoverability is decided separately from access
- [ ] Rules are allow-only
- [ ] Audit-record searches and exports are logged
