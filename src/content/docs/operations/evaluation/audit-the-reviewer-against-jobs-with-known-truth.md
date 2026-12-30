---
title: Audit the reviewer against jobs with known truth
description: "Calibrate every automated reviewer against jobs whose truth is known: adjudicate unmatched findings before counting them as inventions, record missed against invented with trust limits declared before the audit (maximum miss rate, inventions per job and undecided findings per job), repair the reviewer before tuning the producing agent, and re-audit on every change to the reviewer."
id: BP-0194
domain: D.OPS.EVL
type: guideline
roles: [implementer, reviewer]
stage: [build, operate]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7]
updated: 2026-12-30
reviewed: 2026-12-30
review_by: 2027-06-30
related: [BP-0059, BP-0104, BP-0083, BP-0036, BP-0006, BP-0162, BP-0190, BP-0050, BP-0065, BP-0127]
superseded_by: null
sources:
  - title: "Cognition — Multi-Agents: What's Actually Working"
    url: https://cognition.com/blog/multi-agents-working
    note: Reports a yield of about two bugs per agent-written pull request for its review agent, and the clean-context finding that the reviewer works best without the conversation that produced the code; the post publishes no measurement method, false-positive count or known-outcome check, so its figure is an example of a review number that cannot be interpreted without missed and invented counts. Behind rule 1's measure-before-trust.
  - title: "Soheib Kiani — How I Build AI Agents (A Complete Architecture Guide, video)"
    url: https://www.youtube.com/watch?v=vTxnp2LThPs
    note: "The testing-the-reviewer segment: run the reviewer on twenty finished jobs whose truth is known, count missed against invented problems, and fix the reviewer before the agent when inventions outnumber finds; every complaint must point at something, and a review that cannot point at anything new stops. Behind rules 1, 2 and 3."
  - title: "Huang et al. — Large Language Models Cannot Self-Correct Reasoning Yet"
    url: https://arxiv.org/abs/2310.01798
    note: Shows that models revising their own reasoning answers without external feedback often do not improve and sometimes get worse, which is why the reviewer is calibrated against outside truth rather than its own opinion. Behind rule 1's known-truth requirement.
---

An automated reviewer is usually trusted the day it is wired in. Nobody measures it. Then quality drops, and the team tunes the producing agent — the reviewer itself is never questioned. A reviewer that approves everything is useless, and one that invents problems is worse: the producer learns to satisfy it, real defects hide in the noise, and the review signal quietly becomes anti-signal. A published figure like Cognition's — about two bugs per agent-written pull request — shows the shape of the problem: the post gives a yield with no measurement method, no false-positive count and no known-outcome check, so on its own the number cannot tell you whether the reviewer is an instrument or a coin.

Measure the reviewer the way you measure any instrument: against jobs whose truth you already know. The audit produces two counts — real problems missed, and problems invented — and both are harder than they look. A finding that matches nothing on the truth list is not yet an invention; it is adjudicated against the code or the requirement first, so a reviewer that finds a genuine unseeded bug is credited, not penalised. The set includes clean jobs at a defect density close to live work, and it is split, so the examples used to repair the reviewer are never the jobs that score it. Before the audit runs, trust limits are declared — a maximum miss rate, a maximum inventions per job, and a maximum undecided findings per job above which the audit is inconclusive — and the reviewer's verdicts gate work only while its version's most recent audit on every set used meets each limit; a later failed or inconclusive audit withdraws trust. A changed reviewer is an unmeasured one, so every change to its model, prompt or criteria starts the audit again. Self-review cannot substitute for any of this: a reviewer grading its own output on its own criteria has no outside truth to be wrong against ([BP-0059](/agent-engineering/workflow/validate-with-proof-not-claims/) for the evidence standard).

## Rules

