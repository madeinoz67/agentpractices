---
title: Choose an access control that travels with the data
description: Distinguish mandatory controls that propagate through derivation from discretionary controls that filter a read, and choose by whether the protection must travel.
id: BP-0134
domain: D.SEC.DAT
type: guideline
roles: [implementer, reviewer, planner]
stage: [plan, build, verify, operate]
status: draft
version: 1.0.0
updated: 2026-12-01
reviewed: 2026-12-01
review_by: 2027-06-01
related: [BP-0120, BP-0032, BP-0067]
superseded_by: null
sources:
  - title: Palantir Foundry — Access control propagation
    url: https://www.palantir.com/docs/foundry/security/access-control-propagation/
    note: Mandatory controls propagate through derivation while row and column filters do not, and filtered rows become ordinary data (rules 1-3)
  - title: Palantir Foundry — Security glossary
    url: https://www.palantir.com/docs/foundry/security/security-glossary/
    note: Mandatory versus discretionary controls, tags do not imply security, and the expand-access definition (rules 4 and 5)
  - title: Palantir Foundry — Restricted views
    url: https://www.palantir.com/docs/foundry/security/restricted-views/
    note: A read filter that does not extend to functions, actions, API responses, writeback or exports, and policies keyed on identifiers (rules 2 and 6)
---

Access is modelled with whichever mechanism is at hand. A row filter protects a read, then the rows are copied into an export with no label and the protection is gone. Tags are used as if they were security. A discretionary grant is assumed to restrict, but it only adds. Nobody reviews the moments when the audience expands.

The deciding question is not which mechanism is convenient. It is whether the protection has to travel with the data.

## Rules

1. **MUST** classify each control as mandatory (all-or-nothing, and carried through derivation) or discretionary (additive, and applied to a read), and choose by whether the protection must travel with the data.
2. **MUST** use a mandatory control where data is copied, derived, exported or handed to another system, and **MUST NOT** rely on a read-time filter for those paths.
3. **MUST** treat records returned by a filtered read as ordinary data that carry no label, and **MUST** re-apply the policy at every downstream surface.
4. **MUST NOT** use a tag, label or name as an access control; a tag does not add or imply security.
5. **MUST** review any change that expands access — removing a marking, adding an organization, widening a policy — as a security event, not as a routine edit.
6. **MUST** reference users, groups and organizations by stable identifier, not by name, in a policy.
7. **SHOULD** combine mandatory and discretionary controls so that a discretionary grant cannot exceed the mandatory boundary.

## When to apply

- Data crosses a boundary: an export, a derived dataset, a downstream system
- A filter is proposed as the protection for a copy
- Access is being granted by tag, label or name
- A grant, policy or marking is about to change

## Procedure

1. Classify the control you are about to use as mandatory (all-or-nothing, carried through derivation) or discretionary (additive, applied to a read).
2. If the data will be copied, derived or exported, choose a mandatory control, or re-apply the policy at every downstream surface.
3. Check what a filtered read leaves behind: the rows you received are ordinary data with no label.
4. Name the change as an expansion of access if the audience can grow, and route it through review.
5. Reference identities by stable identifier in policies, never by display name.
6. Combine the two families so a discretionary grant cannot exceed the mandatory boundary.

## Examples

A dataset carries a restrictive marking. A pipeline derives a new dataset from it, and the new dataset inherits the marking, so a user without clearance cannot read the output.

A restricted view filters rows for a salesperson. A report exports the view and the export contains every row the export job can read, because the filter applied to the read, not to the data. The protection that travels is the marking, not the view.

## Anti-patterns

- A row filter assumed to protect an export.
- A tag used as an access control.
- A discretionary role assumed to restrict, when it can only add.
- Removing a marking as a routine edit.
- A policy keyed on a group's display name.

## Checklist

- [ ] Each control is classified as mandatory or discretionary
- [ ] A control that travels is used wherever data is copied or exported
- [ ] Filtered rows are treated as unlabelled data
- [ ] Expansions of access are reviewed as security events
- [ ] Policies reference stable identifiers
- [ ] Discretionary grants sit inside the mandatory boundary
