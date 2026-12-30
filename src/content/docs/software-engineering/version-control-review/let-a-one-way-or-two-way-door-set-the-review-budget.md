---
title: Let a one-way or two-way door set the review budget
description: Classify every change by how cheaply it can be reversed, record the classification, give a reversible change a light process and an irreversible one a human decision, and grant the reversible form of a capability where one exists.
id: BP-0149
domain: D.SWE.VCS
type: guideline
roles: [implementer, reviewer, orchestrator]
stage: [plan, verify]
status: draft
version: 1.1.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9]
updated: 2026-12-30
reviewed: 2026-12-30
review_by: 2027-06-30
related: [BP-0102, BP-0104, BP-0125, BP-0062, BP-0176]
superseded_by: null
sources:
  - title: Amazon — 2016 Letter to Shareholders
    url: https://www.aboutamazon.com/news/company-news/2016-letter-to-shareholders
    note: States that many decisions are reversible two-way doors and can use a lightweight process, and that one-size-fits-all decision processes are the wrong default; behind rules 1, 3 and 4.
  - title: Martin Fowler — Feature Toggles (aka Feature Flags)
    url: https://martinfowler.com/articles/feature-toggles.html
    note: Describes release toggles that ship latent code and can be switched off without a revert, which is how a flag makes an irreversible change reversible; behind rule 7.
  - title: "Soheib Kiani — How I Build AI Agents (A Complete Architecture Guide, video)"
    url: https://www.youtube.com/watch?v=vTxnp2LThPs
    note: Tiers an agent's tools as read, can-undo and can't-undo, prefers the reversible variant of a capability when both forms exist, and grounds it in a sandbox-survivability test; behind rule 9.
---

Review depth is usually set by habit, by the size of the diff, or by how the reviewer feels that morning. A change that renames a variable and a change that merges two user records into one get the same twenty minutes, so the cheap change is over-reviewed and the expensive one is under-reviewed. Agents widen the gap. They produce many small changes that all look alike in a list, and the one with a migration buried in it looks like the rest.

The fix is to name the property that actually decides how much review a change deserves: what it costs to undo it. A change you can reverse in a minute can be shipped on the evidence of the checks and fixed if it is wrong. A change you cannot reverse needs a person to decide before it happens, and needs a written answer to what happens if that person is wrong.

## Rules

1. **MUST** classify every change as a one-way door (expensive or impossible to reverse) or a two-way door (cheap to reverse), and record the classification in the change itself.
2. **MUST** name the specific irreversibility for a one-way door: a data merge or deletion, a published contract or schema, a billing rule, an authentication change.
3. **MUST** give a two-way door a light process of deterministic checks and merge, without requiring a human to read it.
4. **MUST** give a one-way door a decision by a person before merge, whatever autonomy level the authoring agent holds.
5. **MUST** state for a one-way door what reversing it would cost and what happens if it turns out wrong, before it is approved.
6. **MUST NOT** reclassify a change from one-way to two-way to avoid review; the classification is argued when the change is planned and recorded with it.
7. **SHOULD** convert a one-way door into a two-way door where a flag or a reversible migration makes that honest, and record the change of door.
8. **MUST** apply the classification to changes an agent proposes on its own, so an agent cannot present an irreversible change as routine.
9. **SHOULD** grant an agent the reversible form of a capability when one exists, for example create a draft instead of sending the message, or open a pull request instead of pushing to the default branch, and keep the irreversible form behind an explicit check ([BP-0176](/security-safety/least-privilege-secrets/give-every-action-a-kind-and-decide-allow-ask-or-refuse-per/)), so the irreversible tier of the tool set shrinks before any change is proposed and classified.

## When to apply

Apply it to every change that reaches a shared branch, including changes an agent makes without being asked. It pays most where several agents ship in parallel and a reviewer is the bottleneck: the classification moves effort off the reversible majority and onto the handful of changes that can actually cost something. Rule 9 applies one step earlier, when the agent's tools are granted, before any change exists to classify; [BP-0062](/agent-engineering/tool-use/scope-sub-agent-tools-and-mcp/) decides which tools a role gets at all, and this rule decides which form of them it gets.

A one-way door is not the same as a large change. A fifty-file refactor that the tests cover is a two-way door if reverting the merge restores the previous behaviour. A three-line migration that drops a column is a one-way door.

Do not use the classification to skip the review a reversible change still needs for a different reason, such as a security-sensitive path; those are separate gates under [BP-0125](/software-engineering/release-engineering/keep-approval-merge-and-deploy-as-separate-gates/).

## Procedure

1. When the agent's tools are granted, hand over the reversible form of each capability that has one, and keep the irreversible form behind a check; the steps below classify what the agent then proposes.
2. When the change is planned, write down which door it is and the specific reason.
3. If it is a one-way door, write what reversing it would cost and what the plan is if it is wrong.
4. Put the door in the pull request template, so the field is filled before the change is opened rather than argued at review time.
5. For a two-way door, let the deterministic checks decide and merge when they pass ([BP-0102](/agent-engineering/workflow/earn-agent-autonomy-with-verification-evidence/)).
6. For a one-way door, route to the named human approver and wait for an explicit decision ([BP-0125](/software-engineering/release-engineering/keep-approval-merge-and-deploy-as-separate-gates/)).
7. If a flag or a reversible migration can make the change two-way, take that route and record the door change.
8. Review the classification when a change is re-scoped, because a change of scope can change the door.

## Examples

A pull request template that forces the field:

```markdown
## Door

- [ ] Two-way: reverting the merge restores the previous behaviour.
- [ ] One-way: (say what cannot be undone, what reversing it would cost, and the plan if it is wrong)
```

Five changes classified honestly:

| Change | Door | Why |
| --- | --- | --- |
| Rename `userId` to `accountId` across one service | two-way | a revert restores the old names; no stored data changes |
| Add a nullable column and read from it behind a flag | two-way | the flag is the undo, and the column can be dropped |
| Merge `first_name` and `last_name` into `name` | one-way | the migration is lossy; a space in a first name cannot be split back reliably |
| Change the public response shape of an endpoint | one-way | consumers build against it before you know they should not |
| Delete a user's records on request | one-way | the data is gone |

At grant time the agent receives the reversible form of each capability: create a draft rather than send, open a pull request rather than push. Most of its work then never reaches the one-way tier at all.

An agent that is asked to add a field and discovers it must rewrite existing rows reports the change of door rather than proceeding, which is rule 8 in practice.

## Anti-patterns

- Setting review depth from the size of the diff, so a small migration gets a small review.
- Marking everything one-way, which is the same as having no classification.
- Marking everything two-way, which is how a database is lost.
- Recording the door after the merge, when it can no longer change anything.
- Calling a change two-way because the deploy has a rollback button, when the rollback does not restore the data.
- Letting an agent self-classify without any human seeing the one-way changes it produces.

## Checklist

- [ ] The change records whether it is a one-way or a two-way door
- [ ] A one-way door names the specific irreversibility
- [ ] A two-way door merged on the deterministic checks without a required human read
- [ ] A one-way door had a human decision before merge
- [ ] A one-way door states what reversing it would cost and what happens if it is wrong
- [ ] No change was reclassified to avoid review
- [ ] A flag or reversible migration was used to make the change two-way where it honestly could
- [ ] The classification was applied to agent-proposed changes as well as requested ones
- [ ] The agent was granted the reversible form of each capability that has one, with the irreversible form behind a check