1. **MUST** measure every automated reviewer before trusting its verdicts: run it on a set of finished jobs whose truth is already known — confirmed outcomes, or work seeded with known defects — that includes clean jobs and a defect density close to live work, and record how many real problems it missed and how many it invented, counting as inventions only the pointed findings that an adjudicator other than the audited reviewer rejects.
2. **MUST** repair the reviewer before tuning the producing agent when it invents more problems than it finds: a reviewer whose false positives outnumber its true positives degrades every workflow that trusts it.
3. **MUST NOT** count a finding that does not point at something specific — this line, this test, this requirement. A finding that does is a **pointed** finding. "This could be more robust" is not a finding: it belongs in neither column of the count, and the number of unpointed findings is recorded separately, so a vague reviewer does not look clean.
4. **SHOULD** end the search for new findings when a round produces no new pointed finding; another round only makes the text longer. An empty round ends the search, not the review — open findings and approval follow [BP-0036](/software-engineering/version-control-review/review-agent-written-changes/) rules 10 and 11.
5. **MUST** re-run the audit whenever the reviewer's model, prompt or criteria change, and record the missed and invented counts against that reviewer version, as [BP-0050](/operations/evaluation/detect-model-drift/) rule 5 runs its golden set on every change event. Until the re-audit meets the declared limits (rule 7) on every set used, the changed reviewer's verdicts do not gate work.
6. **MAY** use the audited miss rate to estimate the escapes expected when the reviewer is the only review — defect prevalence multiplied by miss rate — and compare that estimate with the owner's tolerable defect rate when sizing a sample. [BP-0104](/software-engineering/version-control-review/sample-review-when-agent-output-outpaces-review/) owns sampling; the tolerable rate is the owner's risk choice, not an output of this audit.
7. **MUST** declare, before the audit runs, the trust limits — the maximum miss rate, the maximum inventions per job, and the maximum undecided findings per job at which the audit is still conclusive — and trust the reviewer's verdicts only while the version's most recent audit on every set used meets the first two limits with the whole run-to-run range and stays conclusive. A later audit that breaches a limit, or is inconclusive, withdraws trust. A reviewer that approves everything fails the miss-rate limit on any set that contains known problems.

## When to apply

Apply it to every automated reviewer whose verdicts gate or guide work: a review agent that reads agent-written pull requests ([BP-0036](/software-engineering/version-control-review/review-agent-written-changes/)), an output judge in an evaluation, a grader that scores generated work, a classifier that routes items by quality. Run the audit before the reviewer's first trusted verdict, and again after every change to its model, prompt or criteria (rule 5).

The audit is the right first move whenever quality drops and the temptation is to tune the producing agent: check the instrument before adjusting the machine that depends on it (rule 2). It also gives a sampling plan ([BP-0104](/software-engineering/version-control-review/sample-review-when-agent-output-outpaces-review/)) an input it otherwise has to guess: the escape rate to expect when the reviewer runs alone (rule 6).

Deterministic checks — a linter, a type checker, a test suite — are verified by their own tests, not by this audit; it targets the judgment layer, where verdicts are opinions a model produced. Severity grading inside those verdicts follows [BP-0006](/operations/evaluation/evaluate-agent-output/); keeping the audit's counts honest in a wider scorecard follows [BP-0190](/operations/evaluation/score-agent-and-factory-effectiveness-with-a-small-outcome/) rule 2, which refuses numbers taken from a run's own report.

## Procedure

