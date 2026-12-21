---
title: Stop a refinement loop when the output stops changing
description: "Bound a refinement loop on measured progress, not iteration count: stop when the output digest stops changing, bound the spend since acceptance last improved on metered runs, and keep every counter outside the agent's reach."
id: BP-0162
domain: D.AGT.WF
type: pattern
roles: [orchestrator]
stage: [build, operate]
status: adopted
version: 2.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R18, R19, R20]
updated: 2026-12-21
reviewed: 2026-12-21
review_by: 2027-06-21
related: [BP-0140, BP-0110, BP-0059, BP-0161, BP-0041, BP-0169, BP-0182]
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
  - title: "Craft Anything — crates/ai/src/rebuild/spending.rs"
    url: https://github.com/storytold/craft-anything/blob/main/crates/ai/src/rebuild/spending.rs
    note: "Metered mode applies only when the builder is billed to an API key; a run a subscription covers is not metered. Behind rules 8 and 10."
  - title: "Craft Anything — crates/ai/src/rebuild/ledger.rs"
    url: https://github.com/storytold/craft-anything/blob/main/crates/ai/src/rebuild/ledger.rs
    note: "A JSON ledger under an OS file lock, shared by the run's processes; the pattern for keeping the no-improvement spend in storage the agent cannot rewrite. Behind rule 11."
---

A refinement loop needs a stopping rule. The common one is a maximum number of turns or rounds, and it bounds cost without measuring anything: the agent can spend every turn rewriting the same file, and the controller can stop at the cap while the output is still improving. Either way the loop ends on a count rather than on evidence.

Measure the output instead. After each producing turn, hash the names and contents of the files the loop is supposed to change, and count the turn as unchanged when that digest did not move. Two consecutive unchanged turns are enough to stop: the agent has had a turn to change the output and did not. Keep a second streak for repeated failed checks, in durable state the agent cannot rewrite, so an agent that says "try again" does not hand itself a fresh count. The round cap stays, but as a backstop.

A changing digest is not an improving one. An agent that alternates between patch A and patch B moves the digest on every turn and meets no more requirements than it did two turns ago. The failed-check streak does not see it either: each patch fails a different pair of checks, so no single check fails twice in a row, and ten turns of A/B oscillation end on the round cap, or on the failed-check limit if the round cap is higher. On a metered run the round cap is not a spend bound either, because per-turn prices differ by model, cache state and context size, so the same number of turns can cost ten times as much.

Bound the spend directly. For a metered run, keep a third counter: the money spent since the controller last verified an improvement in acceptance. Reset it only on that evidence, never on a changed file, and stop before the next reservation would pass its limit. The budget itself is [BP-0041](/operations/cost-performance/budget-and-control-agent-cost/); the per-request reservation is [BP-0169](/operations/cost-performance/reserve-the-worst-case-spend-before-each-model-request/).

## Rules

1. **MUST** measure output movement as a digest of the output's file names and contents, recomputed after each producing turn, and reset the stall count only when the digest changes. An unchanged digest stops the loop (rule 3). A changed digest shows only that the output moved, not that it improved: it never resets the no-improvement spend (rule 9) and is not evidence of progress on its own.
2. **MUST NOT** count timestamps, a rewrite with identical bytes, or the agent's statement that it made progress as progress. For the no-improvement spend, a changed digest is not progress either.
3. **MUST** stop the loop after a small declared number of consecutive turns with an unchanged digest (two is enough), and report the stall instead of continuing.
4. **MUST** count repeated failed checks separately from an unchanged output, persist that count in durable state the producing agent cannot reset, and stop at a declared limit (for example ten). Count **consecutive** failures of the same check: a check's streak is cleared only when the controller runs that check again on the current output and it passes. A check that passes and then fails again is a new failure, not a cleared count.
5. **SHOULD** keep the loop-breaker counters and limits in controller state the agent cannot edit, so a retry from the agent or the person does not clear them.
6. **SHOULD** exclude dependency caches, build output and the controller's own records from the digest, so a rebuild that changes nothing is not counted as progress.
7. **SHOULD** keep an overall round cap as a backstop, and report reaching it as an unfinished run rather than a success.

### Bound the spend without improvement

