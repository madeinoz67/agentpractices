---
title: Audit the reviewer against jobs with known truth
description: "Calibrate every automated reviewer against finished jobs whose truth is known: count the real problems it missed and the ones it invented, repair the reviewer before tuning the producing agent when inventions outnumber finds, and re-audit whenever the reviewer changes."
id: BP-0194
domain: D.OPS.EVL
type: guideline
roles: [implementer, reviewer]
stage: [build, operate]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5, R6]
updated: 2026-12-30
reviewed: 2026-12-30
review_by: 2027-06-30
related: [BP-0059, BP-0104, BP-0083, BP-0036, BP-0006, BP-0162, BP-0190]
superseded_by: null
sources:
  - title: "Cognition — Multi-Agents: What's Actually Working"
    url: https://cognition.com/blog/multi-agents-working
    note: Publishes the measured find rate of their review agent, about two bugs found per agent-written pull request, and the clean-context finding behind it; a number this specific is believable only because it is measured against work whose outcome is known. Behind rule 1's measure-before-trust.
  - title: "Soheib Kiani — How I Build AI Agents (A Complete Architecture Guide, video)"
    url: https://www.youtube.com/watch?v=vTxnp2LThPs
    note: "The testing-the-reviewer segment: run the reviewer on about twenty finished jobs whose truth is known, count missed against invented problems, and fix the reviewer before the agent when inventions outnumber finds. Behind rules 1, 2 and 5."
  - title: "Huang et al. — Large Language Models Cannot Self-Correct Reasoning Yet"
    url: https://arxiv.org/abs/2310.01798
    note: Shows that self-review without external information can make answers worse, which is why the reviewer is calibrated against outside truth rather than against its own opinion. Behind the known-truth requirement of rule 1 and the repair order of rule 2.
---

An automated reviewer is usually trusted the day it is wired in. Nobody measures it. Then quality drops, and the team tunes the producing agent — the reviewer itself is never questioned. A reviewer that approves everything is useless, and one that invents problems is worse: the producer learns to satisfy it, real defects hide in the noise, and the review signal quietly becomes anti-signal. A published number like Cognition's — about two bugs found per agent-written pull request — is believable only because it is measured against work whose outcome is already known.

Measure the reviewer the way you measure any instrument: against jobs whose truth you already know. Finished work with confirmed outcomes, or work seeded with known defects. The audit produces two counts — real problems missed, and problems invented — and both are recorded against the reviewer version that produced them. A verdict is then believed only as far as the reviewer's last calibration, and when inventions outnumber finds, the reviewer is repaired before anything upstream of it is touched. Self-review cannot substitute for this: a reviewer grading its own output on its own criteria has no outside truth to be wrong against ([BP-0059](/agent-engineering/workflow/validate-with-proof-not-claims/) for the evidence standard).

## Rules

1. **MUST** measure every automated reviewer before trusting its verdicts: run it on a set of finished jobs whose truth is already known — confirmed outcomes, or work seeded with known defects — and record how many real problems it missed and how many it invented.
2. **MUST** repair the reviewer before tuning the producing agent when it invents more problems than it finds: a reviewer whose false positives outnumber its true positives degrades every workflow that trusts it.
3. **MUST NOT** count a finding that does not point at something specific — this line, this test, this requirement. A finding that does is a **pointed** finding. "This could be more robust" is not a finding and belongs in neither column of the count.
4. **SHOULD** end the review when a round produces no new pointed finding; another round only makes the text longer. [BP-0162](/agent-engineering/workflow/stop-a-refinement-loop-when-the-output-stops-changing/) owns the loop-stopping mechanics.
5. **SHOULD** re-run the audit whenever the reviewer's model, prompt or criteria change, and record the missed and invented counts against that reviewer version, so a verdict is believed only as far as its last calibration.
6. **MAY** feed the audited miss and invention rates into the sampling plan where sampled review is already in use. [BP-0104](/software-engineering/version-control-review/sample-review-when-agent-output-outpaces-review/) owns sampling.

## When to apply

Apply it to every automated reviewer whose verdicts gate or guide work: a review agent that reads agent-written pull requests ([BP-0036](/software-engineering/version-control-review/review-agent-written-changes/)), an output judge in an evaluation, a grader that scores generated work, a classifier that routes items by quality. Run the audit before the reviewer's first trusted verdict, and again after every change to its model, prompt or criteria (rule 5).

The audit is the right first move whenever quality drops and the temptation is to tune the producing agent: check the instrument before adjusting the machine that depends on it (rule 2). It is also the input [BP-0104](/software-engineering/version-control-review/sample-review-when-agent-output-outpaces-review/) lacks most: a measured miss rate, rather than a guessed tolerable defect rate.

Deterministic checks — a linter, a type checker, a test suite — are verified by their own tests, not by this audit; it targets the judgment layer, where verdicts are opinions a model produced. Severity grading inside those verdicts follows [BP-0006](/operations/evaluation/evaluate-agent-output/); keeping the audit's counts honest in a wider scorecard follows [BP-0190](/operations/evaluation/score-agent-and-factory-effectiveness-with-a-small-outcome/) rule 2, which refuses numbers taken from a run's own report.

## Procedure

