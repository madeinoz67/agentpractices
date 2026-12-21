---
title: Give an embedded agent only the state and tools it needs
description: Scope the tools and shared state an in-product agent may touch, describe each state item as prompt context, and keep a deterministic path.
id: BP-0124
domain: D.AGT.TOOL
type: guideline
roles: [implementer, planner]
stage: [build, operate]
status: draft
version: 2.0.2
rule_ids: [R1, R2, R3, R4, R5, R6, R7]
updated: 2026-11-30
reviewed: 2026-11-30
review_by: 2027-11-30
related: [BP-0062, BP-0019, BP-0032, BP-0111]
superseded_by: null
sources:
  - title: "Palantir Foundry — Workshop: AIP Chatbot widget"
    url: https://www.palantir.com/docs/foundry/workshop/widgets-aip-chatbot/
    note: "Rules 1-5: the smallest tool set, per-variable access mode, descriptions injected as prompt, published version, and a deterministic fallback for stochastic steps"
  - title: "Palantir Foundry — Workshop: events and prompts"
    url: https://www.palantir.com/docs/foundry/workshop/concepts-events/
    note: Prompts built from live application state, and retrieving results for citation (rules 3 and 7)
---

An agent embedded in an application is often handed every tool and every variable on the screen. It chooses badly, writes where it should only read, and its failures arrive as dead ends for the user. The state it shares with the interface is undocumented, so it guesses what a variable means.

Scope the agent the way a good API scopes a caller: the smallest tool set, an explicit access mode per state item, a description that is the prompt, and a deterministic way out of every uncertain step.

## Rules

1. **MUST** give the embedded agent the smallest tool set that completes the task; a wider set makes the interaction less guided and less reliable.
2. **MUST** declare read or write scope for each state item the agent may touch, and enforce that scope outside the prompt.
3. **MUST** describe each shared state item in prose, knowing that the description becomes prompt context.
4. **MUST** pin the agent configuration to a published version, and show its reasoning to the operator where the decision matters.
5. **MUST** provide a deterministic path for each step whose output is uncertain, so the user is never left with no way forward.
6. **MUST** add one state item at a time, and add the next only when a recorded failure shows the agent needed it.
7. **MUST** publish tool or retrieval results to shared state, so another component can render and cite them.

## When to apply

- An agent is embedded in a product surface and shares its state
- The agent can write to any state the user can see
- The agent's failures leave the user with no next step
- An agent's configuration changes without a release

## Procedure

1. List the tools the agent needs for its one job, and remove the rest.
2. For each shared state item, declare read, write or both, and enforce it in the host rather than the prompt.
3. Write a one-line description for each state item; treat it as prompt text because it becomes prompt text.
4. Pin the agent configuration to a published version, and show reasoning where the decision matters.
5. Add a deterministic path for each step whose output is uncertain.
6. Add one state item at a time, and add the next only when a recorded failure shows it was needed.

## Examples

A chat widget embedded in an order screen can read the selected order and the customer, and may write only the escalation note variable. Every other variable is read-only to the agent, and the write is enforced by the widget host.

Each readable variable carries a description such as the order currently open in the table, used when the user asks about this order. That sentence is injected into the prompt, so it is written for the model, not only for the maintainer.

## Anti-patterns

- Giving the agent every tool on the screen because it might need one.
- Declaring access in the prompt and trusting the model to respect it.
- A configuration that updates silently when someone edits the shared definition.
- A step with no deterministic fallback, so an uncertain answer is a dead end.

## Checklist

- [ ] The tool set is the minimum for the job
- [ ] Read and write scope is declared per state item and enforced outside the prompt
- [ ] Every state item has a description written as prompt text
- [ ] The configuration is pinned to a published version
- [ ] Every uncertain step has a deterministic path
- [ ] State items are added one at a time, on recorded evidence
- [ ] Tool or retrieval results are published to shared state
