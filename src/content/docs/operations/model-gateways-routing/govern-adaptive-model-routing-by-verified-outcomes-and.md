---
title: Govern adaptive model routing by verified outcomes and total completion cost
description: "Let a router learn only among qualified, permitted routes; score each policy by total cost per verified acceptance, charging retries, escalation and rework to the attempt that started them; log every routing decision; cap exploration; and promote a challenger only when it beats a retained baseline on held-out tasks."
id: BP-0180
domain: D.OPS.GW
type: guideline
roles: [orchestrator, reviewer]
stage: [verify, operate]
status: draft
version: 1.0.1
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8]
updated: 2026-12-21
reviewed: 2026-12-21
review_by: 2027-06-21
related: [BP-0046, BP-0065, BP-0157, BP-0083, BP-0049, BP-0047]
superseded_by: null
sources:
  - title: "agentpractices.dev — BP-0065 Benchmark models on your own tasks"
    url: https://agentpractices.dev/operations/evaluation/benchmark-models-on-your-own-tasks/
    note: "Qualification gates and cost per successful task; the eligibility boundary of rule 1 and the cost measure that rule 2 extends across attempts."
  - title: "agentpractices.dev — BP-0157 Bind every production trace to its observed outcome"
    url: https://agentpractices.dev/operations/observability/bind-every-production-trace-to-its-observed-outcome/
    note: "Run-ID-keyed outcome labels, the delay window and pending runs; the join and the missing/pending split of rule 4."
  - title: "agentpractices.dev — BP-0083 Build self-improving agents that cannot grade their own homework"
    url: https://agentpractices.dev/agent-engineering/workflow/build-self-improving-agents-safely/
    note: "Held-out evaluation, an evaluator out of the learner's reach, and rollback on regression; behind rules 7 and 8."
  - title: "Li, Chu, Langford, Wang — Unbiased Offline Evaluation of Contextual-bandit-based News Article Recommendation Algorithms (WSDM 2011)"
    url: https://arxiv.org/abs/1003.5956
    note: "Shows that a policy learned from live choices can only be evaluated offline without bias when the logging policy's choices and their probabilities are known; behind rules 5 and 6."
  - title: "Chen, Zaharia, Zou — FrugalGPT: How to Use Large Language Models While Reducing Cost and Improving Performance"
    url: https://arxiv.org/abs/2305.05176
    note: "LLM cascades that escalate from cheap to expensive models; the cost of a task is the sum over every model queried, which is why rule 2 charges escalation to the policy that started it."
---

## Rules

### Boundaries

1. **MUST** limit the learner to routes qualified under [BP-0065](/operations/evaluation/benchmark-models-on-your-own-tasks/) and permitted under [BP-0046](/operations/model-gateways-routing/route-model-traffic-through-a-gateway/). Learning does not add a route, change eligibility or change the acceptance criteria a task is judged by.

### Score whole tasks

2. **MUST** score a policy by total completion cost per verified acceptance:
   - compare like tasks only (same task class and risk class), and report first attempts and recovery attempts separately;
   - charge every retry, escalation and attributable rework to the policy that made the initiating choice;
   - include the spend on tasks that never succeeded in the numerator, and count only verified acceptances in the denominator.
3. **MUST NOT** score a route by per-attempt price or by its pass rate on the tasks it happened to receive.

### Outcomes

4. **MUST** join outcomes to routing decisions by run ID under [BP-0157](/operations/observability/bind-every-production-trace-to-its-observed-outcome/), and report missing and pending outcomes as separate counts, never as failures or successes. **MUST** defer promotion when the missing and pending outcomes, resolved either way, could reverse the decision.

### Decision log

5. **MUST** log for every routing decision: the policy version, the eligible candidates, the route chosen, the reason, and the run ID.
6. **SHOULD** record the selection probability of every candidate when routing is randomised, so a different policy can be evaluated offline on the logged traffic. Without known probabilities, offline estimates on the router's own traffic are biased.

### Change control

7. **MUST** cap experimental traffic and spend per risk class, and use offline replay instead of live exploration where live exploration is prohibited.
8. **MUST** compare a challenger policy with a retained baseline on held-out tasks under [BP-0083](/agent-engineering/workflow/build-self-improving-agents-safely/), and define rollback triggers before deployment. A cheaper policy that misses a required quality threshold fails evaluation, whatever it saves.

## When to apply

An adaptive router shifts traffic between models based on what it observes. Scored per attempt, it learns the wrong thing: a cheap model looks efficient because it passes the easy tickets, while the model that rescues its hardest failures looks expensive. A $0.02 attempt with a 40% chance of a $0.25 recovery costs $0.12 per task in expectation; an $0.08 attempt with an 8% recovery rate costs $0.10. The cheaper attempt is the more expensive policy. And because the router itself decides which model sees which task, its own traffic is a biased sample: a naive comparison of the models it chose rewards whichever one it already favoured.

These rules make the comparison fair before traffic moves. The router learns only inside the set that qualification and access policy already allow, scores whole tasks from first attempt to verified acceptance, records enough about each decision to re-evaluate it later, and changes the live policy only through the same held-out, baseline-guarded gate as any other self-improvement.