1. Build the known-truth set. About twenty jobs is a starting point that finds gross failures, not a precise rate. Include clean jobs and keep the defect density close to live work, so the ratio of finds to inventions is not an artifact of seeding: a set where every job carries three seeded defects makes finds easy and inventions rare, and a set of clean jobs makes every finding an invention. Build the truth either from confirmed outcomes (merged work later proven good or defective, from merge history and the tracker; a job clean at 14 days of follow-up has no known defect, which is not the same as defect-free) or by seeding good finished work with a declared list of specific defects. Split the set in two: a **repair split**, the only source of examples used to repair the reviewer, and a **held-out split**, the only source of the scores that decide trust ([BP-0083](/agent-engineering/workflow/build-self-improving-agents-safely/) rule 7). Record, for every job, the list of real problems, each one pointed.
2. Keep the held-out split away from the reviewer's prompt, examples and few-shot material: a reviewer scored on jobs it has already seen is calibrated against memory, not truth. The repair split is the only permitted source of repair examples — the reviewer is run on it too, and its findings adjudicated (step 5), to produce those examples. Repair-split scores never decide trust.
3. Declare the trust limits before the first run: the maximum miss rate, the maximum inventions per job, and the maximum undecided findings per job at which the audit is still conclusive (rule 7). A limit chosen after the counts are seen is not a limit.
4. Run the reviewer on each split in its production configuration — the same model, prompt and criteria it will use on live work — several times per job, three at a minimum ([BP-0065](/operations/evaluation/benchmark-models-on-your-own-tasks/) rule 5). Define every count as the median per run across the runs, with the run-to-run range beside it; never total a count over runs. Treat a difference smaller than the spread as no difference ([BP-0065](/operations/evaluation/benchmark-models-on-your-own-tasks/) rule 10, [BP-0050](/operations/evaluation/detect-model-drift/) rule 6), and read a rate against its limit only as its whole range: a limit is met when the entire range is within it. Only the held-out counts are recorded in the calibration record and judged against the limits.
5. Classify the findings in two passes. First, pointedness (rule 3): unpointed findings are recorded separately and enter neither column. Second, each pointed finding either matches a known problem — a **find** — or is unmatched. Adjudicate every unmatched finding against the code or the requirement, by a person or a process other than the audited reviewer, reproducing it where possible ([BP-0059](/agent-engineering/workflow/validate-with-proof-not-claims/) rule 8): **confirmed** → added to the truth list and counted as a find; **refuted** → an invention; **cannot be settled** → **undecided**, recorded separately, in neither count. A known problem with no matching finding is a **miss**.
6. Record the calibration entry against the reviewer version — resolved model id, prompt hash, criteria version — and the set and split it was measured on, so no count is read against the wrong version ([BP-0127](/operations/evaluation/bind-every-model-metric-to-its-model-and-data-versions/)): finds, misses, inventions, undecided, unpointed, and the miss rate, inventions per job and undecided per job, each as a median with its range. The arithmetic must hold: finds plus misses equals the known problems, including any confirmed during adjudication.
7. Act on the counts. Inventions outnumber finds → repair the reviewer first (rule 2): require a pointer in every finding, tighten the criteria, few-shot with adjudicated examples drawn only from the repair split — never an unadjudicated finding as a negative example — then re-audit on the held-out split. A declared limit unmet on the version's most recent audit of any set used, or an inconclusive audit → trust is withdrawn and the verdicts do not gate work until an audit on every set used meets each limit again (rule 7). Any change to the reviewer's model, prompt or criteria starts the audit again (rule 5).

## Examples

A seeded audit with both splits, declared limits and adjudication. Live review on this stream finds a real problem in about one job in three, so the set keeps that density. Every count is the median per run across three runs per job, with the range beside it; counts are never totalled over runs:

```text
set 2026-12-a: 20 jobs — 13 clean, 7 defect-bearing with 3 seeded defects each (21 seeds)
splits:        repair 8 jobs (5 clean, 3 defect-bearing, 9 seeds)
               held-out 12 jobs (8 clean, 4 defect-bearing, 12 seeds)
limits declared before the run (R7): max miss rate 0.25 · max inventions/job 0.5 · max undecided/job 0.5

reviewer v3 on held-out:
  pointed findings matching a seed ............ 9 finds
  unmatched pointed findings ........ 21 → adjudicated (not by the reviewer):
       3 confirmed real unseeded problems → truth list 12 → 15, counted as finds
       9 refuted ........................... inventions
       9 cannot be settled ................. undecided (neither column)
  misses = 15 known − 12 finds = 3        unpointed findings: 5, recorded separately (R3)

  miss rate 3/15 = 0.20 median, range 0.13–0.27 → range not within 0.25 → limit NOT met ✗
  inventions per job 9/12 = 0.75 median, range 0.58–0.92 → range not within 0.5 → NOT met ✗
  undecided per job 9/12 = 0.75 → above 0.5 → the audit is inconclusive: it grants no trust (R7)
  finds 12 > inventions 9, so rule 2's trigger does not fire — the limits do
  verdict: repair-required (R7)
```

The repair required a pointer in every finding and few-shot the reviewer with adjudicated examples drawn only from the repair split. v4 was then scored on the same held-out split, which no repair material had touched:

```text
reviewer v4 on held-out:
  finds 13 (12 seeds + 1 of the 3 unseeded problems confirmed in v3's audit,
            already on the truth list — known problems stay at 15)
  unmatched 6 → 2 refuted (inventions), 4 undecided     unpointed: 4
  misses = 15 − 13 = 2

  miss rate 2/15 = 0.13 median, range 0.07–0.20 → within 0.25 ✓
  inventions per job 2/12 = 0.17 median, range 0.08–0.25 → within 0.5 ✓
  undecided per job 4/12 = 0.33 median, range 0.17–0.42 → within 0.5 ✓ conclusive
  verdict: trusted — every declared limit met with its whole range (R7)
  arithmetic: v3 finds 12 + misses 3 = 15 known; v4 finds 13 + misses 2 = 15 known ✓
```

