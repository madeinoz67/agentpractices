---
title: Give every action a kind and decide allow, ask or refuse per kind
description: Map every action to one member of a closed set of kinds, give each kind one verdict with a declared default, evaluate it in one place, refuse a read or a command that names the process environment or a credential outright, and turn an ask into a refusal when unattended.
id: BP-0176
domain: D.SEC.PRV
type: pattern
roles: [orchestrator, implementer]
stage: [build, operate]
status: draft
version: 1.1.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8]
updated: 2026-12-29
reviewed: 2026-12-29
review_by: 2027-06-29
related: [BP-0032, BP-0069, BP-0120, BP-0177, BP-0178]
superseded_by: null
sources:
  - title: "Craft Anything — crates/engine/src/workspace.rs (ActionKind, ACTION_KINDS, Approval)"
    url: https://github.com/storytold/craft-anything/blob/main/crates/engine/src/workspace.rs
    note: "A closed kind set with per-kind defaults for the unattended and the watched mode, and a strictness order; behind rules 1 to 4."
  - title: "Craft Anything — crates/engine/src/tools/interaction_tools.rs (decide, never_unasked)"
    url: https://github.com/storytold/craft-anything/blob/main/crates/engine/src/tools/interaction_tools.rs
    note: "One place that maps a tool call to a verdict before project choices, a never-unattended list that refuses rather than asks, and the rule that keeps the policy store out of the agent's writes; behind rules 3, 4 and 5."
  - title: "agentpractices issue #382 — unattended commands default allows commands that BP-0178 refuses or asks about"
    url: https://github.com/madeinoz67/agentpractices/issues/382
    note: "The unattended allow on the commands kind and the never-unattended list that left it out; behind rules 7 and 8 and the split commands rows."
---

A permission check that judges each call ad hoc cannot be reviewed. The same action is allowed on one path and asked about on another, nobody can list what the agent may do, and every new tool adds another case to get wrong. Free-text policy in a prompt decides nothing, and an agent that is asked about everything is asked about nothing, so the person clicks through.

The fix is a table. Every action maps to one member of a closed set of named kinds; each kind carries one verdict — allow, ask or refuse — with a declared default for each mode; one function evaluates it before the action runs. Least privilege ([BP-0032](/security-safety/least-privilege-secrets/give-agents-least-privilege/)) decides what the agent may hold at all, and the approval design in [BP-0069](/agent-engineering/workflow/design-human-approvals-people-read/) decides what a person reads. This practice is the engine that decides which of the three verdicts each action gets. Two of those verdicts are not a choice at all: a read or a command that names the process environment or a credential is refused in both modes, because the person approving an ask cannot see what the command will read ([BP-0178](/security-safety/least-privilege-secrets/read-a-shell-command-the-way-the-shell-reads-it-before/) rule 7), and an ask never fires in the unattended mode — it becomes a refusal, because nobody is there to answer (rules 7 and 8).

## Rules

1. **MUST** map every action the agent can take to one member of a closed set of named kinds (reading the web, commands, files outside the project, publishing, deleting outside the project, changing the system, tools with no rule of their own).
2. **MUST** give each kind one verdict — allow, ask or refuse — with a declared default for each mode, so a kind nobody has chosen has a known answer.
3. **MUST** evaluate the policy in one place before the action runs, and let the project's own choices override the default.
4. **MUST** keep a set of kinds that are never allowed without the person in the unattended mode (publishing, deleting outside the project, changing the system, tools with no rule), and refuse them so the agent finds another way.
5. **MUST NOT** let a write that is otherwise allowed reach the system's own records: the policy store, the log it writes, and the answers to its own approvals.
6. **SHOULD** scope an "always allow" memory to the exact action or to the whole kind, and make which scope it used visible.
7. **MUST** refuse, in both modes, a read or a command that names the process environment or a credential, whatever its kind's default or a project choice says — this takes precedence over any allow or ask under rules 2 and 3, because the person approving an ask cannot see what the command will read ([BP-0178](/security-safety/least-privilege-secrets/read-a-shell-command-the-way-the-shell-reads-it-before/) rule 7).
8. **MUST** turn an ask into a refusal in the unattended mode: nobody is there to answer, so a kind that asks when watched is refused when unattended and the agent finds another way.

## When to apply

Use it when an agent can take more than a handful of actions and some of them matter: a builder that can publish, an operator that can change systems, a fleet where several agents share one policy. It pairs with the fail-closed rule ([BP-0120](/security-safety/least-privilege-secrets/make-every-declared-control-fail-closed/)): an absent or empty policy value is a denial, not an allowance.

It is not needed for a single fixed action list that never grows, where the code is the table. The trade-off is that a closed set of kinds is a commitment: a new kind of action needs a row and a default, and an unruled action must fall into a kind that asks or refuses rather than through a gap.

## Procedure

1. List every action the agent can take, and group them into named kinds. Close the set: an action with no kind must land in an explicit "other tools" kind.
2. Give each kind a verdict and a default per mode. Write the reasoning beside the default: what can be undone is allowed without a person's approval, and what cannot is refused.
3. Implement one evaluation function that maps tool and input to a verdict, called before the action runs, with project choices as an override.
4. Turn every ask into a refusal in the unattended mode — the never-unattended kinds of rule 4, and every other kind that asks when watched — so an unattended run is not left waiting.
5. Exclude the system's own records from every write path, including writes that are otherwise allowed.
6. Scope any "always" memory to one action or one kind, and record which.
7. Refuse a read or a command that names the process environment or a credential before any project choice is read; no choice may turn it into an ask or an allow ([BP-0178](/security-safety/least-privilege-secrets/read-a-shell-command-the-way-the-shell-reads-it-before/) rule 7).
8. Let the person set the build and test command list entry by entry, as exact commands: each entry is the approval [BP-0178](/security-safety/least-privilege-secrets/read-a-shell-command-the-way-the-shell-reads-it-before/) rule 7 requires, given in advance, and the list is part of the policy store, where rule 5 keeps the agent's writes away from it. Run every command that runs confined — readers, listed commands and commands approved on an ask alike — in an operating-system sandbox that cannot read credential files or other processes' environments, started with a scrubbed environment ([BP-0178](/security-safety/least-privilege-secrets/read-a-shell-command-the-way-the-shell-reads-it-before/) rule 7).

