---
title: Give the agent the same check the gate runs
description: Expose the gate's exact check as a tool the producing agent can call mid-task, so the self-check and the gate share one oracle.
id: BP-0164
domain: D.AGT.TOOL
type: pattern
roles: [implementer, orchestrator]
stage: [build, verify]
status: adopted
version: 1.0.1
rule_ids: [R1, R2, R3, R4, R5]
updated: 2026-12-14
reviewed: 2026-12-14
review_by: 2027-06-14
related: [BP-0059, BP-0002, BP-0161, BP-0165]
superseded_by: null
sources:
  - title: "Craft Anything — crates/ai/src/rebuild/tools.rs (rebuild_check)"
    url: https://github.com/storytold/craft-anything/blob/main/crates/ai/src/rebuild/tools.rs
    note: "The builder-facing tool that runs the same checks the controller runs after each turn, and says it is not counted as a round; behind rules 1, 3 and 4."
  - title: "Craft Anything — crates/ai/src/rebuild/self_check.rs"
    url: https://github.com/storytold/craft-anything/blob/main/crates/ai/src/rebuild/self_check.rs
    note: "The ask in checks/asks/ and the answered round in checks/round-0/, which is not counted as a round; behind rules 1 and 4."
---

An agent's own test and the merge gate are often different things. The agent runs a fast approximation — the changed package's tests, a linter, a local smoke script — and the gate runs the full suite against the delivered artefact. The agent learns the gate's verdict only after it pushes, so either it declares done on a check the gate does not run, or every disagreement costs a round trip and a fresh edit.

The fix is one oracle with two callers. Expose the gate's exact check as a tool the agent can invoke before it declares done, answered by the same controller over the same inputs. The agent then sees what the gate will see, as often as it likes, and the gate itself does not change. Keep the self-check free — not counted as an iteration or round — so asking early is the cheapest thing the agent can do.

## Rules

1. **MUST** expose the gate's exact acceptance check as a tool the producing agent can invoke before it declares done, answered by the same controller and over the same inputs the gate uses.
2. **MUST NOT** give the agent a reimplementation, a subset, or a faster approximation of the gate as its self-check.
3. **SHOULD** answer a self-check with the same result object the gate records (per-check pass, measured value and bar, open unknowns, artefacts) so the agent can fix exactly what the gate will flag.
4. **SHOULD** record a self-check without consuming an iteration or round, so asking is free and the agent checks early.
5. **MUST** run the same checks at the gate whether or not the agent asked for a self-check first.

## When to apply

Use it wherever a gate decides whether the agent's work is accepted and the agent cannot see that gate before delivering: a CI suite, a merge check, a deploy gate, an output comparison run by a controller. It fits any agent that can call a tool or run a command mid-task.

It does not apply to a gate that needs production access, secrets, or a person's approval. There the agent should get an honest "cannot check yet", and the gate stays remote; a local imitation would teach the wrong lesson.

The trade-off is time. A full gate mid-task is slower than a smoke test, and that is the point: make the gate cheap and parallel, not approximate. A cheap approximation is worse than no self-check, because it trains the agent to trust a signal the gate does not share.

## Procedure

1. Identify the exact commands the gate runs, including their inputs and environment.
2. Wrap them as one agent-callable tool whose inputs are the gate's inputs.
3. Return the gate's result object: per-check pass, measured value and bar, open unknowns, and the artefacts the check produced.
4. Record the call in the run log without counting it as an iteration or round.
5. Run the identical checks at the gate, whether or not the agent called the tool.
6. Put the tool in the agent's instructions, with the sentence that asking early is encouraged and free.

## Examples

A tool contract that names the gate rather than a proxy:

```json
{
  "name": "check",
  "description": "Run the merge gate's checks now, over the current working tree, and return the gate's result object.",
  "input": { "paths": "string[]" }
}
```

A result the agent can act on:

```json
{
  "passed": false,
  "checks": [
    { "id": "tests", "passed": true },
    { "id": "likeness", "score": 82, "bar": 90, "note": "at 390 px the page scrolls sideways" }
  ],
  "unknowns": [],
  "artifacts": ["checks/round-0/screenshot-390.png"]
}
```

_Worked example: Craft Anything._ `rebuild_check` in `crates/ai/src/rebuild/tools.rs` is the builder-facing tool. It writes a request to `checks/asks/`, and the project's running build answers with the same checks it runs after each turn, into `checks/round-0/` (`crates/ai/src/rebuild/self_check.rs`). The answer is not counted as a round. The tool's own description says the checks are the same ones the controller runs, so the builder can fix what it lists and check again before replying.

_With Claude Code._ Expose the gate as one project command, skill or MCP tool that shells the same script CI runs, and put that command in `CLAUDE.md`. A Stop hook can run it too, but the callable tool is what lets the agent check before it claims done. Do not give the hook and the tool separate implementations.

## Anti-patterns

- Giving the agent `test --changed` while the gate runs the whole suite.
- Writing a second script that reimplements the gate's rules and drifts from them.
- Making the agent wait for CI to learn the verdict, then treating the CI failure as the first feedback.
- Counting self-checks against the agent's iteration budget, so it checks once, late.
- Exposing a "fast mode" of the gate and calling it the same check.

## Checklist

- [ ] The agent can invoke the gate's exact check before declaring done
- [ ] The self-check uses the gate's controller and inputs, not a reimplementation
- [ ] The self-check returns the gate's result object, artefacts included
- [ ] A self-check does not consume an iteration or round
- [ ] The gate runs the same checks whether or not a self-check happened
