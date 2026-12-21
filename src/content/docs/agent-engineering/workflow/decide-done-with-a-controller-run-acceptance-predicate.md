---
title: Decide done with a controller-run acceptance predicate
description: Decide done from a predicate the controller evaluates itself, with open unknowns blocking acceptance.
id: BP-0161
domain: D.AGT.WF
type: guideline
roles: [orchestrator, reviewer]
stage: [build, verify]
status: adopted
version: 1.1.1
rule_ids: [R1, R2, R3, R4, R5, R6, R7]
updated: 2026-12-14
reviewed: 2026-12-14
review_by: 2027-06-14
related: [BP-0059, BP-0097, BP-0002, BP-0163, BP-0164, BP-0166, BP-0167]
superseded_by: null
sources:
  - title: "Craft Anything — crates/engine/src/workspace.rs (CheckResult::good)"
    url: https://github.com/storytold/craft-anything/blob/main/crates/engine/src/workspace.rs
    note: "The acceptance predicate the practice is drawn from: the check passed, no open unknowns, every claim holds, and similarity at least the bar."
  - title: "Craft Anything — crates/engine/src/settings.rs (BuildSettings defaults)"
    url: https://github.com/storytold/craft-anything/blob/main/crates/engine/src/settings.rs
    note: "The declared default bar (good_enough 90) and the comparison widths, behind rule 5."
  - title: "Anthropic — Building effective agents"
    url: https://www.anthropic.com/engineering/building-effective-agents
    note: "The evaluator-optimizer pattern is effective when evaluation criteria are clear, and agents need ground truth from the environment at each step; behind the controller-run predicate."
---

An agent stops when the work looks done. In an unattended loop nothing corrects that judgement: the controller either takes the agent's summary or stops on a count of turns, and both accept work that fails the thing the loop exists to produce. The build compiles but does not match the original, the page is 60% alike, the game draws but does not play. The person becomes the test suite after the fact.

The fix is to move acceptance out of the agent and into the controller, as a predicate over checks the controller ran itself. Anthropic's guidance for evaluator-optimizer loops says the same from the other side: the pattern is effective when the evaluation criteria are clear, and an agent needs ground truth from the environment at each step rather than its own account of progress. The predicate below adds two conditions that a pass/fail count misses. A claim that does not hold fails the result even when the check says it passed, and an open unknown blocks acceptance.

An unknown, here, is a measurement a check was required to make and could not: the reference was missing, the tool that produces the measurement was unavailable, or the subject could not be captured. It is recorded on that check's result, and it is what makes the result not good. Two nearby things are not unknowns. An open question in the unknowns register ([BP-0167](/agent-engineering/context-memory/keep-an-unknowns-register-with-the-probes-that-would-settle/)) is surfaced to the producing agent and carried to the report; it becomes an unknown only when a check depends on its answer and cannot make the measurement. An inferred claim is a confidence class on evidence ([BP-0166](/agent-engineering/context-memory/keep-an-evidence-ledger-and-label-every-claim-s-confidence/)), not a failed measurement.

## Rules

1. **MUST** decide "done" by evaluating a predicate the controller computes from check results it ran itself: every check passed, every acceptance claim holds, no unknown is still open, and every measured similarity meets its bar.
2. **MUST NOT** accept the agent's own completion statement, a diff, or a successful build as the acceptance decision; accept only results produced after the agent's last change.
3. **MUST** treat an unknown as blocking: an unknown is a measurement the check was required to make but could not (the reference was missing, the tool was unavailable, or the subject could not be captured); it is recorded on that check's result, makes the result fail the predicate, and the run must not end "done" while one is open.
4. **MUST NOT** count an open question from the unknowns register, or an inferred claim, as an unknown; a question becomes an unknown only when a check depends on its answer and cannot make the measurement.
5. **SHOULD** express each quality bar as a declared number, with one default for the run (for example likeness of at least 90%) and a per-check override where that check's oracle needs a different threshold.
6. **SHOULD** record each acceptance result with the artefacts it was computed from (screenshots, run output, self-test report) so a reviewer can recompute the decision from the same inputs.
7. **SHOULD** evaluate the artefact as delivered, not the plan, the transcript, or the agent's description of it.

