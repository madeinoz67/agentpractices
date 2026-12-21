---
title: Keep approval, merge and deploy as separate gates
description: Record review, merge and deploy as three steps with distinct authorities, and never treat an approved change as deployed.
id: BP-0125
domain: D.SWE.REL
type: guideline
roles: [reviewer, implementer, orchestrator]
stage: [verify, operate]
status: draft
version: 1.0.2
rule_ids: [R1, R2, R3, R4, R5, R6, R7]
updated: 2026-11-30
reviewed: 2026-11-30
review_by: 2027-11-30
related: [BP-0078, BP-0072, BP-0036, BP-0035]
superseded_by: null
sources:
  - title: "Palantir Foundry — Pilot: branches, changes and proposals"
    url: https://www.palantir.com/docs/foundry/pilot/branches-and-proposals/
    note: Review, merge and deploy as separately gated steps (rules 1 and 2)
  - title: "Palantir Foundry — Custom widgets: publish"
    url: https://www.palantir.com/docs/foundry/custom-widgets/publish/
    note: A publish does not upgrade existing consumers (rule 3)
  - title: "Palantir Foundry — Custom widgets: development"
    url: https://www.palantir.com/docs/foundry/custom-widgets/development/
    note: The personal dev-mode override (rule 4)
  - title: "Palantir Foundry — Slate: application versioning"
    url: https://www.palantir.com/docs/foundry/slate/applications-versioning/
    note: Reverting saves the old version as the newest, keeping history linear (rule 5)
  - title: "Palantir Foundry — Slate: import and export"
    url: https://www.palantir.com/docs/foundry/slate/applications-import-export/
    note: The artifact carries logic, not its dependencies (rule 6)
---

Approval is often treated as release. A reviewer approves, the change merges, and everyone assumes it is live, while the deploy waits on another branch, another permission or another step. Consumers drift when a publish upgrades some and not others, and a bad release cannot be undone without a rebuild.

Keep three distinct acts distinct: review, merge, deploy. Each has an authority, a record, and a failure mode of its own.

## Rules

1. **MUST** keep review, merge and deploy as three separately recorded steps, each with its own authority.
2. **MUST NOT** treat an approved or merged change as deployed, and **MUST** state in the change record which step it reached.
3. **MUST** pin consumers to explicit versions, so a publish cannot silently upgrade them.
4. **MUST** give an author a personal override for testing, never a shared one.
5. **MUST** roll back by creating a new version from the known-good one, not by rewriting history.
6. **MUST** separate the artifact from the resources it depends on, and test the install or deploy path.
7. **MUST** make a bad publish recoverable without a rebuild, and record who published what.

## When to apply

- Any change to a deployed artefact: application, model, pipeline, automation
- When a change can be merged without being live
- When consumers pin versions or receive updates automatically
- When a bad release has to be reversed quickly

## Procedure

1. Name the three gates for the artefact, and who acts at each.
2. Record which gate a change has reached, and show it wherever people look for status.
3. Pin consumers to explicit versions, and decide deliberately who receives an upgrade.
4. Separate the author's test override from the shared published artefact.
5. Make rollback a new version created from the known-good one, leaving history linear.
6. Separate the artefact from the resources it depends on, and test the install path on a clean environment.

## Examples

A code proposal is reviewed and merged. The application is not published, the model is not deployed, and the preview still reads its previous data source until the deploy step runs. The change record says merged but not deployed until it does.

A widget set publishes version five. Host applications still run version four until each one is configured to use the new version, so a publish cannot break a consumer that did not opt in.

## Anti-patterns

- A merge message that says shipped.
- A publish that upgrades every consumer silently.
- An author override that other users inherit.
- A rollback that rewrites history so the bad release disappears from the record.
- An import or deploy that assumes resources it does not carry.

## Checklist

- [ ] Review, merge and deploy are recorded as separate steps
- [ ] No change is described as deployed before the deploy step
- [ ] Consumers are pinned to explicit versions
- [ ] The author override is personal, not shared
- [ ] Rollback creates a new version rather than rewriting history
- [ ] The artefact and its dependencies are separated and the install path is tested
- [ ] A bad publish is recoverable without a rebuild, and the publisher is recorded