1. Build the known-truth set — about twenty jobs is enough to start. Either take finished work with confirmed outcomes (merged changes later proven good, reverted or patched, from merge history and the tracker), or take good finished work and seed it: plant a declared list of specific defects, and let that list be the truth. Record, for every job, the list of real problems, each one pointed.
2. Keep the set away from the reviewer's prompt, examples and few-shot material. A reviewer audited on jobs it has already seen is calibrated against memory, not truth.
3. Run the reviewer on the set in its production configuration: the same model, prompt and criteria it will use on live work.
4. Classify every finding in two passes. First, pointedness (rule 3): a finding that does not name its target — this line, this test, this requirement — is dropped and counted in neither column. Second, each pointed finding is a **find** when it matches a real problem on the truth list, and an **invention** when it does not. A real problem with no matching finding is a **miss**.
5. Record the three counts — found, missed, invented — against the reviewer version: resolved model id, prompt hash, criteria version. This is the calibration record.
6. Act on the counts. Inventions outnumber finds: repair the reviewer first — require a pointer in every finding, tighten the criteria, few-shot it with the missed and invented examples — and re-audit before tuning the producing agent (rule 2). Miss rate too high: the same repair loop, because a reviewer that misses half the seeded defects is also not yet an instrument.
7. Re-run the audit on every reviewer change (rule 5), appending to the calibration record, and feed the audited rates into the sampling plan where one is in use (rule 6).

## Examples

A seeded audit, and the repair trigger firing (rules 1 and 2):

```text
audit set 2026-12-a: 20 finished pull requests, 3 seeded defects each → 60 known problems
reviewer v3 — model model-a@1, prompt 9f2c1b, criteria v2

pointed findings: 71
  finds (match a seeded defect):     34
  inventions (no matching defect):   37
misses (seeded defects never found): 26   (34 + 26 = 60 ✓)

inventions (37) > finds (34) → repair the reviewer before tuning the builder
```

The repair and re-audit, recorded against versions (rules 2 and 5). The repair required a pointer in every finding and few-shot the reviewer with the twelve most frequent inventions; nothing upstream changed:

```text
reviewer v4 — model model-a@1, prompt c77e09 (pointer requirement added), criteria v3
  finds 41   misses 19   inventions 9
verdict: usable — finds outnumber inventions four to one; miss rate 0.32 on seeded defects
```

A calibration record kept beside the reviewer's configuration, one entry per audited version (rule 5):

```yaml
# author: Stephen Eaton
reviewer_audits:
  - set: 2026-12-a          # 20 jobs, 60 seeded defects, seed list committed with the set
    reviewer: { model: model-a@1, prompt: 9f2c1b, criteria: v2 }
    counts: { found: 34, missed: 26, invented: 37 }
    verdict: repaired       # inventions outnumbered finds (R2)
  - set: 2026-12-a
    reviewer: { model: model-a@1, prompt: c77e09, criteria: v3 }
    counts: { found: 41, missed: 19, invented: 9 }
    verdict: usable
```

A confirmed-outcome set needs no seeding — the merge history is the truth (rule 1):

```text
set 2027-01-b: last month's 20 merged agent-written pull requests
  14 clean at 14 days follow-up
  6 defective: 3 reverted, 3 patched after merge   ← the 6 defect lists are the real problems
counts against reviewer v4: finds 3, misses 3, inventions 11 → miss rate on real defects 0.50,
worse than the seeded set showed; investigate before trusting v4 on live review
```

Feeding the audited rates into a sampling plan (rule 6): a measured miss rate of 0.32 on seeded defects says what escaped review when the reviewer ran alone, so [BP-0104](/software-engineering/version-control-review/sample-review-when-agent-output-outpaces-review/)'s acceptance rule takes its tolerable defect rate from that number instead of from preference.

## Anti-patterns

- **Trusting the reviewer from the day it is wired in.** No measurement, no trust; the first verdict is believed only after the first audit (rule 1).
- **Counting "this could be more robust" as a find.** An unpointed finding inflates whichever column is convenient and proves nothing; it belongs in neither (rule 3).
- **Tuning the producing agent against an unmeasured reviewer.** The producer learns to satisfy a noisy judge, and real defects hide in the noise (rule 2).
- **Measuring only the miss rate.** A reviewer that flags everything misses nothing; the invention count is what bounds it (rules 1 and 2).
- **One audit, forever.** The model, prompt or criteria change and the old counts are still cited; every verdict after an uncalibrated change is unmeasured (rule 5).
- **Auditing on jobs the reviewer has already seen.** Few-shot examples drawn from the audit set calibrate memory, not judgment (Procedure step 2).
- **Deleting misses because a later round caught them.** A miss is a miss at first verdict; what the second round caught is a different measurement.
- **Letting the reviewer grade its own audit.** The truth must come from outside the reviewer — the seed list, the merge history, the confirmed outcome ([BP-0059](/agent-engineering/workflow/validate-with-proof-not-claims/)).
- **Turning the audit into a scoreboard for the producer.** The counts measure the instrument; using them to score producing agents inverts the practice ([BP-0083](/agent-engineering/workflow/build-self-improving-agents-safely/) owns safe self-improvement loops).

## Checklist

- [ ] The reviewer ran on a known-truth set — confirmed outcomes or seeded defects — before its first trusted verdict (R1)
- [ ] Missed and invented counts are recorded against the reviewer version that produced them (R1, R5)
- [ ] When inventions outnumbered finds, the reviewer was repaired and re-audited before the producing agent was tuned (R2)
- [ ] Every counted finding points at something specific; unpointed findings are in neither column (R3)
- [ ] A review round with no new pointed finding ends the review (R4)
- [ ] The audit re-ran after every change to the reviewer's model, prompt or criteria (R5)
- [ ] Where sampled review is in use, the audited miss and invention rates feed the sampling plan (R6)
