---
title: Let a tool only tighten what the person allows
description: Identify the caller of every tool that changes what the person allows, let a programmatic caller only tighten, and mark the agent's identity where it cannot be removed.
id: BP-0177
domain: D.SEC.PRV
type: guideline
roles: [implementer, orchestrator]
stage: [build, operate]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5, R6]
updated: 2026-12-14
reviewed: 2026-12-14
review_by: 2027-06-14
related: [BP-0032, BP-0120, BP-0069, BP-0176]
superseded_by: null
sources:
  - title: "Craft Anything — crates/engine/src/tool.rs (Caller, AGENT_ENV)"
    url: https://github.com/storytold/craft-anything/blob/main/crates/engine/src/tool.rs
    note: "The caller identity (UI, CLI, tool server, agent) and the environment marker every coding agent starts with, inherited by what it runs; behind rules 1 and 4."
  - title: "Craft Anything — docs/pitfalls.md (the loosening-tool entry)"
    url: https://github.com/storytold/craft-anything/blob/main/docs/pitfalls.md
    note: "The incident: one tool refused an agent's loosening while three others did not, and a builder approved its own publish by unsetting the marker; behind rules 2, 5 and 6."
---

A tool that changes what the person allows is called through the same tool server the agent uses. An agent that can loosen its own permissions has no permissions at all: the policy becomes whatever the agent decides, and the person's earlier choice is decoration. The failure is easy to ship, because the permissions tool is the one everyone remembers to guard while the budget setter, the answer writer and the asset allow-list sit beside it unguarded.

The rule is direction and identity together. Know who is calling, and let a programmatic caller — the agent, its tool server, a CLI it started — only tighten a grant: narrower, never wider. Loosening is reserved for the person. The identity must travel with everything the agent can start, so a command it runs cannot present itself as the person.

## Rules

1. **MUST** identify the caller of every tool that changes what the person allows, and keep that identity outside the agent's control.
2. **MUST** let a programmatic caller only tighten a permission — narrower, never wider; loosening is reserved for the person.
3. **MUST NOT** let a command-line flag, an environment variable or a file the agent can write stand in for the person's consent; a consent-granting flag does nothing when the agent is the caller.
4. **MUST** mark the agent's identity in the environment of everything the agent can start, so a tool it runs inherits the agent's identity rather than the person's.
5. **SHOULD** apply the same rule to every tool that changes a grant — budgets, allow-lists, answers to its own approvals, asset permissions — not only the one named as the permissions tool.
6. **SHOULD** test each such tool with the person's caller identity, with the agent's, and with the marker removed first.

## When to apply

Use it for every system an agent can configure while it works: approval policies, spend limits, asset permissions, consent records, approval answers. It is the enforcement half of the policy table in [BP-0176](/security-safety/least-privilege-secrets/give-every-action-a-kind-and-decide-allow-ask-or-refuse-per/), and it holds under the fail-closed rule in [BP-0120](/security-safety/least-privilege-secrets/make-every-declared-control-fail-closed/): no caller identity means no grant.

It does not apply to settings the agent is meant to change for the person's benefit, such as a build path or a model choice, where widening is the point. The trade-off is that an agent cannot fix a mistaken grant itself; it has to ask. That is the intent.

## Procedure

1. List every tool that changes what the person allows, including the ones that answer an approval or set a budget.
2. Give each a caller check that reads an identity the caller cannot forge: the transport, the process the app started, or a marker set in the environment before the agent runs.
3. Implement tightening as the only write a programmatic caller can make: a stricter verdict, a lower limit, a narrower scope.
4. Have a consent-granting flag do nothing when the agent is the caller, and say so in the error.
5. Mark the agent's identity in the environment of every process the agent can start, and treat an unknown marker value as the agent.
6. Test each tool with three callers — person, agent, and agent with the marker removed — and with the known quoting and unsetting tricks.

## Examples

The direction rule, as one check:

```text
change_grant(caller, current, wanted):
    if caller is the person: apply wanted
    if wanted is stricter than current: apply wanted        # tighten is allowed
    return REFUSE("only the person may loosen this")        # a programmatic caller may not
```

The identity marker, inherited rather than claimed:

```text
the app starts the agent with CRAFT_ANYTHING_AGENT set to the run's mode
every process the agent starts inherits it
a CLI the agent runs therefore calls tools as the agent, not as the person
an unknown value takes the strict side
```

_Worked example: Craft Anything._ `Caller` in `crates/engine/src/tool.rs` names who invoked a tool — UI, CLI, tool server or agent — and `AGENT_ENV` (`CRAFT_ANYTHING_AGENT`) is set in the environment of every coding agent it starts, so a `craft-anything-cli` the agent runs calls as the agent rather than as the person. The record of the incident in `docs/pitfalls.md` says what went wrong before: `project_approvals_set` refused an agent's loosening, but the inbox answer tool, the assets budget tool and the assets allow tool did not, and a CLI flag that granted consent was honoured, so a builder could approve its own publish, spend past its own budget and run code the person had not allowed. The fix was one rule applied to every such tool, with the marker stripped and re-set in the tests.

## Anti-patterns

- Guarding the permissions tool and leaving the budget, answer and asset tools unguarded.
- Accepting a command-line flag or an environment variable as the person's consent.
- Letting the agent unset or rewrite the marker that identifies it, then calling a privileged tool.
- Implementing "tighten only" as a warning the agent is trusted to heed.
- Testing only with the person's identity, which never exercises the path the agent uses.

## Checklist

- [ ] Every tool that changes a grant identifies its caller, with an identity the caller cannot forge
- [ ] A programmatic caller can only tighten; loosening is the person's alone
- [ ] A consent flag does nothing when the agent is the caller
- [ ] The agent's identity travels with everything the agent can start
- [ ] Budgets, allow-lists, answers and asset permissions follow the same rule as the policy setter
- [ ] Each tool is tested with the person, the agent, and the agent with the marker removed