## Examples

The table, as one place reads it:

| Kind | What it covers | Unattended | Watched |
| --- | --- | --- | --- |
| web | reading the web | allow | allow |
| commands_read | commands where every command names a known read-only program and its output goes only to the terminal, another reader or null ([BP-0178](/security-safety/least-privilege-secrets/read-a-shell-command-the-way-the-shell-reads-it-before/) rule 2) | allow | allow |
| commands_other | every command that meets neither the commands_read test nor the build_commands test | refuse | ask |
| build_commands | the project's own build and test commands, from a list the person sets entry by entry, as exact commands | refuse | ask |
| outside_files | changing files outside the project | allow | ask |
| publish | pushing or publishing anywhere | refuse | ask |
| delete_outside | deleting outside the project | refuse | ask |
| system | changing the system or the policy's own records | refuse | ask |
| other_tools | tools with no rule of their own | refuse | ask |
| env_credentials | a read or a command that names the process environment or a credential | refuse | refuse |

`build_commands` turns to allow only through a list the person sets entry by entry, as exact commands: each entry is the approval [BP-0178](/security-safety/least-privilege-secrets/read-a-shell-command-the-way-the-shell-reads-it-before/) rule 7 requires, given in advance. The list is part of the policy store, so rule 5 keeps the agent's writes away from it; with no entry for the command, the default holds. No project choice may set `commands_other` to allow: a command that must run unattended goes on the person's build list. No project choice may turn `env_credentials` into an ask or an allow (rule 7). Every command that runs is confined per [BP-0178](/security-safety/least-privilege-secrets/read-a-shell-command-the-way-the-shell-reads-it-before/) rule 7 — readers, commands allowed from the list, and commands approved on an ask alike — in an operating-system sandbox that cannot read credential files or other processes' environments, started with a scrubbed environment.

The evaluation, in one place, with the record-store exclusion:

```text
decide(tool, input, mode):
    kind = kind_of(tool, input)          # a closed set; unknown tools land in other_tools
    if input reaches a policy or log record: return REFUSE("that file is mine")
    if input names the environment or a credential: return REFUSE("an ask cannot see what it reads")
    verdict = project_choice(kind, input) or default(kind, mode)
    if kind is build_commands: verdict = ALLOW only when the person listed this exact command
    if kind is commands_other and verdict is ALLOW: verdict = ASK
        # no project choice allows commands_other; a command that must run unattended goes on the build list
    if verdict is ASK and mode is unattended: return REFUSE("nobody is there to ask")
    return verdict                      # every command that runs, runs confined (BP-0178 rule 7)
```

_Worked example: Craft Anything._ `ActionKind` in `crates/engine/src/workspace.rs` is the closed set (web, commands, outside_files, publish, delete_outside, system, other_tools) and `Approval` is the three verdicts. `ACTION_KINDS` gives each kind a default for the unattended mode and the watched one: reading is allowed everywhere, what can be undone is allowed unattended and asked about when watched, and publishing, deleting outside the project, changing the system and unruled tools are refused unattended. `decide` in `crates/engine/src/tools/interaction_tools.rs` maps a tool call to a verdict before any project choice, `never_unasked` refuses rather than asks, and writes are limited to the app's own folder and the check folder while the manifest, the feed, the locks and the inbox stay out of reach. Its `commands` kind defaults to allow when unattended and the never-unattended list leaves it out — the gap [issue #382](https://github.com/madeinoz67/agentpractices/issues/382) reports; the table above splits the kind and adds rules 7 and 8 after [BP-0178](/security-safety/least-privilege-secrets/read-a-shell-command-the-way-the-shell-reads-it-before/).

## Anti-patterns

- A permission check per tool with its own rules, so the same action gets two answers.
- Policy written as instructions the agent is trusted to follow, rather than as a table the code evaluates.
- Asking about everything, which turns the person into a rubber stamp.
- Leaving the unruled case to allow by default, so a new tool arrives already permitted.
- Letting an allowed write reach the policy store, so the agent can edit the state that judges it.
- An ask that fires in an unattended run, where nobody can answer it.
- A read or a command that names the process environment or a credential given an ask verdict, as if the person approving the prompt could see what it reads.
- An unattended build allowed because it is "only a build", with no exact entry the person set on the build list.

## Checklist

- [ ] Every action maps to one member of a closed set of named kinds
- [ ] Each kind has one verdict and a declared default per mode
- [ ] The policy is evaluated in one place before the action runs
- [ ] Publishing, deleting outside the project, changing the system and unruled tools are refused when unattended
- [ ] The policy store, the log and the approval answers are outside every write path
- [ ] An "always" memory is scoped to one action or one kind, and says which
- [ ] A read or a command that names the process environment or a credential is refused in both modes, and no project choice changes it
- [ ] An ask never fires in the unattended mode; it becomes a refusal
- [ ] No project choice sets commands_other to allow; a command that must run unattended goes on the build list
- [ ] An allowed build or test command is an exact entry on a list the person set, and the list sits in the policy store, where rule 5 keeps the agent's writes away from it
- [ ] Every command that runs is confined, including readers and commands approved on an ask
