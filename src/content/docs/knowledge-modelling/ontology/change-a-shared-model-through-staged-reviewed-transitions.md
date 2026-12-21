---
title: Change a shared model through staged, reviewed transitions
description: Change a shared model on a branch, merge it by reviewed proposal after a migration is defined, and migrate it with its consumers.
id: BP-0119
domain: D.KNO.ONT
type: guideline
roles: [planner, reviewer, orchestrator]
stage: [plan, build, verify, operate]
status: draft
version: 1.1.2
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9]
updated: 2026-11-30
reviewed: 2026-11-30
review_by: 2027-11-30
related: [BP-0035, BP-0078, BP-0036, BP-0040, BP-0105, BP-0112]
superseded_by: null
sources:
  - title: "Palantir Foundry — Ontologies: branching the ontology"
    url: https://www.palantir.com/docs/foundry/ontologies/branching-ontology/
    note: "Branches, protected resources, proposals, and the approval-authority distinction that means a reviewer list is not the gate: rules 1, 2 and 4"
  - title: "Palantir Foundry — Ontologies: review ontology proposals"
    url: https://www.palantir.com/docs/foundry/ontologies/review-ontology-proposals/
    note: "A proposal as the pull-request equivalent for model changes: rules 1 and 2"
  - title: "Palantir Foundry — Object edits: schema migrations"
    url: https://www.palantir.com/docs/foundry/object-edits/schema-migrations/
    note: "Saving is blocked until a migration is defined for a breaking change: rule 3"
  - title: "Palantir Foundry — Ontology Manager: restore changes"
    url: https://www.palantir.com/docs/foundry/ontology-manager/restore-changes/
    note: "Per-resource version history, and what restoring one entry reverts: rule 7"
  - title: "Palantir Foundry — Ontology: scenarios and merge"
    url: https://www.palantir.com/docs/foundry/ontology/overview-ontology-scenario/
    note: "A sandbox that stages edits and merges them as one transaction, with looser criteria inside the sandbox: rule 8"
---
A shared model has consumers, and an in-place schema change breaks them without warning. A property is renamed on a Tuesday morning; three applications and two agent tools still use the old name, and nobody knows who owns them. The first evidence of the break is a downstream failure.

Apply change control to the model itself: a branch, a reviewed proposal, a migration that must exist before a breaking change can land, and a stated dependency closure. Data-level what-ifs are staged the same way and merged as one reviewed transaction.

## Rules

1. **MUST** make schema changes on a branch and merge them only through a reviewed proposal.
2. **MUST NOT** edit a protected resource in place.
3. **MUST** block a breaking change until a migration is defined for every affected consumer.
4. **MUST** require approval from a principal other than the author for a schema change, and **MUST NOT** treat a reviewer list as the approval gate.
5. **MUST** measure who uses a resource before changing it, and deprecate with a reason, a deletion deadline and a replacement before deleting.
6. **MUST** migrate with the full dependency closure, freeze the schema for the migration and soak period, and rehearse any one-way permission migration first.
7. **MUST** keep per-resource version history and make restore an explicit, audited action rather than an implicit undo.
8. **MUST** stage data-level what-if changes in a sandbox and merge them as one reviewed transaction; a what-if that informed a decision **MUST** be persisted and governed like the decision.
9. **MUST NOT** rebase a staged change without recording that its base moved, because the reviewed state may no longer be the state that is merged.

## When to apply

- Any model with more than one consumer, including agent tools and applications.
- Before a rename, a type split, a cardinality change or a property removal.
- Before migrating a model between containers, permission models or storage backends.
- When a team wants to stage a data change and review the result before it lands.

## Procedure

1. Read usage for the resource: which applications, agents and reports depend on it, and when they last ran.
2. Create a branch from the current main state and make the change there.
3. Define the migration for every consumer the change affects; a breaking change does not save without one.
4. Obtain approval from someone other than the author, and record who approved what.
5. Freeze the schema, migrate the dependency closure, and soak before closing the change.
6. For a data-level change, stage it in a sandbox, review the staged state, and merge as one transaction.
7. Record any rebase and the new base; re-review if the reviewed state changed.

## Examples

A property `customer_name` is split into `firstName` and `lastName`. The change does not save until the migration names every consumer that reads `customer_name` and states how each one moves. The report that depends on it, the agent tool that filters on it, and the downstream export all appear in the migration list.

A pricing what-if adds a 4% increase across a product set. The analyst stages the edits in a sandbox, a reviewer inspects the staged records, and the merge applies them as one transaction. The persisted scenario remains as the record of the decision.

## Anti-patterns

- Editing a protected resource in place because a branch was slower.
- A reviewer list used as the approval gate, so the author or anyone with edit rights can self-approve.
- A breaking change saved with a warning instead of a migration.
- Migrating one resource and leaving the types linked to it behind.
- An automatic rebase that changes the base without telling the reviewer.
- A what-if deleted after the meeting, leaving the decision with no evidence.

## Checklist

- [ ] Schema changes are made on a branch and merged by reviewed proposal
- [ ] No breaking change lands without a migration
- [ ] Approval comes from a principal other than the author
- [ ] Usage is measured before the change
- [ ] Deprecation names a reason, a deadline and a replacement
- [ ] Migration covers the dependency closure, with a freeze and a soak period
- [ ] Per-resource history exists, and restore is explicit and audited
- [ ] Data what-ifs are staged and merged as one reviewed transaction
- [ ] Any rebase is recorded with its new base
