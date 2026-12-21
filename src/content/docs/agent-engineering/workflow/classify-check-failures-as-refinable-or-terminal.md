---
title: Classify check failures as refinable or terminal
description: Mark each check failure as refinable by another turn or terminal, tell the agent which is which, and never cache a failing round.
id: BP-0163
domain: D.AGT.WF
type: guideline
roles: [orchestrator, reviewer]
stage: [build, verify]
status: adopted
version: 1.0.1
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8]
updated: 2026-12-14
reviewed: 2026-12-14
review_by: 2027-06-14
related: [BP-0059, BP-0140, BP-0161, BP-0164]
superseded_by: null
sources:
  - title: "Craft Anything — crates/ai/src/rebuild/kinds/mod.rs (Check::can_refine)"
    url: https://github.com/storytold/craft-anything/blob/main/crates/ai/src/rebuild/kinds/mod.rs
    note: "The check trait carries whether another turn can address a result; the classification behind rule 1."
  - title: "Craft Anything — crates/ai/src/rebuild/self_check.rs"
    url: https://github.com/storytold/craft-anything/blob/main/crates/ai/src/rebuild/self_check.rs
    note: "The feedback marks a non-refinable result incomplete, tells the agent another turn cannot resolve it, and asks for unverified comparisons; behind rules 2 and 3."
  - title: "Craft Anything — crates/ai/src/rebuild/kinds/plugin_check.rs"
    url: https://github.com/storytold/craft-anything/blob/main/crates/ai/src/rebuild/kinds/plugin_check.rs
    note: "A plugin check that fails to run passes with a note saying why, so the agent is not sent to fix it; behind rule 5."
  - title: "Craft Anything — crates/ai/src/rebuild/kept_check.rs"
    url: https://github.com/storytold/craft-anything/blob/main/crates/ai/src/rebuild/kept_check.rs
    note: "A round where every check passed is kept under an input digest and reused; a round with a failure is never kept; behind rules 7 and 8."
---

A failed check is not the same instruction in every case. Some failures another agent turn can fix: a test broke, a page is too far from the reference, a file is missing. Some cannot: the environment lacks the tool that produces the measurement, the subject cannot be compared, or the check itself is broken. A controller that sends the agent back for every failure loops on work no turn can do. One that gives up for every failure leaves real work undone.

The classification belongs to the check, not to the feedback prose. Each check knows what kind of failure it reports and whether a producing turn can change the result. The controller then says one of two things to the agent: fix this, or report it as unverified. A check that could not run at all is a third case, and it should not send the agent to repair someone else's check.

## Rules

1. **MUST** record for each check whether a failure is refinable (another producing turn can address it) or terminal, in the check definition rather than in the feedback text.
2. **MUST** tell the producing agent which failures a turn cannot resolve, and require it to report those as unverified instead of retrying them.
3. **MUST NOT** phrase a terminal failure as an instruction to change the output.
4. **MUST** surface terminal failures to the person as open gaps; a run with a terminal failure is not a pass.
5. **SHOULD** let a check that cannot run at all pass with a visible note naming the gap, so the agent is not sent to fix a check it does not own.
6. **MUST NOT** let such a note claim coverage the check did not provide.
7. **SHOULD** cache a round in which every check passed, keyed by a digest of what the checks look at, and reuse those results while the digest is unchanged.
8. **MUST NOT** cache a round that contains a failure.

## When to apply

Use it in any loop whose checks are heterogeneous: a build, a test suite, a visual comparison, a self-test, a plugin or third-party check. It matters most when some checks depend on tools the producing environment may not have, or when a check can be satisfied only by a person.

It does not apply when there is a single check you own and it always has the tool it needs; there, a failure is refinable and the distinction adds nothing.

The trade-off is judgement. Classify too far toward refinable and the loop retries work no turn can do; too far toward terminal and it stops with a fixable defect. Default to refinable only when the failure names a change the agent can make in the output.

## Procedure

1. Annotate every check with its failure class, next to the check that produces the result.
2. On failure, read the class rather than guessing from the message.
3. Compose the feedback by class: refinable failures say what to change; terminal failures say the result is unverified and must be reported.
4. Carry terminal failures to the run report as open gaps, separate from passed checks.
5. When a check could not run, pass it with a note that names the gap and does not claim coverage.
6. Keep a passing round under a digest of its inputs, and re-run a failing round every time the inputs are checked.

## Examples

The three classes, as the controller treats them:

| Result | Class | What the agent is told |
| --- | --- | --- |
| Similarity below the bar, the output can change | Refinable | Fix what it lists and check again |
| A comparison needs a tool this environment lacks | Terminal | Report it as unverified; another turn cannot resolve it |
| The check itself failed to run | Gap | Pass with a note; do not repair another team's check |

Feedback that separates the classes:

```text
website-likeness: failed, 71% alike (needs 90%)
playability: incomplete; another builder turn cannot resolve this
style-plugin: the style check could not run: no config found (passed with a note)
```

_Worked example: Craft Anything._ The `Check` trait in `crates/ai/src/rebuild/kinds/mod.rs` carries `can_refine`, so the class lives with the check. `crates/ai/src/rebuild/self_check.rs` marks a non-refinable result "incomplete; another builder turn cannot resolve this", and when checks remain that a turn cannot resolve it tells the agent to finish and state the unverified comparisons. A plugin check that fails to run passes with a note in `kinds/plugin_check.rs`. `crates/ai/src/rebuild/kept_check.rs` keeps a round in which every check passed, under a digest of what the checks look at, and never keeps a round with a failure.

## Anti-patterns

- One "fix what it lists" message for every failure, which sends the agent after checks it cannot change.
- Retrying a terminal failure until the round cap, which spends the whole budget on a known dead end.
- Reporting a check that could not run as a clean pass, with no note and no gap.
- Caching a failed round because the inputs "did not change"; a failure may be fixed by something outside the project, and a retry must look again.
- Treating a check that cannot run as refinable, so the agent edits the output to satisfy a check that never measured it.

## Checklist

- [ ] Every check declares its failures refinable or terminal, in the check definition
- [ ] Terminal failures are reported to the agent as unverified, not as work to do
- [ ] A terminal failure is surfaced to the person as an open gap and is not a pass
- [ ] A check that could not run passes only with a visible note naming the gap
- [ ] The note does not claim coverage the check did not provide
- [ ] Passing rounds are cached under an input digest; failing rounds never are
