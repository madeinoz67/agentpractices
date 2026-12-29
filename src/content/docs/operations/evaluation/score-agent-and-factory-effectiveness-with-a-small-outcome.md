---
title: Score agent and factory effectiveness with a small outcome scorecard
description: Keep one small scorecard of outcome metrics for agents and the factory — escaped defects paired with speed, distributions, rework by model, cost and human effort — measured from recorded evidence, reviewed on a cadence, and raising an attributed over-engineering trigger when flow worsens after a new gate.
id: BP-0190
domain: D.OPS.EVL
type: guideline
roles: [orchestrator, planner]
stage: [plan, operate]
status: draft
version: 1.1.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9]
updated: 2026-12-29
reviewed: 2026-12-29
review_by: 2027-06-29
related: [BP-0051, BP-0098, BP-0156, BP-0180, BP-0183, BP-0102, BP-0103, BP-0038, BP-0127, BP-0110, BP-0049, BP-0188]
superseded_by: null
sources:
  - title: "DORA — DORA's software delivery metrics: the four keys"
    url: https://dora.dev/guides/dora-metrics-four-keys/
    note: Defines change failure rate, lead time for changes, deployment frequency and time to restore; the basis for pairing every throughput metric with an escaped-defect rate (rule 3) and measuring cycle time as flow (rule 4).
  - title: "NIST SP 800-55 Rev. 1 — Performance Measurement Guide for Information Security"
    url: https://csrc.nist.gov/pubs/sp/800/55/rev1/final
    note: A measurement programme needs written definitions, data sources, owners, baselines and targets before the numbers are used to decide; the basis for the one-page metric definitions and ownership in rule 1 and for tying every number to its recorded evidence in rule 2.
  - title: "Accelerate (Forsgren, Humble, Kim) — DORA research on delivery performance"
    url: https://dora.dev/research/
    note: Finds that speed and stability move together when verification is sound, and that tuning one without the other misleads; behind the paired measures in rule 3, the like-for-like distributions in rule 4 and the inspection of sudden improvements in rule 8.
---

## Rules

### Keep one small scorecard

1. **MUST** keep one small scorecard — eight or so outcome metrics at most — covering quality (defects that escaped to the default branch or later), review yield (findings caught before merge by severity), flow (cycle time, rework rounds), cost (per merged change), and human effort (interventions and wait on a person); write each metric's definition, formula, data source, owner, baseline and target in one place.

### Derive every number from recorded evidence

2. **MUST** derive every metric from recorded evidence — the ledger, review records, merge history, gateway usage records — not from a run's own report, and state the sample and coverage behind each number; an item without a record is counted as unknown, not as a success.

### Pair speed with escaped defects

3. **MUST** pair every speed or throughput metric with an escaped-defect measure (for example the change failure rate: merges followed by a revert, or by a defect found after merge), so the number cannot improve by weakening verification ([BP-0156](/operations/evaluation/measure-the-exploit-rate-not-just-the-pass-rate/), [BP-0038](/software-engineering/testing/keep-tests-honest/)).

### Report distributions and compare like with like

4. **MUST** report distributions — median and 85th percentile with the items behind them — and compare like-for-like change classes; never tune on an overall mean, and treat rework rounds and returned items as flow cost ([BP-0098](/operations/observability/measure-agent-line-flow-not-just-individual-runs/) rules 2 and 6).

### Attribute rework to the resolved model and role

5. **SHOULD** attribute the scorecard's rework and first-pass approval figures to the resolved model, role and change class recorded on each review round ([BP-0051](/operations/observability/observe-agent-workflows/) rule 7), and let a sustained rate above the class baseline open a review of that role's model or effort assignment ([BP-0049](/agent-engineering/workflow/match-model-and-effort-to-the-role/), [BP-0183](/operations/observability/attribute-failed-agent-attempts-before-updating-model-scores/)).

### Review on a cadence and record each change

