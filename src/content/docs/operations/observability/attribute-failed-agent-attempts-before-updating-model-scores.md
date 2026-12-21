---
title: Attribute failed agent attempts before updating model scores
description: "Record each failed attempt's symptom apart from its attributed cause, with evidence and confidence; count every attempt once in end-to-end cost and reliability; score each component over a defined population of its eligible attempts, using only confident attributions; and recalculate scores when a diagnosis changes."
id: BP-0183
domain: D.OPS.OBS
type: guideline
roles: [orchestrator, reviewer]
stage: [verify, operate]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8]
updated: 2026-12-21
reviewed: 2026-12-21
review_by: 2027-06-21
related: [BP-0180, BP-0163, BP-0051, BP-0127, BP-0039, BP-0157]
superseded_by: null
sources:
  - title: "SWE-bench — evaluation harness report (swebench/harness/reporting.py)"
    url: https://github.com/SWE-bench/SWE-bench/blob/main/swebench/harness/reporting.py
    note: "Classifies why unresolved and errored instances failed, tiering environment failures apart from ambiguous ones, while those instances stay in the unresolved and error sets so the denominator is unchanged; the pattern behind rules 1, 4 and 5."
  - title: "OpenTelemetry semantic conventions — Recording errors"
    url: https://github.com/open-telemetry/semantic-conventions/blob/main/docs/general/recording-errors.md
    note: "Records failure class as an error.type attribute on one metric that counts successes and failures together, and notes that whether a status is an error depends on context; behind rules 1, 4 and 5."
  - title: "Kubernetes documentation — Jobs: Pod failure policy"
    url: https://kubernetes.io/docs/concepts/workloads/controllers/job/#pod-failure-policy
    note: "Maps a failure's cause to an action: a disruption (DisruptionTarget) is ignored and not counted against the retry limit, while a known application exit code fails the Job; the cause-to-recovery mapping of rule 8."
---

A provider rate limit, a missing compiler and an incorrect patch all fail the same CI job. If the router or the model scorecard reads each red job as evidence against the model, a provider outage on Tuesday looks like a quality regression, and a broken build image makes every model look worse. The opposite mistake is as common: drop the "not the model's fault" attempts from the metrics, and the workflow's real cost and reliability disappear with them.

These rules separate two questions. What did the workflow cost and how often did it finish? Every attempt counts toward that, whatever the cause. Which component should be scored down? Only the one the evidence points to. The cost side is governed by [BP-0180](/operations/model-gateways-routing/govern-adaptive-model-routing-by-verified-outcomes-and/) rule 2, which charges every retry and escalation to the policy that started it. This practice adds the attribution step that decides which quality score a failure may change.

## Rules

### Record cause apart from symptom

1. **MUST** record the observed symptom of a failed attempt (the failing check, exit code or error) separately from its attributed cause. Attribute to one or more of: model output, provider, harness or tools, execution environment, task specification, context, evaluator. Allow multiple causes and `unknown`.
2. **MUST** attach to each attribution a redacted evidence reference under [BP-0039](/operations/observability/trace-agent-runs/), the versions of the components involved, and a confidence level.
3. **MUST** keep the original attribution when a later diagnosis changes it, and record the revision beside it rather than overwriting it.

### Keep the totals

4. **MUST** count each attempt exactly once in end-to-end cost and reliability metrics, whatever its cause, as [BP-0051](/operations/observability/observe-agent-workflows/) and [BP-0180](/operations/model-gateways-routing/govern-adaptive-model-routing-by-verified-outcomes-and/) require. Where an attempt has several attributed causes, **MUST** define and document how it contributes to each component's metrics, for example one failure to each attributed component, never one per cause to the totals.

### Score components on a defined population

5. **MUST** calculate a component's quality over a defined, versioned population of eligible attempts: the attempts that used the component and either succeeded or failed with a cause attributed to it. Exclude attempts that failed for another component's cause or for an `unknown` cause, and report those counts beside the score. A failure count without its population is not a quality score.
6. **MUST** set a documented confidence threshold for an attribution to enter a quality score that drives routing, model selection or spend. An attribution below it counts as `unknown` until a reviewer confirms it.
7. **MUST** recalculate the affected component scores when an attribution is revised, and record the original attribution, the revision and the resulting score adjustment for audit. Flag any routing or promotion decision that relied on the corrected score for re-evaluation under [BP-0180](/operations/model-gateways-routing/govern-adaptive-model-routing-by-verified-outcomes-and/).

### Route recovery by cause

8. **SHOULD** map each cause to a recovery action (environment repair, provider back-off or failover, specification fix, model re-evaluation) independently of whether [BP-0163](/agent-engineering/workflow/classify-check-failures-as-refinable-or-terminal/) classes the check as refinable or terminal, and test that the mapping sends a missing compiler to environment repair, a rate limit to provider availability and a reproducibly incorrect patch to model quality.

