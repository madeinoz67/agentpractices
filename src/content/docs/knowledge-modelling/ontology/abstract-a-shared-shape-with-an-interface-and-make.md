---
title: Abstract a shared shape with an interface and make consumers target it
description: Capture a shared shape as an interface, and make consumers, operations and queries target the interface rather than a concrete type.
id: BP-0117
domain: D.KNO.ONT
type: pattern
roles: [planner, implementer]
stage: [plan, build, operate]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7]
updated: 2026-11-30
reviewed: 2026-11-30
review_by: 2027-11-30
related: [BP-0031, BP-0071, BP-0105, BP-0112]
superseded_by: null
sources:
  - title: "Palantir Foundry — Interfaces: overview"
    url: https://www.palantir.com/docs/foundry/interfaces/interface-overview/
    note: "An interface as an abstract shared shape that workflows and consumers target, and what distinguishes it from a concrete, instantiable type: rules 1 and 2"
  - title: "Palantir Foundry — Interfaces: implement an interface"
    url: https://www.palantir.com/docs/foundry/interfaces/implement-interface/
    note: "Application code written against the interface as an API layer rather than every implementing type: rule 2"
  - title: "Palantir Foundry — Interfaces: extend an interface"
    url: https://www.palantir.com/docs/foundry/interfaces/extend-interface/
    note: "An interface inherits the shape of the interfaces it extends, and may extend several: rule 3"
  - title: "Palantir Foundry — Interfaces: edit an interface definition"
    url: https://www.palantir.com/docs/foundry/interfaces/edit-interface-definition/
    note: "Every interface change can break downstream applications and does break implementations, and the version-and-migrate path: rules 4 and 5"
  - title: "Palantir Foundry — Interfaces: action type constraints"
    url: https://www.palantir.com/docs/foundry/interfaces/interface-action-type-constraints/
    note: "Constraints describe the shape of a capability and do not define execution logic or behaviour: rule 6"
---
Duplicated shapes rot. Three types carry `lastInspectionDate` and each gets its own copy of the same operation, so a change is made three times and one copy is always missed. An interface captures the shape once, and a consumer written against it keeps working when a new type implements it.

The pattern is composition over hierarchy. A type implements the capability it has rather than inheriting from a type it resembles, and consumers, operations and queries are written against the capability.

## Rules

1. **MUST** define an interface when two or more types share properties, links or operation shapes, rather than duplicating them in each type.
2. **MUST** write consumers, operations and queries against the interface, not against a concrete type, so a new implementer is compatible without a refactor.
3. **MUST** compose by extension and implementation; a type may implement several interfaces and an interface may extend several, and **MUST NOT** duplicate a shared shape instead.
4. **MUST** add a new member to an interface as optional when existing implementers cannot be updated in the same change.
5. **MUST** treat any change to an interface as breaking: update every implementer and consumer together, or publish a new version and migrate.
6. **MUST NOT** claim an interface constrains behaviour; it constrains shape only, and the semantics of each implementer still need review.
7. **SHOULD** model a link between abstractions when either end has many concrete types, so the relationship is expressed once.

## When to apply

- When two or more types share properties, links or operations.
- When a workflow must serve several similar types without being rebuilt for each.
- When a new type is about to be added to a family that already exists.
- When a change to a shared property must be made in several places.

## Procedure

1. Identify the shared properties, links and operation shapes across the types.
2. Define the interface with those members; keep the type-specific members on the implementing types.
3. Move consumers, operations and queries to target the interface.
4. Mark new members optional if implementers cannot change at the same time.
5. Record the support limits of the platform, and where a workflow must still be duplicated, do so and note it for consolidation.
6. Review the semantics of each implementer separately; the interface guarantees the shape, not the meaning.

## Examples

```
Avoid                                      Prefer
Vehicle                                    Interface: Inspectable
  lastInspectionDate                         lastInspectionDate
  inspectionStatus                           inspectionStatus
  (Schedule Vehicle Inspection)              (shared: Schedule Inspection)

Equipment                            →     Vehicle implements Inspectable
  lastInspectionDate                         make, model, mileage
  inspectionStatus
  (Schedule Equipment Inspection)            Equipment implements Inspectable
                                             serialNumber, warrantyExpiry
Facility
  lastInspectionDate                         Facility implements Inspectable
  inspectionStatus                           address, capacity
  (Schedule Facility Inspection)

(three copies of the same shape)           (one shape, one operation, three types)
```

A scheduling workflow written against `SchedulableResource` serves arenas, rooms and vehicles. One written against `Vehicle` needs a new build for each.

## Anti-patterns

- An interface created for a single implementer, adding a layer with no reuse.
- Consumers that switch on the concrete type instead of using the interface.
- A required member added to an interface while implementers are left to break.
- An interface treated as a guarantee of behaviour, so a new implementer silently means something different.
- A deep chain of interfaces used to model taxonomy when several small capabilities would be clearer.

## Checklist

- [ ] Every shared shape is an interface rather than a copy
- [ ] Consumers, operations and queries target the interface
- [ ] Composition is by implementation and extension, not duplication
- [ ] New members are optional where implementers cannot change at once
- [ ] Every interface change is treated as breaking, with a version path
- [ ] Shape and behaviour are not conflated
