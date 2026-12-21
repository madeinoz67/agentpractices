---
title: Make every declared control fail closed
description: Express access as a positive grant, deny on an absent or empty control value, and never describe a constraint as enforced when the store does not enforce it.
id: BP-0120
domain: D.SEC.PRV
type: guideline
roles: [implementer, reviewer, planner]
stage: [build, verify, operate]
status: draft
version: 2.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7]
updated: 2026-12-01
reviewed: 2026-12-01
review_by: 2027-12-01
related: [BP-0032, BP-0033, BP-0111, BP-0040, BP-0067]
superseded_by: null
sources:
  - title: Palantir Foundry — Object and property security policies
    url: https://www.palantir.com/docs/foundry/object-permissioning/object-security-policies/
    note: "The NOT-over-membership misconfiguration and the scoped-token failure behind rule 1, and read-time enforcement that does not extend downstream in rule 4"
  - title: "Palantir Foundry — Ontology: mandatory control properties"
    url: https://www.palantir.com/docs/foundry/object-link-types/mandatory-control-properties/
    note: "A control property whose value is an empty array still lets every caller meet the requirement: rule 2"
  - title: "Palantir Foundry — Ontology: required properties"
    url: https://www.palantir.com/docs/foundry/object-link-types/required-properties/
    note: "A required property can be configured to accept empty arrays, and an unset parameter writes one: rule 3"
  - title: "Palantir Foundry — Ontology: create a link type"
    url: https://www.palantir.com/docs/foundry/object-link-types/create-link-type/
    note: "One-to-one cardinality stated as an intention of the relationship and not enforced: rule 3"
  - title: "Palantir Foundry — Object edits: user edit history"
    url: https://www.palantir.com/docs/foundry/object-edits/user-edit-history/
    note: "Access to the current record grants access to its entire history: rule 6"
---
A control that looks enforced but is not is worse than no control, because a reader treats it as a guarantee. Four shapes recur in shared systems. An access rule written as a negation passes when the caller's credential lacks the attribute. A control value that is "required" accepts an empty value, and an empty value often means everyone. A constraint is declared that the store does not enforce. A read-time row or column filter does not travel with exported data.

Make every control admit only what it explicitly allows, deny on the missing case, and describe itself honestly.

## Rules

1. **MUST** express an access decision as a positive grant, and **MUST NOT** express it as a negation over a membership, marking or attribute, because a scoped credential that lacks the attribute passes the check.
2. **MUST** deny when a control value is absent or empty; an empty set **MUST NOT** mean that every caller satisfies the control.
3. **MUST NOT** describe a constraint as enforced unless the store enforces it; cardinality marked one-to-one but not enforced, or required-but-empty allowed, **MUST** be documented as a hint or enforced.
4. **MUST** treat a read-time row or column filter as protection for reads only, and **MUST** re-apply the policy or propagate a marking to every export, materialisation and downstream copy.
5. **MUST NOT** put the authorization predicate in user-writable data, because a write then changes who can see the record.
6. **MUST** keep history, attachments and derived outputs at least as restricted as the most sensitive state they contain, not as permissive as the current record.
7. **MUST** test each control with the negative case in [BP-0135](/security-safety/least-privilege-secrets/test-an-access-change-before-it-lands/).

## When to apply

- Any access rule over membership, group, marking, organization or attribute.
- Any control property that decides which records a caller can see.
- Any export, materialisation, snapshot or derived table built from protected data.
- Whenever a schema declares a constraint that downstream work relies on.

## Procedure

1. Rewrite each access decision as a positive grant: name what the caller must hold, not what the caller must lack.
2. For each control value, make the missing or empty case deny, and test it with a credential that has nothing.
3. For each declared constraint, check whether the store enforces it; if not, enforce it or label it as a hint where a reader will see it.
4. Follow the data: for each export and derived output, state where the policy is re-applied or which marking travels with it.
5. Move the authorization predicate out of writable fields, or treat the field as a control that only an authorized principal may set.
6. Set history and attachment access to the most sensitive state they record.
7. Add the negative case to the test suite for every control.

## Examples

```
Avoid (passes for a token with no groups)
  allow if NOT user.memberOf("admin")

Prefer (requires a positive grant)
  allow if user.memberOf("finance-readers")

Avoid (empty array admits everyone)
  controlMarkings: []      → every caller satisfies the requirement

Prefer (empty denies)
  controlMarkings: []      → denied; the record must carry an allowed marking
```

A row-level filter hides `clinicalNotes` from a support agent in the application, and the nightly export writes the same column to a dataset with broader access. Rule 4 requires the marking to travel or the policy to be re-applied at the export.

## Anti-patterns

- Access written as "not member of", "not marked", or "not in organization".
- A required control field that accepts an empty array, so the control can be satisfied by nothing.
- A cardinality or uniqueness rule described as enforced when the store only uses it as an intention.
- Row and column filters treated as protection for copies, exports and derived tables.
- A permission key stored in a field that a normal write operation can change.
- History or attachments exposed to the same readers as the current record, including values that were redacted since.

## Checklist

- [ ] Every access decision is a positive grant
- [ ] An absent or empty control value denies
- [ ] Every declared constraint is either enforced or labelled a hint
- [ ] Exports and derived outputs re-apply the policy or carry a marking
- [ ] The authorization predicate is not user-writable
- [ ] History and attachments are as restricted as their most sensitive content
- [ ] Each control has a negative test with a credential that lacks the attribute