Apply it to any router whose choices change from observed results: a bandit or learned router in the gateway, a cost-aware cascade that tunes its own thresholds, or a person adjusting the routing table from a spend dashboard. A static routing table set once from a benchmark is covered by [BP-0065](/operations/evaluation/benchmark-models-on-your-own-tasks/) and [BP-0049](/agent-engineering/workflow/match-model-and-effort-to-the-role/); this practice starts when the table changes itself, or is changed from production data. Time-of-day price routing ([BP-0047](/operations/model-gateways-routing/route-by-time-of-day-pricing/)) changes price, not quality, and needs these rules only if the router also learns which model to use.

The trade-off is delay: verified outcomes arrive late, and deferring promotion on pending outcomes slows savings. A wrong promotion costs more in rework than the delay does.

## Procedure

1. Take the eligible route set from the qualification record and the gateway allow-list. Make it read-only to the learner.
2. Define task classes and risk classes, and the verified acceptance for each (the BP-0157 outcome).
3. Give every task a run ID at the first attempt, and carry it through retries, escalations and rework, so their spend attributes back to the initiating choice.
4. Log each routing decision with the policy version, candidates, choice, reason, run ID and, if randomised, the selection probabilities.
5. Compute, per policy, task class and risk class: total spend (all attempts, including failed tasks) divided by verified acceptances, with first-attempt and recovery figures separately, and missing and pending counts beside them. Never decide on cost pooled across risk classes: different traffic mixes can reverse the pooled ranking even when one policy is cheaper in every risk class.
6. Run challengers offline on logged traffic first, then live within the exploration cap for the risk class; where the risk class prohibits live exploration, stay offline and dispatch no experimental route during evaluation.
7. Compare challenger with the retained baseline on held-out tasks; check every quality gate, then cost. Defer if unresolved outcomes could flip the result.
8. Promote with rollback triggers set. Keep the baseline running on a small share of live traffic so the comparison stays live, only where the risk class permits live experimentation; where it does not, keep the retained baseline for offline comparison on logged traffic and dispatch no experimental route during evaluation or after promotion.

## Examples

Total completion cost, from the issue that proposed this practice:

| Policy | First attempt | Recovery rate | Recovery cost | Expected cost per task |
| --- | --- | --- | --- | --- |
| Cheap first | $0.02 | 40% | $0.25 | $0.02 + 0.40 × $0.25 = **$0.12** |
| Stronger first | $0.08 | 8% | $0.25 | $0.08 + 0.08 × $0.25 = **$0.10** |

Divide by the verified acceptance rate to get cost per verified acceptance; a policy whose tasks fail outright after recovery gets more expensive again.

A decision log record:

```json
{
  "run_id": "run_7c1e…",
  "policy_version": "router-2026.12.3",
  "task_class": "ticket-triage",
  "risk_class": "low",
  "attempt": "first",
  "eligible": ["model-a", "model-b", "model-c"],
  "chosen": "model-a",
  "reason": "explore",
  "selection_probabilities": { "model-a": 0.1, "model-b": 0.8, "model-c": 0.1 }
}
```

The promotion report, one row per policy, task class and risk class (one slice shown):

```text
policy         task-class      risk  accepted  failed  pending  missing  spend   cost/accept  first/recovery
baseline v3    ticket-triage   low        412      18       22        4  $46.10  $0.112       $33.0 / $13.1
challenger v4  ticket-triage   low        405      21       31        9  $41.80  $0.103       $16.4 / $25.4
threshold: verified acceptance rate >= 90%
decision: defer — challenger is cheaper, but if its 40 unresolved outcomes fail,
          its acceptance rate falls from 95.1% to 86.9%, below the threshold
```

The reversed traffic mix, from the problem report that produced this fix (#341): the baseline is charged $1 on low-risk tasks and $10 on high-risk tasks and takes 10 low-risk and 90 high-risk; the challenger is charged $2 and $11 and takes the reverse. All 100 tasks under each policy are accepted, so each figure below is both the spend per task and the cost per verified acceptance.

| Comparison | Baseline | Challenger | Winner |
| --- | --- | --- | --- |
| Low risk | $1.00 | $2.00 | baseline |
| High risk | $10.00 | $11.00 | baseline |
| Pooled | $9.10 | $2.90 | challenger |

The challenger wins pooled and loses in both classes. Promotion is decided per task class and risk class, so pooled cost never carries the decision.

## Anti-patterns

- Ranking models by price per call or by pass rate on the traffic the router sent them.
- Booking the escalation's cost to the strong model that rescued the task, so the cheap model that failed it looks efficient.
- Dropping failed or abandoned tasks from spend because they have no acceptance.
- Counting pending outcomes as passes because most runs eventually pass.
- Letting the learner add a newly released model to its own candidate list.
- Exploring on high-risk traffic because the cap was set once for all traffic.
- Promoting a challenger on pooled cost when the per-class comparison favours the baseline.
- Promoting on a cost win without checking the quality threshold, or without a rollback trigger.

## Checklist

- [ ] The learner chooses only among qualified, permitted routes and cannot change eligibility or acceptance criteria
- [ ] Cost is per verified acceptance, compared within one task class and risk class and never pooled across risk classes, with first and recovery attempts separate and failed-task spend included
- [ ] Retries, escalation and rework are charged to the initiating policy
- [ ] Outcomes join by run ID; missing and pending are reported separately; promotion waits when they could reverse it
- [ ] Every decision logs policy version, candidates, choice, reason and run ID
- [ ] Experimental traffic and spend are capped per risk class, with offline replay where live exploration is prohibited, and no experimental route in such a class during evaluation or after promotion
- [ ] A challenger beats a retained baseline on held-out tasks, passes every quality threshold, and ships with rollback triggers
