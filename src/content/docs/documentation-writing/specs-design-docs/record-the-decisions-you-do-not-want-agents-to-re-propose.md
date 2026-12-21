---
title: Record the decisions you do not want agents to re-propose
description: Keep numbered decision records in the repository with context, decision, status and consequences, a revisit condition, and superseded links, and make agents read and cite them before proposing a design.
id: BP-0150
domain: D.DOC.SPC
type: guideline
roles: [planner, implementer, reviewer]
stage: [plan, build]
status: draft
version: 1.1.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11]
updated: 2026-12-04
reviewed: 2026-12-04
review_by: 2027-06-03
related: [BP-0058, BP-0085, BP-0105, BP-0015]
superseded_by: null
sources:
  - title: Michael Nygard — Documenting Architecture Decisions
    url: https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions
    note: "The original ADR format: Context, Decision, Status and Consequences, numbered sequentially and never reused, with a reversed decision marked superseded and pointing at its replacement; behind rules 1, 2, 5 and 9."
  - title: adr.github.io — Architecture Decision Records
    url: https://adr.github.io/
    note: "The maintained conventions and tooling around the format, including superseding and the record-per-decision layout used in monorepos; behind rules 5 and 9."
---

An agent starts every task without the conversation that produced the current design. It proposes the approach that was rejected six weeks ago, with the same reasoning that was rejected with it, and it does so confidently because nothing in the repository says otherwise. A person then spends the meeting re-litigating a closed decision, or worse, agrees to it the second time because the reason it was declined is no longer recoverable.

The opposite failure is quieter and more expensive. A record written two years ago is read as current truth, and an agent builds against a decision the team has already reversed. The rule that fixes both is the same one: write the decision down where the code lives, say what would make it worth reopening, and when it changes, mark it superseded and point at the replacement rather than deleting the history.

## Rules

1. **MUST** keep architecture decision records in the repository, numbered sequentially, never reusing a number.
2. **MUST** write each record with Context (the forces at play), Decision (in active voice), Status, Date, and Consequences (positive, negative and neutral), in one or two pages.
3. **MUST** record the product-shaped "no" as well as the "yes": a rejected approach names the existing primitive or decision that already covers the need.
4. **MUST** give every record a revisit condition: the circumstance in which the decision should be reopened.
5. **MUST** mark a reversed decision superseded and link it to its replacement, keeping the original, rather than editing or deleting it.
6. **MUST** have an agent read the records that bear on a change before proposing a design, and cite the ones it honours or deliberately departs from.
7. **MUST** write or update the record in the same change that implements the decision, so record and code do not drift.
8. **MUST NOT** use a decision record in place of an issue or ticket: a ticket is work not yet done, a record is a commitment already made.
9. **SHOULD** keep a monorepo's records inside the project they govern, with only cross-project decisions at the root.
10. **MUST** add the record's path to the `adrs` list of every primitive it shapes, in the same change that writes it, so an agent reading the catalogue arrives at the decision ([BP-0152](/agent-engineering/context-memory/keep-a-primitives-catalogue-so-agents-reuse-what-exists/)).
11. **MUST** write the Context after the decision is made, describing what forced it, rather than as a design brief for the work it leads to.

## When to apply

Write a record for a decision that is expensive to reverse, that a future reader would otherwise have to guess at, or that you have already had to argue more than once. The strongest candidates are the "no"s: a rejected database, a rejected abstraction, a rejected third-party service. Those are the ones an agent will propose again.

Skip it for anything a reader can recover from the code or the tests. A record that restates what the type system enforces is noise, and it will be stale within a month.

In a monorepo, put the records next to the code they govern so a reader working in one project does not have to read the whole history of the other projects.

Do not write a record because a pull request shipped. A record that exists to justify a merge already made is history, not a decision, and it will not stop the next agent from re-proposing the alternative.

## Procedure

1. Create a `docs/decisions/` directory with a numbered template, starting at `0001`.
2. Write what forced the decision, what was decided, and what got better, worse and neither.
3. Add the revisit condition, as something a reader could recognise when it happens.
4. Add the record's path to the `adrs` list of each primitive it shapes, and link the record from the architecture document a reader will actually be looking at.
5. When a decision changes, write the new record and set the old one's status to superseded with a link to the new one.
6. Give agents the directory as part of their instructions, and require a citation in the plan for any record the change follows or breaks.
7. Review the records that have passed their revisit condition on a cadence.

## Examples

A record that captures a "no":

```markdown
# ADR 0014: No second feature-flag system

## Context

The worker service needs per-tenant switches. A vendor SDK is already used by the
web app, and a separate configuration service is available.

## Decision

We will use the existing `config/flags.yaml` register. We will not add a second
flag system or the vendor SDK.

## Status

Accepted. 2026-11-18.

## Consequences

One flag register to review, one removal check to maintain. Per-tenant switches
need a segment field in the register, which is a small extension. The SDK's
targeting rules remain unavailable.

## Revisit if

A tenant needs targeting finer than segment plus percentage, or the register
exceeds the cap in BP-0147.
```

A superseded pointer, which is what stops an agent following a stale record:

```markdown
## Status

Superseded by [ADR 0021](./0021-postgres-instead-of-sqlite.md).
```

An agent's plan, citing what it follows and what it breaks:

> Follows ADR 0014 (existing flag register). Breaks ADR 0009 (single-tenant
> session storage) because per-tenant switches need a tenant in the session
> key; this needs a new record before the change lands.

## Anti-patterns

- Editing an accepted record to say something else, which destroys the evidence of why the change happened.
- Writing a record after the work lands, so it describes what was built rather than what was decided.
- Restating the code in prose, which produces a record that goes stale silently.
- A record with no revisit condition, so it becomes permanent by accident.
- Keeping records in a wiki or a separate repository, so they are not attached to the commit they govern.
- Using a record to describe intended work. That is a ticket, and it belongs in the tracker.

## Checklist

- [ ] The record is in the repository and numbered sequentially
- [ ] It carries Context, Decision, Status, Date and Consequences in one or two pages
- [ ] A rejected approach names what already covers the need
- [ ] It has a revisit condition a reader would recognise
- [ ] A reversed decision is marked superseded and links to its replacement, not edited
- [ ] The agent read the bearing records and cited them in the plan
- [ ] The record was written or updated in the change that implemented it
- [ ] No record is being used in place of an issue
- [ ] The record's path is in the `adrs` list of every primitive it shapes
- [ ] The Context was written after the decision, not as a design brief
- [ ] A monorepo keeps its records in the project they govern