6. **MUST** review the scorecard on a fixed cadence; for each improvement change one thing at a time, state the expected movement, and record the before and after numbers beside the change ([BP-0103](/agent-engineering/workflow/amend-the-agent-environment-when-the-same-failure-repeats/)).

### Show leading indicators beside the outcomes

7. **SHOULD** show leading indicators (open critical or high findings in review, oldest ready item's age, check failure rate, rounds in flight, time an item waits on a control gate or human approval by named gate, queue waiting on a person) next to the lagging outcomes, with each item's ID ([BP-0051](/operations/observability/observe-agent-workflows/) rule 6, [BP-0110](/multi-agent-systems/coordination-handoff/sweep-open-work-for-stalls-instead-of-trusting-assignments/)).

### Trust only checks the agent cannot edit, and inspect jumps

8. **MUST** take metrics an agent can influence from checks the agent does not control or cannot edit, and inspect the items behind any sudden improvement before accepting it as real ([BP-0102](/agent-engineering/workflow/earn-agent-autonomy-with-verification-evidence/) rule 7).

### Treat worsening flow as an over-engineering signal

9. **SHOULD** treat cycle time (median or 85th percentile) worsening against its baseline, or a growing open backlog ([BP-0188](/operations/observability/make-the-work-backlog-observable-count-it-age-it-alarm-on-it/)), after adding a review or control gate as an over-engineering signal, and make the trigger carry its own attribution of when and why things started going wrong: the window where the worsening began beside the date the control was added, the wait on that gate measured separately from work time before and after, and the items the gate held ([BP-0098](/operations/observability/measure-agent-line-flow-not-just-individual-runs/) rules 3 and 6). Over-engineering can occur and causes a large drop in agent and workflow performance, so this attributed trigger is where its root cause analysis starts: when the attribution confirms the gate, have the owner simplify or remove the gate rather than add another round or approval. Best practices exist to make agents more efficient, reliable and safe, always balanced against usability and agility; do not improve a metric by weakening verification (rule 3).

## When to apply

An agent factory or team collects plenty of activity — merges, tokens, runs — and almost no effectiveness numbers, so improvements are guessed and regressions are noticed late. Existing practices cover pieces: per-workflow telemetry ([BP-0051](/operations/observability/observe-agent-workflows/)), line-flow metrics such as cycle time, WIP and rework ([BP-0098](/operations/observability/measure-agent-line-flow-not-just-individual-runs/)), exploit rate in evaluations ([BP-0156](/operations/evaluation/measure-the-exploit-rate-not-just-the-pass-rate/)), routing by verified outcomes ([BP-0180](/operations/model-gateways-routing/govern-adaptive-model-routing-by-verified-outcomes-and/)) and autonomy evidence ([BP-0102](/agent-engineering/workflow/earn-agent-autonomy-with-verification-evidence/)). What is missing is the small set of outcome measures that tells an owner whether the agents and the factory are getting better: how many defects escape past review, how much rework each change takes and by which model, how long a change takes and where it waits on a person, what a merged change costs, and how often a person has to intervene. Without written definitions a raw count (merges per week, tokens per day) rises while quality falls. Example: a build loop merged agent pull requests with a first-pass approval rate of about one in three on security-sensitive changes and one pull request through fourteen review rounds on a fast model, before anyone had a number that said the model assignment was wrong.

The scorecard must also guard against the process itself: over-engineering can occur and causes a large drop in agent and workflow performance. Example: in one agent factory, a one-hour approval-automation change ran a full day across ten review rounds, each reviewed by a model from a family other than the builder's, while the open pull request backlog grew to twelve — each control was individually justified, and no metric said the gates now cost more than the work they protected. Flow returned when commits carried a known identity, when the owner held a bypass for emergencies, when agents opened pull requests under their own GitHub App or bot account, when one reviewer looked only at the ready-to-merge revision, and when one request-changes round was the cap. Because each gate's wait comes from the ledger's own timestamps and each control change is recorded one at a time (R6), the trigger can arrive with its own attribution — when the worsening began beside the date the control was added, and why: the specific gate's wait before and after, with the items it held — which is where the root cause analysis of over-engineering starts.

Apply this practice to any agent factory, team or delivery loop that repeatedly produces changes its owner wants to improve. Use [BP-0051](/operations/observability/observe-agent-workflows/) for per-workflow telemetry, [BP-0098](/operations/observability/measure-agent-line-flow-not-just-individual-runs/) for station-level flow and [BP-0127](/operations/evaluation/bind-every-model-metric-to-its-model-and-data-versions/) when comparing model versions; this practice owns the scorecard that sits above them and the rules for reading it honestly.

## Procedure

1. Write the scorecard in one committed file — for example `scorecard.yaml` — with at most about eight metrics across the five groups: quality, review yield, flow, cost and human effort. For each metric record its definition, formula, data source, owner, baseline and target (R1). If a metric cannot state its source and owner, drop it or find both before reporting it.
2. Build each metric from the recorded evidence of record: the ledger, kept review-round records, merge and revert history, the issue tracker and gateway usage records. Join by change ID. Record the sample size and coverage behind every number; list items with no record as `unknown` and never fold them into the numerator or denominator as successes (R2).
3. For every speed or throughput metric, name the escaped-defect measure it is paired with and define its observation window — for example the change failure rate over merges followed for 14 days after merge: reverts plus defects first found after merge, divided by merged changes, with the failed item IDs listed (R3).
4. Compute each metric as a distribution: median and 85th percentile with the items at and above the 85th percentile listed. Stratify every comparison by change class so documentation, feature and security-sensitive changes are not averaged together. Count request-changes review rounds and items returned to an implementer as flow cost alongside cycle time (R4).
5. For each review round, record the resolved builder model from the gateway usage record (not the client's echoed name), the role and the change class. Report rework rounds and first-pass approval by model within each class. A model whose sustained rework rate sits above the class baseline is a signal to review that role's model or effort assignment, after ruling out reviewer strictness, specification and harness causes ([BP-0183](/operations/observability/attribute-failed-agent-attempts-before-updating-model-scores/)) (R5).
6. Put the scorecard review on a fixed cadence, for example weekly or every release. For each improvement, change one thing, state the expected movement before the change, and append the before and after numbers and the window beside the change record (R6).
7. On the same view, show the leading indicators with item IDs — open critical and high findings in review, oldest ready item's age, check failure rate, rounds in flight, the time an item waits on a control gate or human approval by named gate, and the queue waiting on a person — next to the lagging outcomes, so a stall is visible before it shows up in cycle time (R7).
8. Before trusting a metric, confirm the check behind it is not editable by the agents it measures (required checks and branch rules on the default branch, gateway records, merge history). When a metric improves suddenly, sample the items behind it first: look for skipped or weakened checks, smaller or easier changes, a shift in change-class mix, a shorter observation window or missing records, and reject or annotate the number if any explains it (R8).
9. When cycle time (median or 85th percentile) worsens against its baseline, or the open backlog grows, after adding a review or control gate, raise the over-engineering trigger with its attribution attached: the window where the worsening began beside the date the control was added, the wait time on that gate measured separately from work time before and after, and the item IDs the gate held. The attribution confirms the gate when the worsening began with the control's date and the wait that grew is the wait on that gate; when the worsening began earlier, or the gate's wait did not change, the gate is not the cause and stays. A confirmed gate that still stops critical and high findings before merge is short of capacity, not over-engineered: change capacity there first ([BP-0098](/operations/observability/measure-agent-line-flow-not-just-individual-runs/) rule 5). Otherwise the owner decides whether to simplify or remove the gate — one recorded change with its expected movement (R6) — rather than adding another round or approval; check afterwards that the paired escaped-defect measure did not worsen (R3, R9).

## Examples

One scorecard file, eight metrics, one owner and a baseline and target for each (R1):

```yaml
# author: Stephen Eaton
# scorecard.yaml — the one place metric definitions live. Eight metrics at most (R1).
window: 14d
review_cadence: weekly
metrics:
  - id: change-failure-rate
    group: quality
    definition: Merged changes later reverted, or with a defect first found after merge within 14 days
    formula: failed_merges / merged_changes (item IDs listed)
    source: merge history + revert commits + post-merge defect links
    owner: orchestrator
    baseline: "0.18 (n=64, 2026-11-17..2026-11-30)"
    target: "<= 0.10"
  - id: escaped-defects
    group: quality
    definition: Defects first found on the default branch or in production, by severity
    formula: count by severity per 100 merged changes
    source: issue tracker severity labels linked to a merge commit
    owner: orchestrator
    baseline: "S1 1, S2 4 per 100 changes (n=64)"
    target: "0 S1; <= 2 S2 per 100 changes"
  - id: review-yield
    group: review
    definition: Critical and high findings caught before merge per merged change
    formula: pre_merge_findings_by_severity / merged_changes
    source: kept review-round records
    owner: reviewer
    baseline: "C 0.7, H 1.1 per change (n=64)"
    target: "H >= 1.0 while change-failure-rate <= 0.10"
  - id: cycle-time
    group: flow
    definition: Hours from ready-for-review to merge, reported as median and 85th percentile
    formula: p50, p85 of merge_at - ready_at (p85 item IDs listed)
    source: ledger state timestamps + merge history
    owner: orchestrator
    baseline: "p50 19h, p85 61h (n=64)"
    target: "p50 <= 12h, p85 <= 36h"
  - id: rework-rounds
    group: flow
    definition: Request-changes review rounds per merged change, and returned items
    formula: p50, p85 of review rounds; count of items returned to implementer
    source: kept review-round records
    owner: reviewer
    baseline: "p50 1, p85 4; first-pass approval 31% (n=64)"
    target: "p85 <= 2; first-pass approval >= 60%"
  - id: cost-per-merged-change
    group: cost
    definition: Gateway spend for every attempt behind a merged change, including failed attempts
    formula: sum(usage.cost_usd) / merged_changes
    source: gateway usage records joined by change ID
    owner: orchestrator
    baseline: "$2.14 (n=64)"
    target: "<= $1.50"
  - id: human-interventions
    group: effort
    definition: Person actions to move a change (unblock, manual fix, override)
    formula: intervention events per 100 merged changes
    source: ledger human-action entries
    owner: planner
    baseline: "9 per 100 changes (n=64)"
    target: "<= 4 per 100 changes"
  - id: human-wait
    group: effort
    definition: Hours a ready change waits on a person (approval, answer, unblock)
    formula: p50, p85 of summed human-wait hours per merged change (p85 item IDs listed)
    source: ledger wait intervals
    owner: planner
    baseline: "p50 3.5h, p85 14h (n=64)"
    target: "p50 <= 2h, p85 <= 8h"
```

A weekly report shows distributions with item IDs, like-for-like classes, coverage and unknowns, per-round model attribution and leading indicators (R2, R4, R5, R7). The report is published after the observation window closes, not on the day the merge cohort ends:

```text
scorecard — 2026-12-29 — merges 2026-12-01..2026-12-14 (n=41 merged; 3 no gateway record → unknown)
observation: every merge followed 14 days; window closed 2026-12-28

lagging outcomes, compared within change class
class=security  n=11  change-failure-rate 0.27 = 3/11 (#412 revert, #418 post-merge, #427 revert)
                      rework p50 2 p85 5 (top: #404:5, #409:5)  first-pass 18% = 2/11
class=docs      n=14  change-failure-rate 0.00 = 0/14  rework p50 1 p85 1  first-pass 86% = 12/14
class=feature   n=16  change-failure-rate 0.06 = 1/16 (#431 post-merge)  rework p50 1 p85 3 (top: #440:4, #442:3)  first-pass 50% = 8/16

cycle-time hours        p50 17   p85 54   (items >= p85: 7; top: #404 71h, #419 66h, #421 58h)
rework rounds           p50 1    p85 4    (items >= p85: 7; top: #404 5, #409 5, #419 4)
cost per merged change  $2.21            coverage 38/41; unknown: #431, #433, #438
human interventions     8.5 per 100 changes (n=41)
human wait hours        p50 3.2  p85 12.5 (items >= p85: 7; top: #404 19h, #419 16h, #427 14h)

by builder model within class=security (resolved ids from per-round gateway usage records)
  model-a     n=6  rework p50 1 p85 2  first-pass 33% = 2/6
  model-fast  n=5  rework p50 3 p85 5  first-pass 0% = 0/5  → above class baseline; review role assignment
  mixed-model: 0   review-round coverage: 41/41   unknown: none

leading indicators
  open critical/high findings in review: 2 (#441 C1, #444 H1)
  oldest ready item: #440 ready 31h, waiting on a person
  check failure rate: 0.22 (11/50 runs)
  rounds in flight: 7
  gate wait, open items by named gate: review 2 (#445 31h, #446 18h); owner approval 1 (#447 9h)
  gate wait on merged items: p50 1.8  p85 9.4 (items >= p85: 5; top: #404 14h at review, #419 12h at owner approval)
  queue waiting on a person: 3
```

Computing the paired metrics, distributions and review attribution from records. Missing review-round evidence is reported as unknown with its item IDs and coverage; a change whose builder model changed between rounds is reported as `mixed-model` rather than charged to one model (R2, R3, R4, R5):

```ts
// author: Stephen Eaton
export type MergeRecord = {
  changeId: string;
  changeClass: string;
  outcome: 'clean' | 'reverted' | 'post-merge-defect' | 'unknown';
};

export type ReviewRound = {
  changeId: string;
  round: number;
  changeClass: string;
  builderModel?: string; // resolved id from the gateway usage record; undefined = unknown (R2)
  role: string;
  outcome: 'approved' | 'changes-requested';
};

export function changeFailureRate(records: MergeRecord[]) {
  const known = records.filter((r) => r.outcome !== 'unknown');
  const unknown = records.filter((r) => r.outcome === 'unknown');
  const failed = known.filter((r) => r.outcome !== 'clean');
  return {
    n: known.length,
    coverage: records.length ? known.length / records.length : 0,
    unknownIds: unknown.map((r) => r.changeId), // R2: unknown, never counted as clean
    rate: known.length ? failed.length / known.length : null,
    items: failed.map((r) => r.changeId), // R3: the items behind the number
  };
}

export function distribution(values: number[]) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const at = (p: number) => sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)];
  return { n: sorted.length, p50: at(50), p85: at(85) };
}

export function costPerMergedChange(records: Array<{ changeId: string; costUsd?: number }>) {
  const withCost = records.filter((r) => r.costUsd !== undefined);
  return {
    n: withCost.length,
    coverage: records.length ? withCost.length / records.length : 0,
    unknownIds: records.filter((r) => r.costUsd === undefined).map((r) => r.changeId), // R2
    value: withCost.length ? withCost.reduce((s, r) => s + (r.costUsd as number), 0) / withCost.length : null,
  };
}

export function reviewRework(changes: MergeRecord[], rounds: ReviewRound[]) {
  const byChange = new Map<string, ReviewRound[]>();
  for (const round of rounds) byChange.set(round.changeId, [...(byChange.get(round.changeId) ?? []), round]);

  const unknownIds: string[] = [];
  const items = changes.map((change) => {
    const ordered = [...(byChange.get(change.changeId) ?? [])].sort((a, b) => a.round - b.round);
    // R2: rounds must run 1..n with no gap before the record counts as complete evidence.
    const roundsComplete = ordered.length > 0 && ordered.every((r, i) => r.round === i + 1);
    const attributable = roundsComplete && ordered.every((r) => r.builderModel !== undefined);
    if (!attributable) unknownIds.push(change.changeId); // missing round or model evidence is unknown, never dropped
    const models = new Set(ordered.flatMap((r) => (r.builderModel ? [r.builderModel] : [])));
    const builderModel = !attributable ? 'unknown' : models.size === 1 ? [...models][0] : 'mixed-model';
    return {
      changeId: change.changeId,
      changeClass: change.changeClass,
      attributable,
      builderModel, // one resolved model per change, 'mixed-model', or 'unknown' (R5)
      reworkRounds: ordered.filter((r) => r.outcome === 'changes-requested').length, // approvals are not rework (R4)
      firstPassApproved: roundsComplete ? ordered[0].outcome === 'approved' : null, // needs round 1 present (R5)
    };
  });

  const known = items.filter((i) => i.attributable); // R2: incomplete evidence is excluded from attribution
  const groups = new Map<string, typeof known>();
  for (const item of known) {
    const key = `${item.changeClass}/${item.builderModel}`;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return {
    n: known.length,
    coverage: changes.length ? known.length / changes.length : 0,
    unknownIds, // every incomplete change appears here and only here, so coverage falls below 100%
    byClassAndModel: [...groups].map(([key, rows]) => {
      const decided = rows.filter((r) => r.firstPassApproved !== null);
      return {
        key,
        n: rows.length,
        reworkRounds: distribution(rows.map((r) => r.reworkRounds)),
        firstPassApproval: decided.length
          ? decided.filter((r) => r.firstPassApproved).length / decided.length
          : null,
      };
    }),
  };
}
```

A change record states the expected movement before the change, changes one thing, and records the before and after numbers after the observation window closes (R6):

```text
2026-12-30  change: security-class builder role model-fast -> model-a (effort held at medium; one variable)
             expected: security first-pass approval 18% = 2/11 -> >=55%; rework p85 5 -> <=2;
                       change-failure-rate 0.27 = 3/11 -> <=0.15
             window: merges 2026-12-30..2027-01-12 (n=14 security merges, class=security); follow for 14d
2027-01-27  after:  first-pass 64% = 9/14  rework p85 2  change-failure-rate 0.07 = 1/14 (#451 revert)
             observation closed 2027-01-26 (14d after the last merge)
             decision: keep; reviewed at weekly scorecard. Next experiment: effort medium -> high, model-a unchanged
```

A second factory raises an over-engineering trigger after a new control gate. It is one change record: one change, its expected movement, and before and after numbers (R3, R6, R9):

```text
2026-12-24  trigger (R9) — when: cycle-time p50 9h -> 31h and open pull request backlog 3 -> 12 since
                       2026-12-22, the day a required-review ruleset was added;
                       why: gate wait on that gate, measured separately from work time, p50 2h -> 22h,
                       items held: #502 31h, #505 26h
             decision: the attribution confirms the gate; the owner changes one thing: one review at the
                       ready-to-merge revision replaces a review round on every revision
             expected:  gate wait p50 22h -> <= 6h; cycle-time p50 31h -> <= 12h; backlog 12 -> <= 4;
                       change-failure-rate stays <= 0.08 (baseline 0.06)
             window:    merges 2026-12-24..2027-01-06 (n=20); follow each merge for 14d
2027-01-07  after (flow):  gate wait p50 4h  cycle-time p50 11h  backlog 3  (n=20)
2027-01-21  after (pair):  change-failure-rate 0.05 = 1/20 (#518 revert); observation closed 2027-01-20,
                       14d after the last merge
             decision: keep; the paired defect measure did not worsen (R3)
```

## Anti-patterns

- **A dashboard of merges per week and tokens per day.** Activity rises while quality falls because nothing in the view measures outcome; the scorecard is outcome metrics with a paired defect measure, not activity counters (R1, R3).
- **Metrics taken from the run's own report.** An agent-reported success hides missing records and self-graded passes; every number comes from the ledger, review records, merge history or gateway usage records, and an item without one is unknown (R2).
- **Missing records counted as successes.** Dividing by all merges while only counting the observed failures makes coverage gaps look like quality; state the sample and coverage and list the unknowns (R2).
- **One overall mean cycle time, rework or approval rate.** A long tail and different change classes average out to a flattering number; report median and 85th percentile with the items and compare like-for-like classes (R4).
- **Tuning speed without the escaped-defect pair.** Cutting review rounds or skipping a check improves cycle time and first-pass approval while change failure rate climbs; speed moves only beside change failure rate (R3).
- **Rework counted as new work.** Returned items and request-changes rounds disappear from flow metrics unless counted as flow cost (R4).
- **Attributing rework to the requested alias or a single pooled model score.** Resolved model, role and change class are recorded per review round, and a high rework rate triggers a review of the role assignment rather than an immediate score change (R5).
- **Changing several things at once, or changing without a before number.** With no stated expectation and one change, a movement cannot be attributed; record one change, its expected movement, and before and after numbers (R6).
- **Lagging outcomes only.** A stall on a person shows up in cycle time days later; leading indicators with item IDs surface it while it can still be cleared (R7).
- **Metrics from checks the agent can edit, and sudden jumps accepted at face value.** A pass rate that the measured agent can change is not evidence; when the number jumps, inspect the items behind it for skipped checks, easier changes, class-mix shifts or missing records before accepting it (R8).
- **Adding another gate when flow worsens after the last one.** Every control was individually justified and the whole line still stalls; when cycle time or backlog worsens after a new review or control gate, measure the wait on that gate, and when the attribution confirms the gate the owner simplifies or removes it rather than adding another round or approval (R9).
- **A trigger with no attribution.** An alert that says flow worsened, but not since when or at which gate, starts an argument, not an analysis; the trigger carries the date the control was added, the window where the worsening began, the gate's wait before and after, and the item IDs it held (R9).
- **Removing a gate the attribution does not confirm.** When the worsening began before the control was added, or the gate's wait did not change, the gate is not the cause; a gate that still stops critical and high findings before merge is short of capacity, not over-engineered (R9).

## Checklist

- [ ] One committed scorecard of at most about eight metrics covers quality, review yield, flow, cost and human effort, each with definition, formula, data source, owner, baseline and target (R1)
- [ ] Every metric is derived from recorded evidence, not a run's report, with sample and coverage stated; items without a record are listed as unknown (R2)
- [ ] Every speed or throughput metric is paired with an escaped-defect measure such as change failure rate over a stated window (R3)
- [ ] Metrics are reported as median and 85th percentile with the items behind them, compared within like-for-like change classes; rework rounds and returned items count as flow cost (R4)
- [ ] Rework and first-pass approval are attributed to resolved model, role and change class, and a sustained rate above the class baseline triggers a review of the role's model or effort assignment (R5)
- [ ] The scorecard has a fixed review cadence; each improvement changes one thing, states the expected movement, and records before and after numbers (R6)
- [ ] Leading indicators with item IDs — open critical/high findings, oldest ready item's age, check failure rate, rounds in flight, time waiting on a control gate or human approval by named gate, person-waiting queue — are shown beside the lagging outcomes (R7)
- [ ] Metric sources are checks the agent does not control or cannot edit; any sudden improvement is inspected at item level before it is accepted (R8)
- [ ] Worsening cycle time or a growing backlog after a new review or control gate raises an over-engineering trigger that carries its attribution — the window where the worsening began beside the control's date, the gate's wait before and after, and the items it held; when the attribution confirms the gate, the owner simplifies or removes it as one recorded change instead of another round or approval being added, without weakening verification (R9)
