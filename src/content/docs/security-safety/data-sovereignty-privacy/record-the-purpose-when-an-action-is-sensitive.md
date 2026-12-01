---
title: Record the purpose when an action is sensitive
description: Define the permitted purpose before granting access, reassess when it changes, and record a justification at the point of a sensitive action.
id: BP-0136
domain: D.SEC.DAT
type: guideline
roles: [planner, reviewer, implementer]
stage: [plan, verify, operate]
status: draft
version: 1.0.0
updated: 2026-12-01
reviewed: 2026-12-01
review_by: 2027-06-01
related: [BP-0069, BP-0040, BP-0067]
superseded_by: null
sources:
  - title: Palantir Foundry — Privacy and civil liberties in practice
    url: https://www.palantir.com/docs/foundry/privacy-civil-liberties/pcl-in-practice/
    note: Define permitted purposes before granting access, reassess when a purpose ends or changes, minimise to the purpose, and require review that can change the outcome (rules 1-3 and 5)
  - title: Palantir Foundry — Checkpoints overview
    url: https://www.palantir.com/docs/foundry/checkpoints/overview/
    note: A prompt for justification at a sensitive interaction, recorded with timestamp, user, justification, type and associated data (rule 4)
  - title: Palantir Foundry — Approvals overview
    url: https://www.palantir.com/docs/foundry/approvals/overview/
    note: Requests, tasks, states and checkpoints as the review mechanism behind rule 4
---

Access is granted once and never revisited. A workflow that was appropriate for one purpose quietly accumulates new fields and recipients. A sensitive action leaves no record of why it was done, so a reviewer cannot judge it and accountability is nominal.

Purpose is what makes an access grant reviewable. The rules below put it before the grant and at the moment of the action.

## Rules

1. **MUST** define the permitted purpose before granting access to data or a capability.
2. **MUST** reassess permissions when a purpose ends or changes, and treat a new recipient, field or use as requiring a new review.
3. **MUST** restrict collection, access, use and retention to what the purpose requires.
4. **MUST** require a purpose at the point of a sensitive action, and record it with who acted, what they did and which data was involved.
5. **MUST** give the reviewer the information and the authority to change the outcome, or **MUST NOT** describe the step as human review.
6. **SHOULD** review the recorded purposes on a cadence against the purposes that were approved, and retire access whose purpose has ended.

## When to apply

- Access is granted to data or a capability
- A sensitive action needs a human decision
- A new recipient, field or use is added to an existing flow
- Access is being reviewed or renewed

## Procedure

1. Write the permitted purpose before granting access.
2. Decide what the purpose requires, and collect and keep no more.
3. Treat a new recipient, field or use as a new review, not an extension of the old one.
4. Ask for a justification at the point of a sensitive action and record it with who, what and which data.
5. Check that the reviewer can change the outcome; if not, stop calling it review.
6. Review recorded purposes on a cadence, and retire access whose purpose has ended.

## Examples

A planning team needs supplier delivery records. The export is limited to the fields the forecast needs, and access to the project is routed through an approval. When a second team asks for customer contact fields, that is a new decision, not an extension of the first approval.

An export of detailed records requires a justification naming the shipment or task that needs it. The record carries the text shown to the person, so it still means what it meant if the configuration changes later.

## Anti-patterns

- A standing approval reused for every later use.
- A purpose written once and never revisited.
- A sensitive export with no justification.
- A review step whose reviewer cannot change the result.

## Checklist

- [ ] The permitted purpose is defined before access
- [ ] Collection is limited to the purpose
- [ ] A new recipient, field or use triggers a new review
- [ ] Sensitive actions record a justification
- [ ] Reviewers can change the outcome
- [ ] Access is reviewed and retired on a cadence