8. **MUST** on a metered run, keep a separate limit on the money spent since acceptance last improved, set when the run starts and never above the run's total spend budget ([BP-0041](/operations/cost-performance/budget-and-control-agent-cost/) rule 1). A run is **metered** when its requests are billed to a metered key, directly or through a gateway; a run a subscription covers is not, and this limit does not apply to it ([BP-0169](/operations/cost-performance/reserve-the-worst-case-spend-before-each-model-request/) rule 5). A run is **metered** whenever that cannot be established, and the limit then applies.
9. **MUST** define an improvement as the controller's own run of the acceptance predicate ([BP-0161](/agent-engineering/workflow/decide-done-with-a-controller-run-acceptance-predicate/)) showing strictly more acceptance criteria passing than the best count so far, **with every criterion that passed before still passing**, and reset the no-improvement spend only then. A criterion that passed in an earlier run and fails in this one is a regression: the controller tracks whether any previously passing criterion is currently failing, and a run with any regression is not an improvement whatever its total, so the total cannot buy one back. Acceptance that only held, an A/B alternation among criteria that pass, a different digest, a lower failure count, and the agent's own report are all not improvements either.
10. **MUST** count against the no-improvement limit every request the loop sends, including retries and the requests of every agent or sub-agent it delegates to, at the same worst-case reservation the total budget uses ([BP-0169](/operations/cost-performance/reserve-the-worst-case-spend-before-each-model-request/) rules 1, 3 and 4; [BP-0182](/operations/cost-performance/keep-delegated-agents-within-one-cumulative-spending-limit/) rule 2 for the shared ledger). Before each reservation, check the sum of billed, reserved and the new reservation against this limit as well as the total budget, and stop before sending when either would be passed.
11. **MUST** reset only the accumulated billed part of the no-improvement spend, atomically with recording the verified improvement, and **MUST** leave every outstanding reservation counted against the limit until it settles or is released ([BP-0182](/operations/cost-performance/keep-delegated-agents-within-one-cumulative-spending-limit/) rules 2 and 4). A reset never releases a hold, never duplicates spending authority, and never makes room the ledger did not have before.
12. **MUST NOT** let a change that cannot change the acceptance result reset the no-improvement spend: reformatting, comments, whitespace, a rename with the same behaviour, a reverted patch, or a change confined to paths the checks do not read.
13. **MUST** when the limit is reached, stop the loop and report the unmet acceptance criteria, the criteria the last improvement started passing, what the run has cost so far, how much of it was spent since that improvement, and what changed the strategy will be, instead of continuing.
14. **MUST** resume only under a changed strategy and with authority that is still granted: a different model, prompt, tool set, decomposition or source of evidence, and a remaining budget of at least one more worst-case reservation. A change that only raises the limit or repeats the last approach is not a changed strategy, and the new limit is a new declared figure in the run's record, not an edit to the counter.
15. **MUST** keep the no-improvement spend, its limit, the passing-criteria baseline and the current passing set in the same durable controller state as rule 4, so a restart, a crash and resume, or a new process adds to the same counter and a change of agent or session does not start a fresh one.
16. **MUST NOT** let a change that cannot change the acceptance result reset the no-improvement spend: reformatting, comments, whitespace, a rename with the same behaviour, a reverted patch, or a change confined to paths the checks do not read.
17. **MUST** when the limit is reached, stop the loop and report the unmet acceptance criteria, the criteria the last improvement started passing, what the run has cost so far, how much of it was spent since that improvement, and what changed the strategy will be, instead of continuing.
18. **MUST** resume only under a changed strategy and with authority that is still granted: a different model, prompt, tool set, decomposition or source of evidence, and a remaining budget of at least one more worst-case reservation. A change that only raises the limit or repeats the last approach is not a changed strategy, and the new limit is a new declared figure in the run's record, not an edit to the counter.
19. **MUST** evaluate the acceptance predicate and persist its result before the first producing turn, so the initial passing set and count are the baseline. The first turn's credit is only what it adds beyond that baseline: a criterion that already passed before the run started never counts as an improvement.
20. **SHOULD** test the counter with at least these cases: a loop whose patches alternate between two different failing criteria with an unchanged passing count, where the digest changes on every turn, no check fails twice in a row, and the loop still stops at the limit; an improvement that adds two criteria while regressing a previously passing one, where the counter does not reset; a purely cosmetic edit with no change in acceptance, where the counter does not reset; a restart in the middle, where the counter continues; a reset while a delegated reservation is outstanding, where the reservation still counts against the limit; and a delegated request, which counts against it.

## When to apply

Use it for any loop that produces files and re-runs checks: generate-and-refine against a reference, screenshot-driven UI loops, test-fix loops, documentation rewrites. It complements the deadline and retry rules of [BP-0140](/agent-engineering/workflow/make-agent-runs-durable-and-bound-every-wait/), which keep a run alive, and the pipeline sweep in [BP-0110](/multi-agent-systems/coordination-handoff/sweep-open-work-for-stalls-instead-of-trusting-assignments/), which notices work that stopped advancing. Those detect a wedged run; this detects a producing agent that stopped producing.