## When to apply

Use it wherever a controller accepts an artefact the agent produced and a person is not reading every result: a build-and-refine loop against a reference, a generated site or game, a migration judged by a diff, a long unattended run. It is the acceptance half of [BP-0059](/agent-engineering/workflow/validate-with-proof-not-claims/): that page says give the agent a check, this one says the accepting party runs it. The definition of done stays with the requester across every station ([BP-0097](/multi-agent-systems/coordination-handoff/carry-one-definition-of-done-from-work-item-to-delivery/)).

It is not for a one-shot task where a person reads the result before it is used, and not for work whose quality has no measurable oracle. There, acceptance stays a human judgement, and the controller should say so rather than invent a number.

The trade-off is ownership: the controller must own the checks and the bars. If the agent's checker is a different program, the loop optimises the wrong oracle. Give the agent the controller's own check instead ([BP-0164](/agent-engineering/tool-use/give-the-agent-the-same-check-the-gate-runs/)).

## Procedure

1. Name the checks the controller runs after the agent's last change: build, tests, output comparison, a screenshot diff, a self-test report.
2. Declare the bar each check is judged against, with one default for the run and a per-check override where the oracle needs it.
3. Carry every acceptance claim the check makes as a sub-result, so a check that passes with a false claim still fails.
4. Record an unknown whenever a check could not compare its subject, and keep the run open while any unknown remains.
5. Run the checks after the final change, evaluate the predicate, and attach the artefacts the decision used.
6. Report the decision with its inputs: check, measured value, bar, claims, unknowns and artefacts. Never report only "done".

## Examples

The predicate, as the controller evaluates it:

```text
accept(result, default_bar):
    return result.passed
       and result.unknowns is empty
       and every claim in result.claims passed
       and (result.score is absent or result.score >= (result.bar or default_bar))
```

A result the predicate rejects although `passed` is true:

```json
{
  "check": "website-likeness",
  "passed": true,
  "score": 71,
  "bar": 90,
  "unknowns": ["/pricing at 390 px could not be compared"],
  "claims": [{ "title": "the start page loads every file it requests", "passed": false, "detail": "/logo.png (404)" }]
}
```

_Worked example: Craft Anything._ `CheckResult::good()` (`crates/engine/src/workspace.rs`) is the predicate in rule 1: the check passed, no open unknowns, every claim holds, and the measured similarity is at least the check's own bar or the run's. `BuildSettings::default()` (`crates/engine/src/settings.rs`) sets that default to 90 and the website comparison widths to 1440, 768 and 390 px. A website's likeness is the mean of two measures — the share of 16 px tiles whose mean colour matches, and structural similarity of brightness — in `crates/ai/src/rebuild/kinds/website.rs`. Console programs are compared input by input in `kinds/runs.rs`; games are judged by the report in `kinds/self_test.rs`.

_With Claude Code._ The controller is usually a wrapper around `claude -p`: run the checks after the process exits and decide from their output whether to send another turn. A Stop hook that exits 2 can block the end of an interactive turn on the same command, but the predicate itself belongs in the controller, not in the prompt.

## Anti-patterns

- Taking the agent's "done" summary, or its diff, as the acceptance result.
- Counting a skipped or uncomparable check as a pass, so the gap disappears instead of being reported.
- Letting the agent write the checker it is judged by, then accepting its report of that checker.
- Stopping at the round cap and calling the last result done; the cap is an unfinished run, not an acceptance.
- Counting every open register question as blocking, so the run never ends.
- Treating a check that could not measure its subject as a pass because no question was filed.

## Checklist

- [ ] "Done" is a predicate over check results the controller ran after the last change
- [ ] Each check's claims and unknowns are part of the decision, not only its pass/fail
- [ ] An unknown — a measurement a check was required to make and could not — blocks acceptance
- [ ] An open register question or an inferred claim is not counted as an unknown
- [ ] Each check's bar is declared, with one run default and per-check overrides
- [ ] The decision ships with the artefacts it was computed from
- [ ] The artefact is judged as delivered, not the plan or transcript
