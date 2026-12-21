---
title: Release a model like a pull request
description: Make each candidate model an immutable submission, promote it through staging with named checks, and record who released what.
id: BP-0126
domain: D.SWE.REL
type: guideline
roles: [reviewer, implementer]
stage: [verify, operate]
status: draft
version: 1.0.1
rule_ids: [R1, R2, R3, R4, R5, R6, R7]
updated: 2026-11-30
reviewed: 2026-11-30
review_by: 2027-11-30
related: [BP-0072, BP-0078, BP-0036, BP-0119]
superseded_by: null
sources:
  - title: "Palantir Foundry — Model integration: objectives"
    url: https://www.palantir.com/docs/foundry/model-integration/objectives/
    note: Immutable submissions reviewed like a pull request, tagged releases, a stable consumer output, and release history (rules 1, 3 and 5)
  - title: "Palantir Foundry — Model integration: productionize tutorial"
    url: https://www.palantir.com/docs/foundry/model-integration/tutorial-productionize/
    note: Staging before production, and recording who released what and when (rules 2 and 3)
  - title: "Palantir Foundry — Model integration: model functions guide"
    url: https://www.palantir.com/docs/foundry/model-integration/model-functions-guide/
    note: A model API change breaks previous consumers, which is why the contract is a versioned interface (rule 6)
  - title: "Palantir Foundry — Manage models: set up checks"
    url: https://www.palantir.com/docs/foundry/manage-models/set-up-checks/
    note: Named checks owned by different reviewer groups before a model is operationalized (rule 4)
---

A model is often deployed by overwriting whatever is live. The candidate is not immutable, the reviewer is not named, the release is not recorded, and consumers break when the input or output shape changes. Nobody can say which model produced last Tuesday's decision, or who approved it.

A release is a reviewable artefact, not a file copy. The rules below make each candidate an immutable submission, promote it through staging on named checks, and keep a history a consumer can query.

## Rules

1. **MUST** make each candidate model an immutable, versioned submission, reviewed like a change, not an editable artefact.
2. **MUST** promote a release through staging before production, and **MUST** require an intentional promotion to production.
3. **MUST** record every release with who released it, what changed and when, in a history that consumers can query.
4. **MUST** gate production on named, independent checks — a metric threshold, a smoke test, a domain review — each with an owner.
5. **MUST** give consumers a stable output, a dataset or a versioned interface, so switching the model does not break them.
6. **MUST** treat a change to the model's input or output contract as breaking: version it, or update every consumer in one change.
7. **MUST NOT** let a release reach production with a different evaluation from every other submission.

## When to apply

- A model, prompt, or scoring rule is deployed to a production use
- More than one person or team depends on the model's output
- A decision made with the model must be explainable later
- The model's input or output contract can change

## Procedure

1. Freeze each candidate as an immutable, versioned submission.
2. Define named checks with owners: a metric threshold, a smoke test, a domain review.
3. Release to staging, exercise the downstream use, then promote to production deliberately.
4. Record who released what, why and when, in a history consumers can query.
5. Give consumers a stable output, a dataset or a versioned interface, so switching the model does not break them.
6. Treat any change to the input or output contract as breaking: version it, or update every consumer in one change.

## Examples

A candidate model is submitted and evaluated on the same datasets as every other submission. It passes the metric check and the smoke test, and a domain reviewer approves it. It is released to staging, where a downstream application exercises it for a week. Only then is it marked production, and the release record names the submitter, the reviewer and the date.

The served output is a dataset consumers already read. The model behind it is replaced without a consumer change.

## Anti-patterns

- Deploying by overwriting the live model file.
- A release with no named reviewer.
- A staging release that is never actually exercised.
- A contract change released as if it were a weight change.

## Checklist

- [ ] Submissions are immutable and versioned
- [ ] Production promotion is intentional and goes through staging
- [ ] Every release records who, what and when
- [ ] Production is gated on named checks with owners
- [ ] Consumers have a stable output
- [ ] Contract changes are treated as breaking and versioned
- [ ] No release reaches production with a different evaluation