The trade-off is cost: a content digest reads the output tree on every turn. Hash only the output, exclude caches and build output, and stream the reads. Count only turns that were supposed to change the output; a turn spent reading or researching is not a producing turn, and counting it as unchanged would stop a loop that is working.

Do not use a file digest when the output is not files — a conversation, a remote service, a database — where the progress signal is that system's version or state identifier. Do not use it as a substitute for a quality bar: a loop that changes the output every turn can still be bad, and [BP-0161](/agent-engineering/workflow/decide-done-with-a-controller-run-acceptance-predicate/) decides acceptance.

### The spend without improvement

The third counter costs one integer and a ledger read per request, which the reservation of [BP-0169](/operations/cost-performance/reserve-the-worst-case-spend-before-each-model-request/) already makes. Its cost in coverage is different: it needs an acceptance predicate that reports criteria one by one, because "more criteria pass" cannot be read from a single yes or no. A loop whose only predicate is "done or not done" has no intermediate improvement to observe, and there the counter behaves as a second, tighter spend cap on the whole run. That is still worth having, but set it as one.

The limit is not a replacement for the total budget of [BP-0041](/operations/cost-performance/budget-and-control-agent-cost/) or the per-request reservation of [BP-0169](/operations/cost-performance/reserve-the-worst-case-spend-before-each-model-request/). Those bound how much a run may cost in all and what one request may cost. This bounds how much of that budget may go with nothing to show for it, which is the amount a loop that alternates between patches spends in full.

### Version note

In version 1.0.1 the digest rule said a changed digest is progress, which is what an alternating agent exploits, and the failed-check rule did not say what breaks a streak, so a count that resets on any passing check never reaches ten. Both rules were changed, and the metered spend limit added, in 2.0.0. In the 2.0.0 draft an improvement was defined by the passing count alone, so a regression in a previously passing criterion could be bought back by cosmetic passes; a reviewer's independent recalculation of the worked example also found its arithmetic did not add up. The final 2.0.0 requires an improvement to keep every previously passing criterion (rule 9), never releases outstanding reservations on reset (rule 11), and evaluates acceptance before the first turn (rule 19).

## Procedure

1. Define the output tree the loop is meant to change, and the paths to exclude: dependency caches, build output, version-control metadata, and the controller's own records.
2. Compute the digest after each producing turn, from file names and contents.
3. Compare it with the previous digest and reset the unchanged-turn count on any difference.
4. Stop at the declared unchanged limit and report the stall, with the last check results.
5. Keep a failed-check streak per check in the controller's saved state, clear a check's streak only when the controller re-runs it and it passes, and stop at the declared limit.
6. Keep the round cap, and report reaching it as unfinished rather than as success.
7. For a metered run, set the no-improvement limit at or below the run's total spend budget, and say how the run is billed. When that cannot be established, treat the run as metered.
8. Run the acceptance predicate and persist the passing set and count as the baseline, before the first producing turn.
9. Before each request, add its worst case to the billed and reserved totals for the total budget and for the no-improvement limit. Refuse the request and stop the loop when either would be passed.
10. After each producing turn, run the acceptance predicate. When strictly more criteria pass than the best count so far and every criterion that passed before still passes, store the new set and count and reset the accumulated billed part of the no-improvement spend to zero; outstanding reservations keep counting until they settle or are released. In every other case, including an unchanged count and any regression, the spend stays.
11. On reaching the limit, report the unmet criteria, the criteria the last improvement started passing, the total cost, the spend since the last improvement and the proposed strategy change. Resume only with a different strategy and at least one more worst-case reservation of authority.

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
  failed_check_limit: 10     # consecutive failures of the same check; cleared only when the controller re-runs it and it passes
  max_rounds: 6              # backstop only
  billing: metered           # metered | subscription | unknown; unknown is treated as metered
  no_improvement_spend_usd: 2.00   # at or below the run's total spend budget
