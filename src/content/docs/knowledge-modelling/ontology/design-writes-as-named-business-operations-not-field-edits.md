---
title: Design writes as named business operations, not field edits
description: Define each write as one validated transaction that represents a business operation, with declared side effects, conflict rejection and a bounded undo.
id: BP-0115
domain: D.KNO.ONT
type: guideline
roles: [planner, implementer]
stage: [plan, build, operate]
status: draft
version: 1.1.1
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10]
updated: 2026-11-30
reviewed: 2026-11-30
review_by: 2027-11-30
related: [BP-0111, BP-0040, BP-0069, BP-0032, BP-0059]
superseded_by: null
sources:
  - title: "Palantir Foundry — Action types: overview"
    url: https://www.palantir.com/docs/foundry/action-types/overview/
    note: "An action as a single transaction that changes one or more objects, so consumers think in objectives rather than property edits: rules 1 to 4"
  - title: "Palantir Foundry — Action types: submission criteria"
    url: https://www.palantir.com/docs/foundry/action-types/submission-criteria/
    note: "Validation at submission against live state, independent of permission to edit the action type: rule 5"
  - title: "Palantir Foundry — Action types: consistency and isolation"
    url: https://www.palantir.com/docs/foundry/action-types/consistency-guarantees/
    note: "All-or-nothing batch scoped to the store, write-write conflict rejection, and conflict detection that misses read-write anomalies: rules 7 and 8"
  - title: "Palantir Foundry — Action types: webhooks"
    url: https://www.palantir.com/docs/foundry/action-types/webhooks/
    note: "A writeback webhook runs before other rules and a failure leaves nothing changed: rule 6"
  - title: "Palantir Foundry — Action types: test run and reverts"
    url: https://www.palantir.com/docs/foundry/action-types/test-run/
    note: "A test run executes with the caller's permissions and fires external calls; a revert expires after the next edit: rules 9 and 10"
---
When each property has its own write operation, the consumer sees a long list of `Set` operations, one business task needs several submissions, and the audit trail divides into records that no longer say what happened. The operation also leaves validation, side effects, conflicts and undo undefined, so each caller invents them.

An operation is the unit a person or an agent actually chooses. The rules below make that unit a named business action with one transaction, one set of criteria, declared side effects and a stated limit on what can be undone.

## Rules

1. **MUST** define each write as one transaction that represents a named business operation, not as an update to a single property.
2. **MUST** bundle the changes that belong together into one operation and use optional parameters for the parts that vary, so a task is one submission rather than several.
3. **MUST NOT** maintain more than ten write operations for one entity; more than that is a sign the operations mirror CRUD rather than the business.
4. **MUST** name operations after the business action (`Transfer Employee`, `Approve Purchase Order`), and **MUST NOT** name them `Set Property` or `Update Property`.
5. **MUST** validate at submission against live state, and **MUST** keep admission criteria separate from permission to perform the operation, reporting which one refused.
6. **MUST** declare the operation's side effects and their order relative to the commit; a required external call that runs before commit and fails must leave nothing changed.
7. **MUST** apply the operation's changes atomically within the store, and **MUST** state what that atomicity excludes: notifications, webhooks and calls the handler makes are not covered.
8. **MUST** reject a write that conflicts with a concurrent change rather than overwriting it, and **MUST** retry only operations that are safe to repeat.
9. **MUST** provide a dry run and an undo.
10. **MUST** document the limits of both: a dry run may execute real external calls, and undo expires once the record is edited again.

## When to apply

- Any system of record that a person or an agent writes to.
- When callers chain several updates to complete one task.
- Before an agent receives write tools for a domain.
- When side effects, conflicts or reversibility have never been defined.

## Procedure

1. List the real business processes that change the data, and the decisions they represent.
2. Group the property changes each process makes into one operation, with parameters for the optional parts.
3. Name each operation after the business action, and remove operations that exist only to set one property.
4. Write the submission criteria against live state, and state separately who may perform the operation.
5. Declare each side effect and its position relative to commit; make the required external call a precondition where a failure must prevent the change.
6. State the atomic boundary and the conflict behaviour, including which operations may be retried.
7. Add a dry run and an undo, and record what each one does not cover.

## Examples

```
Avoid                                  Prefer
Update Employee First Name             Update Employee Contact Information
Update Employee Last Name        →       firstName, lastName, email, phone
Update Employee Email
Update Employee Phone

Update Employee Department             Transfer Employee to New Department
Update Employee Manager          →       newDepartment, newManager,
Update Employee Location                 newLocation, effectiveDate
```

An agent given twenty single-property tools performs a transfer with six calls, and any one of them can fail alone. An agent given `Transfer Employee` performs one validated submission that either lands or does not.

## Anti-patterns

- One operation per property, named after the property it sets.
- Validation left to the caller, so two callers enforce different rules.
- An external call made after the commit with no way to reverse the change if it fails.
- Atomicity claimed for the whole operation, including notifications and webhooks.
- An undo offered as a safety net when it expires at the next edit.
- Automatic retries on an operation that is not idempotent.

## Checklist

- [ ] Each write is one transaction with a business name
- [ ] Related changes are bundled, with parameters for optional fields
- [ ] No entity has more than ten write operations
- [ ] Validation runs at submission against live state
- [ ] Admission criteria and edit permission are separate and report which refused
- [ ] Side effects and their order relative to commit are declared
- [ ] The atomic boundary is stated, including what it excludes
- [ ] Conflicting writes are rejected, and retries are limited to safe operations
- [ ] A dry run and an undo exist, with their limits documented