The calibration record carries the limits, the splits and the version each count belongs to (rules 5 and 7, [BP-0127](/operations/evaluation/bind-every-model-metric-to-its-model-and-data-versions/)):

```yaml
# author: Stephen Eaton
reviewer_audits:
  limits: { max_miss_rate: 0.25, max_inventions_per_job: 0.5, max_undecided_per_job: 0.5 }  # declared before the first run (R7)
  runs:
    - set: 2026-12-a            # splits: repair 8 jobs, held_out 12; 12 seeds + 3 confirmed in v3 = 15 known
      reviewer: { model: model-a@1, prompt: 9f2c1b, criteria: v2 }
      scored_on: held_out       # counts are medians over 3 runs per job, ranges beside
      counts: { finds: 12, misses: 3, inventions: 9, undecided: 9, unpointed: 5 }
      rates: { miss: 0.20, miss_range: [0.13, 0.27], inventions_per_job: 0.75,
               inventions_range: [0.58, 0.92], undecided_per_job: 0.75, undecided_range: [0.58, 0.92] }
      verdict: repair-required  # miss and inventions ranges outside their limits; undecided makes it inconclusive
    - set: 2026-12-a
      reviewer: { model: model-a@1, prompt: c77e09, criteria: v3 }   # pointer requirement added
      scored_on: held_out       # unchanged since v3; repair examples came from the repair split only
      counts: { finds: 13, misses: 2, inventions: 2, undecided: 4, unpointed: 4 }
      rates: { miss: 0.13, miss_range: [0.07, 0.20], inventions_per_job: 0.17,
               inventions_range: [0.08, 0.25], undecided_per_job: 0.33, undecided_range: [0.17, 0.42] }
      verdict: trusted          # every limit met with its whole range
    - set: 2027-01-b            # 20 merged pull requests, 6 known problems (see below)
      reviewer: { model: model-a@1, prompt: c77e09, criteria: v3 }
      scored_on: full_set
      counts: { finds: 3, misses: 3, inventions: 11, undecided: 0, unpointed: 6 }
      rates: { inventions_per_job: 0.55, inventions_range: [0.45, 0.65],
               undecided_per_job: 0.0, miss_rate: 0.50, miss_assessable: false }   # 6 known problems cannot bound it
      verdict: repair-required  # inventions limit breached and rule 2 fires; v4's trust is withdrawn (R7)
```

A confirmed-outcome set needs no seeding — merge history is the truth. Twenty merged agent-written pull requests followed for 14 days: 14 have no known defect at follow-up (no known defect, not proven defect-free), and 6 were defective — 3 reverted, 3 patched after merge — so the 6 defect lists are the known problems:

```text
reviewer v4 on set 2027-01-b (20 jobs, 6 known problems):
  finds 3   misses 3   inventions 11 (all 11 adjudicated and refuted)   undecided 0   unpointed 6
  finds + misses = 6 ✓
  inventions per job 11/20 = 0.55 median, range 0.45–0.65 → the whole range is above 0.5 → limit breached (R7)
  inventions (11) also outnumber finds (3) → rule 2 fires: repair the reviewer
  miss rate 3/6 = 0.5, but with 6 known problems the 95% interval runs roughly 0.19–0.81:
  this set cannot bound the miss rate, so the miss-rate limit is recorded as not assessable here
  verdict: repair-required (R7 limit breached, rule 2 fired) — v4 passed 2026-12-a and now fails
  2027-01-b, so under rule 7's most-recent-audit test v4 is no longer trusted and its verdicts
  do not gate work until an audit on every set used meets each limit again
```

A reviewer that approves everything fails here with no arithmetic at all: it returns no findings, so finds 0, misses 6 of 6, inventions 0. The inventions limit would pass it — the miss-rate limit is what fails it, which is why rule 7 declares both.