```

What a loop that alternates looks like, before and after the third counter. The baseline acceptance run (rule 19) passes criteria 1 to 8 of 10 and fails 9 and 10. Patch A fails 7 and 8, patch B fails 9 and 10 — a different pair each time, so no check ever fails twice in a row, the failed-check count never reaches 2, and the digest changes on every turn:

| Turn | Patch | Digest | Checks failing | Passing | Consecutive failures of a check | Spend so far | No-improvement spend | Limit US$0.20 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Baseline | — | `41c9e0a7…` | 9, 10 | 8 | 9: 1, 10: 1 | — | US$0.00 | — |
| 1 | A | `9d02b6f1…` | 7, 8 | 8 | 7: 1, 8: 1 | US$0.11 | US$0.11 | continue |
| 2 | B | `c73a5e02…` | 9, 10 | 8 | 9: 1, 10: 1 | US$0.20 | US$0.20 | stop before sending |

The passing count stays at 8, so the spend never resets; turn 2 leaves the same count as the baseline, and the loop stops with criteria 7, 8, 9 and 10 unmet and US$0.20 spent. A restart at that point would read the same counter from the controller's state and stop before sending, and a comment-only rewrite between the turns would not change the count of criteria passing, so the counter would not reset.

When the limit is reached, the report is what the person needs to decide what to do next:

```text
Stopped: US$0.20 spent with no improvement since the baseline acceptance run.
Unmet: 7 (error path shows the code), 8 (empty state renders), 9 (retry keeps input), 10 (keyboard order).
Spent in total: US$0.20 of US$10.00. Changes the digest saw: 2; acceptance criteria that started passing: 0.
Proposed: try a different approach for criteria 7 to 10 (start from the failing tests, not the screenshot).
Resume needs a changed strategy and a new declared limit. No request was sent after the limit was reached.
```

_Worked example: Craft Anything._ `crates/engine/src/workspace/progress.rs` stores a SHA-256 digest of the app's file names and contents and counts a turn as unchanged when the digest repeats; `UNCHANGED_TURN_LIMIT = 2` stops the run. The exclusion list covers `.git`, dependency caches, build output and Craft Anything's own records such as `checks`. A separate counter, `NOT_WORKING_CHECK_LIMIT = 10` in `crates/ai/src/rebuild/mod.rs`, is kept in the project manifest so the count survives a restart and cannot be cleared by the agent. `BuildSettings::default()` keeps `max_rounds = 6` as the overall cap. `crates/ai/src/rebuild/spending.rs` applies the US$10 default of `crates/engine/src/workspace.rs` only when the builder is billed to an API key, and `crates/ai/src/rebuild/ledger.rs` keeps the holds in a JSON file under an OS lock, which is where the no-improvement spend would sit: Craft Anything's source was read for the two streaks and the total limit, and whether it also bounds the spend without improvement was not read.

## Anti-patterns

- Comparing modification times, which move even when a write produced the same bytes.
- Treating the number of turns as a progress measure, so a loop can stall for its entire budget.
- Storing the stall counter in a file the producing agent can edit, so "try again" resets it.
- Hashing build caches or dependency folders, so installing a package looks like progress.
- Relying on the round cap alone and reporting its last result as done.
- Treating a changed digest as progress, so patches that alternate between A and B spend the whole budget.
- Resetting the no-improvement spend on any passing check, so a cosmetic edit between real failures buys another limit.
- Counting the loop's own requests and not its retries or the agents it delegates to.
- Keeping the no-improvement spend in memory, so a restart starts the count again.
- Treating a raise of the limit as a changed strategy, so the same approach runs on with a higher ceiling.
- Counting only the loop's own spend and forgetting the reservations its delegates still hold, so a reset makes room the ledger did not have.
- Letting a total that exceeds the best buy back a regression, so two cosmetic passes hide a failing auth check.
- Starting without an acceptance baseline, so criteria that already passed count as the first turn's improvement.

## Checklist

- [ ] Progress is a digest of output file names and contents, recomputed after each producing turn
- [ ] Timestamps and agent statements are not counted as progress
- [ ] The loop stops after a declared small number of unchanged turns
- [ ] A failed-check streak is kept separately, in durable controller state, and cleared only when the controller re-runs that check and it passes
- [ ] The counters are outside the agent's write reach
- [ ] Caches, build output and controller records are excluded from the digest
- [ ] The round cap is a backstop, and reaching it is reported as unfinished
- [ ] The no-improvement spend has a limit set at run start, never above the total budget
- [ ] The no-improvement spend resets only when the controller's acceptance run shows strictly more criteria passing with no regression
- [ ] Retries and delegated requests count against the limit, and it is checked before each reservation
- [ ] The no-improvement spend, its limit and the passing-criteria baseline survive a restart
- [ ] A cosmetic edit, a reverted patch or a rename does not reset the spend
- [ ] A reset never releases an outstanding reservation or duplicates spending authority
- [ ] Reaching the limit reports the unmet criteria, the criteria the last improvement started passing, and the cost
- [ ] A resume needs a changed strategy and remaining authority
- [ ] Alternating patches, cosmetic edits, a restart, a regression and an outstanding reservation are tested
- [ ] The acceptance predicate is run before the first producing turn, so the baseline exists