## When to apply

Apply it wherever failed agent attempts feed a score that changes behaviour: a model scorecard, an adaptive router ([BP-0180](/operations/model-gateways-routing/govern-adaptive-model-routing-by-verified-outcomes-and/)), a drift alarm, or a weekly review that swaps models. A workflow with no such feedback still needs rule 4's totals, but can skip attribution.

Attribution costs effort, and much of it lands in `unknown` at first. That is the point: a large `unknown` count says the evidence is too thin to move a score, which is better than moving it on a guess. Automate the clear cases (HTTP 429, missing binary, evaluator crash) and review the rest.

## Procedure

1. Define the cause categories and the evidence each needs, for example HTTP status and provider request ID for provider, a reproduction on a clean environment for model output.
2. Define and version the eligible population for each component score, the rule for attempts with several causes, and the confidence threshold for scoring.
3. On every failed attempt, write the symptom, the run ID, the component versions and a redacted evidence reference.
4. Attribute the cause automatically where a rule is certain; queue the rest for review as `unknown` until decided. Record the confidence.
5. Compute end-to-end cost and reliability over all attempts, each counted once.
6. Compute each component's quality as successes over successes plus attributed failures at or above the threshold, within its population version. Publish the excluded and `unknown` counts beside it.
7. When a diagnosis changes, append the new attribution with its evidence, recalculate the affected scores, log the adjustment, and flag routing decisions that used the old score.
8. Dispatch recovery by cause, and keep tests for the mapping so a change to it is caught.

## Examples

Why a failure count alone is not a score: two models with the same model-attributed failures.

| Metric | Model A | Model B |
| --- | --- | --- |
| Successful attempts | 990 | 90 |
| Model-attributed failures | 10 | 10 |
| Quality success rate | 99% | 90% |

An attempt record whose diagnosis changed:

```json
{
  "run_id": "run_41b9…",
  "attempt": 2,
  "symptom": { "check": "ci/build", "exit_code": 127, "message": "cc: command not found" },
  "versions": { "model": "model-a@2026-11", "harness": "agent-runner 3.4.1", "image": "build-env:2026.12.1" },
  "attributions": [
    { "cause": "model_output", "confidence": "low", "evidence": "trace://run_41b9/attempt/2", "by": "auto", "at": "2026-12-20T09:12Z" },
    { "cause": "execution_environment", "confidence": "high", "evidence": "ticket://ENV-218", "by": "reviewer", "at": "2026-12-20T11:40Z",
      "note": "build-env:2026.12.1 shipped without the compiler" }
  ],
  "score_adjustments": [
    { "score": "model-a/quality", "population": "pop-v3", "before": 0.9369, "after": 0.9378, "reason": "re-attributed to execution_environment" }
  ]
}
```

The first attribution was low confidence, below the scoring threshold, so it never reached the routing score; the adjustment shown is for the weekly scorecard, which had counted it.

The weekly report keeps totals and scores apart:

```text
workflow totals (each attempt once)   attempts 1,240  verified 1,031  cost $412.60
failures by cause                     model 61  provider 74  environment 48  spec 12  evaluator 3  unknown 11
model-a quality (population pop-v3)   successes 920 / (920 + 61 model failures) = 93.8%
  excluded from population            other-cause failures 137, unknown or below threshold 11
recovery                              environment -> rebuild image; provider -> back-off and failover
```

## Anti-patterns

- Scoring a model down for a week of provider 429s or a broken build image.
- Removing "infrastructure" failures from the cost and reliability totals so the workflow looks cheaper and more reliable than it is.
- Comparing models by attributed failure counts without the population they came from.
- Counting an attempt with two causes twice in the totals.
- Letting a low-confidence automatic attribution move production routing before anyone checks it.
- Overwriting the first attribution when the diagnosis changes, or correcting it without recalculating the score it fed, so a model stays penalised for an infrastructure fault.
- Folding `unknown` into the model's failures, or into nobody's, without reporting the count.
- Retrying a missing compiler as if another model turn could fix it.

## Checklist

- [ ] Each failed attempt records symptom and attributed cause separately, with multiple causes and `unknown` allowed
- [ ] Each attribution has redacted evidence, component versions and a confidence level
- [ ] Changed diagnoses are appended, not overwritten
- [ ] Every attempt counts once in end-to-end cost and reliability; the rule for multiple causes is documented
- [ ] Each component score has a defined, versioned population of successes and attributed failures; excluded and `unknown` counts are reported beside it
- [ ] Only attributions at or above the documented confidence threshold reach scores that drive routing or spend
- [ ] A revised attribution recalculates the affected scores, logs the adjustment and flags dependent routing decisions
- [ ] Recovery is dispatched by cause, and the mapping is tested