Estimating expected escapes for a sampling plan (rule 6). A different reviewer, on another stream, audited and currently trusted: stated prevalence — about 10% of agent-written changes on that stream carry a defect that matters. Audited miss rate: 0.13, its whole range within its declared limit. Expected escapes when that reviewer is the only review: 0.10 × 0.13 = 0.013, about 1.3% of all changes. The owner's tolerable defect rate for the stream is 1.0% — a risk choice the owner made, not a measurement. The reviewer alone does not reach it, so the reviewer is tightened or a deterministic check is added; [BP-0104](/software-engineering/version-control-review/sample-review-when-agent-output-outpaces-review/) sizes its sample against the 1.0%, never against the miss rate.

## Anti-patterns

- **Trusting the reviewer from the day it is wired in.** No measurement, no trust; the first verdict is believed only after the first audit (rule 1).
- **One passing audit as a licence forever.** Trust follows the version's most recent audit on every set used; a later failed or inconclusive audit withdraws it (rule 7).
- **Counting "this could be more robust" as a find.** An unpointed finding proves nothing and enters neither column; its count is recorded separately, so vagueness is visible (rule 3).
- **Counting an unmatched finding as an invention before adjudication.** That penalises the reviewer for finding a real unseeded bug; only an adjudicated rejection is an invention (rule 1).
- **Tuning the producing agent against an unmeasured reviewer.** The producer learns to satisfy a noisy judge, and real defects hide in the noise (rule 2).
- **Measuring only the miss rate.** A reviewer that approves everything misses everything and invents nothing; every declared limit is needed to fail it (rule 7).
- **Choosing the limits after seeing the counts.** A limit moved to pass the reviewer is not a limit (rule 7).
- **Totalling counts over runs instead of taking medians.** Three runs of the same job are three looks at one count, not three counts; report the median with its range (Procedure step 4).
- **One audit, forever, after changes.** The model, prompt or criteria change and the old counts are still cited; a changed reviewer is unmeasured until the re-audit (rule 5).
- **Scoring the reviewer on jobs used to repair it, or few-shotting with unadjudicated findings as negative examples.** The first calibrates memory; the second teaches the reviewer that real problems are noise (Procedure steps 1–2 and 7).
- **Deleting misses because a later round caught them.** A miss is a miss at first verdict; what the second round caught is a different measurement.
- **Reading one run as a rate.** Outputs vary between runs; report ranges across several runs per job and treat a difference inside the spread as no difference ([BP-0065](/operations/evaluation/benchmark-models-on-your-own-tasks/) rules 5 and 10).
- **Comparing rates across sets with different defect densities.** The ratio of finds to inventions moves with density, not only with the reviewer (rule 1).
- **Deriving the tolerable defect rate from the miss rate.** The tolerable rate is the owner's risk choice; the miss rate estimates expected escapes to compare against it (rule 6).
- **Treating a job clean at follow-up as proven defect-free.** Clean means no known defect; the truth list is what was confirmed, not everything that is true (Procedure step 1).
- **Letting the reviewer grade its own audit.** The truth comes from outside the reviewer — the seed list, the merge history, the adjudication ([BP-0059](/agent-engineering/workflow/validate-with-proof-not-claims/)).
- **Turning the audit into a scoreboard for the producer.** The counts measure the instrument; scoring producing agents with them inverts the practice ([BP-0083](/agent-engineering/workflow/build-self-improving-agents-safely/) owns safe self-improvement loops).

## Checklist

- [ ] The reviewer ran, before its first trusted verdict, on a known-truth set that includes clean jobs at a defect density close to live work, and every unmatched finding was adjudicated before being counted (R1)
- [ ] When inventions outnumbered finds, the reviewer was repaired and re-audited before the producing agent was tuned (R2)
- [ ] Only pointed findings are counted; the unpointed count is recorded separately and enters neither column (R3)
- [ ] A round with no new pointed finding ends the search for new findings, not the review — open findings and approval follow BP-0036 rules 10 and 11 (R4)
- [ ] The audit re-ran after every change to the reviewer's model, prompt or criteria, counts recorded against that version; until it meets the declared limits on every set used, the changed reviewer's verdicts do not gate work (R5)
- [ ] Where sampled review is used, expected escapes (prevalence × miss rate) are compared with the owner's tolerable defect rate, which stays the owner's risk choice (R6)
- [ ] Maximum miss rate, maximum inventions per job and maximum undecided findings per job were declared before the audit ran, each rate read as its whole run-to-run range, and trust holds only while the version's most recent audit on every set used meets the limits — a later breach or inconclusive audit withdraws it; an approve-everything reviewer fails the miss-rate limit (R7)
