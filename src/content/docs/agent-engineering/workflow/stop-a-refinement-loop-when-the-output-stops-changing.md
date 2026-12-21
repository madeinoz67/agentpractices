---
title: Stop a refinement loop when the output stops changing
description: "Bound a refinement loop on measured progress, not iteration count: stop when the output digest stops changing and keep the failure streak outside the agent's reach."
id: BP-0162
domain: D.AGT.WF
type: pattern
roles: [orchestrator]
stage: [build, operate]
status: adopted
version: 1.0.1
rule_ids: [R1, R2, R3, R4, R5, R6, R7]
updated: 2026-12-14
reviewed: 2026-12-14
review_by: 2027-06-14
related: [BP-0140, BP-0110, BP-0059, BP-0161]
superseded_by: null
sources:
  - title: "Craft Anything — crates/engine/src/workspace/progress.rs"
    url: https://github.com/storytold/craft-anything/blob/main/crates/engine/src/workspace/progress.rs
    note: "SHA-256 over the app's file names and contents, exclusions for caches and the controller's own records, and UNCHANGED_TURN_LIMIT = 2; behind rules 1, 2, 3 and 6."
  - title: "Craft Anything — crates/ai/src/rebuild/mod.rs"
    url: https://github.com/storytold/craft-anything/blob/main/crates/ai/src/rebuild/mod.rs
    note: "NOT_WORKING_CHECK_LIMIT = 10, kept in the project's saved state; behind rule 4."
  - title: "Craft Anything — crates/engine/src/settings.rs (BuildSettings defaults)"
    url: https://github.com/storytold/craft-anything/blob/main/crates/engine/src/settings.rs
    note: "The overall round cap (max_rounds = 6), a backstop rather than the only bound; behind rule 7."
  - title: "Anthropic — Building effective agents"
    url: https://www.anthropic.com/engineering/building-effective-agents
    note: "A maximum iteration count is the common stopping condition; the practice keeps that cap and adds a progress signal so it is not the only bound."
---

A refinement loop needs a stopping rule. The common one is a maximum number of turns or rounds, and it bounds cost without measuring anything: the agent can spend every turn rewriting the same file, and the controller can stop at the cap while the output is still improving. Either way the loop ends on a count rather than on evidence.

Measure the output instead. After each producing turn, hash the names and contents of the files the loop is supposed to change, and count the turn as unchanged when that digest did not move. Two consecutive unchanged turns are enough to stop: the agent has had a turn to change the output and did not. Keep a second streak for repeated failed checks, in durable state the agent cannot rewrite, so an agent that says "try again" does not hand itself a fresh count. The round cap stays, but as a backstop.

## Rules

1. **MUST** measure progress as a digest of the output's file names and contents, recomputed after each producing turn, and reset the stall count only when the digest changes.
2. **MUST NOT** count timestamps, a rewrite with identical bytes, or the agent's statement that it made progress as progress.
3. **MUST** stop the loop after a small declared number of consecutive turns with an unchanged digest (two is enough), and report the stall instead of continuing.
4. **MUST** count repeated failed checks separately from an unchanged output, persist that count in durable state the producing agent cannot reset, and stop at a declared limit (for example ten).
5. **SHOULD** keep the loop-breaker counters and limits in controller state the agent cannot edit, so a retry from the agent or the person does not clear them.
6. **SHOULD** exclude dependency caches, build output and the controller's own records from the digest, so a rebuild that changes nothing is not counted as progress.
7. **SHOULD** keep an overall round cap as a backstop, and report reaching it as an unfinished run rather than a success.

## When to apply

Use it for any loop that produces files and re-runs checks: generate-and-refine against a reference, screenshot-driven UI loops, test-fix loops, documentation rewrites. It complements the deadline and retry rules of [BP-0140](/agent-engineering/workflow/make-agent-runs-durable-and-bound-every-wait/), which keep a run alive, and the pipeline sweep in [BP-0110](/multi-agent-systems/coordination-handoff/sweep-open-work-for-stalls-instead-of-trusting-assignments/), which notices work that stopped advancing. Those detect a wedged run; this detects a producing agent that stopped producing.

The trade-off is cost: a content digest reads the output tree on every turn. Hash only the output, exclude caches and build output, and stream the reads. Count only turns that were supposed to change the output; a turn spent reading or researching is not a producing turn, and counting it as unchanged would stop a loop that is working.

Do not use a file digest when the output is not files — a conversation, a remote service, a database — where the progress signal is that system's version or state identifier. Do not use it as a substitute for a quality bar: a loop that changes the output every turn can still be bad, and [BP-0161](/agent-engineering/workflow/decide-done-with-a-controller-run-acceptance-predicate/) decides acceptance.

## Procedure

1. Define the output tree the loop is meant to change, and the paths to exclude: dependency caches, build output, version-control metadata, and the controller's own records.
2. Compute the digest after each producing turn, from file names and contents.
3. Compare it with the previous digest and reset the unchanged-turn count on any difference.
4. Stop at the declared unchanged limit and report the stall, with the last check results.
5. Keep a failed-check streak in the controller's saved state, and stop at its own limit.
6. Keep the round cap, and report reaching it as unfinished rather than as success.

## Examples

A digest over the output tree, excluding what is not the output:

```sh
find app -type f \
  -not -path '*/node_modules/*' -not -path '*/target/*' \
  -not -path '*/.git/*' -not -path 'app/checks/*' \
  -print0 | sort -z | xargs -0 shasum -a 256 | shasum -a 256
```

A loop configuration that separates the two streaks:

```yaml
refine_loop:
  output: app
  exclude: [node_modules, target, .git, checks]
  unchanged_turn_limit: 2    # stop after two producing turns with no change
  failed_check_limit: 10     # kept in the controller's state; the agent cannot reset it
  max_rounds: 6              # backstop only
```

_Worked example: Craft Anything._ `crates/engine/src/workspace/progress.rs` stores a SHA-256 digest of the app's file names and contents and counts a turn as unchanged when the digest repeats; `UNCHANGED_TURN_LIMIT = 2` stops the run. The exclusion list covers `.git`, dependency caches, build output and Craft Anything's own records such as `checks`. A separate counter, `NOT_WORKING_CHECK_LIMIT = 10` in `crates/ai/src/rebuild/mod.rs`, is kept in the project manifest so the count survives a restart and cannot be cleared by the agent. `BuildSettings::default()` keeps `max_rounds = 6` as the overall cap.

## Anti-patterns

- Comparing modification times, which move even when a write produced the same bytes.
- Treating the number of turns as a progress measure, so a loop can stall for its entire budget.
- Storing the stall counter in a file the producing agent can edit, so "try again" resets it.
- Hashing build caches or dependency folders, so installing a package looks like progress.
- Relying on the round cap alone and reporting its last result as done.

## Checklist

- [ ] Progress is a digest of output file names and contents, recomputed after each producing turn
- [ ] Timestamps and agent statements are not counted as progress
- [ ] The loop stops after a declared small number of unchanged turns
- [ ] A failed-check streak is kept separately, in durable controller state
- [ ] The counters are outside the agent's write reach
- [ ] Caches, build output and controller records are excluded from the digest
- [ ] The round cap is a backstop, and reaching it is reported as unfinished
