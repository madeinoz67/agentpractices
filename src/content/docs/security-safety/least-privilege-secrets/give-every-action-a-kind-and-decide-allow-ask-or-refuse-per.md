---
title: Give every action a kind and decide allow, ask or refuse per kind
description: Map every action to one member of a closed set of kinds, give each kind one verdict with a declared default, and evaluate it in one place.
id: BP-0176
domain: D.SEC.PRV
type: pattern
roles: [orchestrator, implementer]
stage: [build, operate]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5, R6]
updated: 2026-12-14
reviewed: 2026-12-14
review_by: 2027-06-14
related: [BP-0032, BP-0069, BP-0120, BP-0177]
superseded_by: null
sources:
  - title: "Craft Anything — crates/engine/src/workspace.rs (ActionKind, ACTION_KINDS, Approval)"
    url: https://github.com/storytold/craft-anything/blob/main/crates/engine/src/workspace.rs
    note: "A closed kind set with per-kind defaults for the unattended and the watched mode, and a strictness order; behind rules 1 to 4."
  - title: "Craft Anything — crates/engine/src/tools/interaction_tools.rs (decide, never_unasked)"
    url: https://github.com/storytold/craft-anything/blob/main/crates/engine/src/tools/interaction_tools.rs
    note: "One place that maps a tool call to a verdict before project choices, a never-unattended list that refuses rather than asks, and the rule that keeps the policy store out of the agent's writes; behind rules 3, 4 and 5."
---

A permission check that judges each call ad hoc cannot be reviewed. The same action is allowed on one path and asked about on another, nobody can list what the agent may do, and every new tool adds another case to get wrong. Free-text policy in a prompt decides nothing, and an agent that is asked about everything is asked about nothing, so the person clicks through.

The fix is a table. Every action maps to one member of a closed set of named kinds; each kind carries one verdict — allow, ask or refuse — with a declared default for each mode; one function evaluates it before the action runs. Least privilege ([BP-0032](/security-safety/least-privilege-secrets/give-agents-least-privilege/)) decides what the agent may hold at all, and the approval design in [BP-0069](/agent-engineering/workflow/design-human-approvals-people-read/) decides what a person reads. This practice is the engine that decides which of the three verdicts each action gets.

## Rules

1. **MUST** map every action the agent can take to one member of a closed set of named kinds (reading the web, commands, files outside the project, publishing, deleting outside the project, changing the system, tools with no rule of their own).
2. **MUST** give each kind one verdict — allow, ask or refuse — with a declared default for each mode, so a kind nobody has chosen has a known answer.
3. **MUST** evaluate the policy in one place before the action runs, and let the project's own choices override the default.
4. **MUST** keep a set of kinds that are never allowed without the person in the unattended mode (publishing, deleting outside the project, changing the system, tools with no rule), and refuse them so the agent finds another way.
5. **MUST NOT** let a write that is otherwise allowed reach the system's own records: the policy store, the log it writes, and the answers to its own approvals.
6. **SHOULD** scope an "always allow" memory to the exact action or to the whole kind, and make which scope it used visible.

## When to apply

Use it when an agent can take more than a handful of actions and some of them matter: a builder that can publish, an operator that can change systems, a fleet where several agents share one policy. It pairs with the fail-closed rule ([BP-0120](/security-safety/least-privilege-secrets/make-every-declared-control-fail-closed/)): an absent or empty policy value is a denial, not an allowance.

It is not needed for a single fixed action list that never grows, where the code is the table. The trade-off is that a closed set of kinds is a commitment: a new kind of action needs a row and a default, and an unruled action must fall into a kind that asks or refuses rather than through a gap.

## Procedure

1. List every action the agent can take, and group them into named kinds. Close the set: an action with no kind must land in an explicit "other tools" kind.
2. Give each kind a verdict and a default per mode. Write the reasoning beside the default: what can be undone is allowed without a person's approval, and what cannot is refused.
3. Implement one evaluation function that maps tool and input to a verdict, called before the action runs, with project choices as an override.
4. Keep the never-unattended list as a refusal, not as a question, so an unattended run is not left waiting.
5. Exclude the system's own records from every write path, including writes that are otherwise allowed.
6. Scope any "always" memory to one action or one kind, and record which.

## Examples

The table, as one place reads it:

| Kind | What it covers | Unattended | Watched |
| --- | --- | --- | --- |
| web | reading the web | allow | allow |
| commands | commands outside the build's own | allow | ask |
| outside_files | changing files outside the project | allow | ask |
| publish | pushing or publishing anywhere | refuse | ask |
| delete_outside | deleting outside the project | refuse | ask |
| system | changing the system or the policy's own records | refuse | ask |
| other_tools | tools with no rule of their own | refuse | ask |

The evaluation, in one place, with the record-store exclusion:

```text
decide(tool, input):
    kind = kind_of(tool, input)          # a closed set; unknown tools land in other_tools
    if kind is unruled and unattended: return REFUSE("find another way")
    if input reaches a policy or log record: return REFUSE("that file is mine")
    return project_choice(kind) or default(kind, mode)
```

_Worked example: Craft Anything._ `ActionKind` in `crates/engine/src/workspace.rs` is the closed set (web, commands, outside_files, publish, delete_outside, system, other_tools) and `Approval` is the three verdicts. `ACTION_KINDS` gives each kind a default for the unattended mode and the watched one: reading is allowed everywhere, what can be undone is allowed unattended and asked about when watched, and publishing, deleting outside the project, changing the system and unruled tools are refused unattended. `decide` in `crates/engine/src/tools/interaction_tools.rs` maps a tool call to a verdict before any project choice, `never_unasked` refuses rather than asks, and writes are limited to the app's own folder and the check folder while the manifest, the feed, the locks and the inbox stay out of reach.

## Anti-patterns

- A permission check per tool with its own rules, so the same action gets two answers.
- Policy written as instructions the agent is trusted to follow, rather than as a table the code evaluates.
- Asking about everything, which turns the person into a rubber stamp.
- Leaving the unruled case to allow by default, so a new tool arrives already permitted.
- Letting an allowed write reach the policy store, so the agent can edit the state that judges it.

## Checklist

- [ ] Every action maps to one member of a closed set of named kinds
- [ ] Each kind has one verdict and a declared default per mode
- [ ] The policy is evaluated in one place before the action runs
- [ ] Publishing, deleting outside the project, changing the system and unruled tools are refused when unattended
- [ ] The policy store, the log and the approval answers are outside every write path
- [ ] An "always" memory is scoped to one action or one kind, and says which
