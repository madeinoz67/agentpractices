---
title: Choose an access control that travels with the data
description: Distinguish mandatory controls that propagate through derivation from discretionary controls that filter a read, and choose by whether the protection must travel.
id: BP-0134
domain: D.SEC.DAT
type: guideline
roles: [implementer, reviewer, planner]
stage: [plan, build, verify, operate]
status: draft
version: 3.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8]
updated: 2026-11-30
reviewed: 2026-11-30
review_by: 2027-11-30
related: [BP-0120, BP-0032, BP-0067]
superseded_by: null
sources:
  - title: Palantir Foundry — Access control propagation
    url: https://www.palantir.com/docs/foundry/security/access-control-propagation/
    note: Mandatory controls propagate through derivation while row and column filters do not (rules 1 and 2)
  - title: Palantir Foundry — Security glossary
    url: https://www.palantir.com/docs/foundry/security/security-glossary/
    note: Mandatory versus discretionary controls, tags do not imply security, and the expand-access definition (rules 3 and 4)
  - title: Palantir Foundry — Restricted views
    url: https://www.palantir.com/docs/foundry/security/restricted-views/
    note: A read filter that does not extend to functions, actions, API responses, writeback or exports, and policies keyed on identifiers (rules 2 and 5)
---

Access is modelled with whichever mechanism is at hand. A row filter protects a read, then the rows are copied into an export with no label and the protection is gone. Tags are used as if they were security. A discretionary grant is assumed to restrict, but it only adds. Nobody reviews the moments when the audience expands.

The deciding question is not which mechanism is convenient. It is whether the protection has to travel with the data.

## Rules

1. **MUST** classify each control as mandatory (all-or-nothing, and carried through derivation) or discretionary (additive, and applied to a read), and choose by whether the protection must travel with the data.
2. **MUST** use a mandatory control where data is copied, derived, exported or handed to another system.
3. **MUST** treat a tag as a selector, never as the enforcement mechanism: enforcement is a policy that evaluates independently of who applied the tag, and a tag may drive a provisioning grant only when a separately administered policy makes that grant and the grant is logged.
4. **MUST** review any change that expands access — removing a marking, adding an organization, widening a policy — as a security event, not as a routine edit.
5. **MUST** reference users, groups and organizations by stable identifier, not by name, in a policy.
6. **MUST** start from no access and grant explicitly, so that every permission is a recorded decision rather than a default.
7. **MUST** place a restriction above the object's owner, because a control the owner can remove is discretionary by construction.
8. **SHOULD** combine mandatory and discretionary controls so that a discretionary grant cannot exceed the mandatory boundary.

## When to apply

- Data crosses a boundary: an export, a derived dataset, a downstream system
- A filter is proposed as the protection for a copy
- Access is being granted by tag, label or name
- A grant, policy or marking is about to change

## Procedure

1. Classify the control you are about to use as mandatory (all-or-nothing, carried through derivation) or discretionary (additive, applied to a read).
2. If the data will be copied, derived or exported, choose a mandatory control. Read-time limits are [BP-0120](/security-safety/least-privilege-secrets/make-every-declared-control-fail-closed/)'s subject, not this page's.
3. Name the change as an expansion of access if the audience can grow, and route it through review.
4. Reference identities by stable identifier in policies, never by display name.
5. Combine the two families so a discretionary grant cannot exceed the mandatory boundary.

## Examples

A dataset carries a restrictive marking. A pipeline derives a new dataset from it, and the new dataset inherits the marking, so a user without clearance cannot read the output.

A restricted view filters rows for a salesperson. A report exports the view and the export contains every row the export job can read, because the filter applied to the read, not to the data. The protection that travels is the marking, not the view.

## Anti-patterns

- A row filter assumed to protect an export ([BP-0120](/security-safety/least-privilege-secrets/make-every-declared-control-fail-closed/) covers read-time limits).
- A tag used as an access control.
- A discretionary role assumed to restrict, when it can only add.
- Removing a marking as a routine edit.
- A policy keyed on a group's display name.

## Checklist

- [ ] Each control is classified as mandatory or discretionary
- [ ] A control that travels is used wherever data is copied or exported
- [ ] A tag selects; a policy enforces
- [ ] Expansions of access are reviewed as security events
- [ ] Policies reference stable identifiers
- [ ] Access starts from nothing and is granted explicitly
- [ ] A restriction sits above the object's owner
- [ ] Discretionary grants sit inside the mandatory boundary
