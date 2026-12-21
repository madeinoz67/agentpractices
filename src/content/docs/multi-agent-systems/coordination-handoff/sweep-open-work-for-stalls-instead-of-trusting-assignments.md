---
title: Sweep open work for stalls instead of trusting assignments
description: Re-derive each open item's next action from the durable record on a schedule, and alert the recorded owner when work is ready to advance but no stage action has happened.
id: BP-0110
domain: D.MAS.HND
type: guideline
roles: [orchestrator, planner]
stage: [build, operate]
status: draft
version: 1.1.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8]
updated: 2026-12-08
reviewed: 2026-12-08
review_by: 2027-11-30
related: [BP-0048, BP-0051, BP-0101, BP-0097, BP-0003]
superseded_by: null
sources:
  - title: "Kubernetes documentation: Controllers"
    url: "https://kubernetes.io/docs/concepts/architecture/controller/"
    note: "A controller recomputes the gap between desired and observed state from the stored state on every pass, which is the scheduled re-derivation rule 3 requires."
  - title: "Google SRE Book: Monitoring Distributed Systems"
    url: "https://sre.google/sre-book/monitoring-distributed-systems/"
    note: "Alert on a symptom with a declared threshold and suppress duplicates, the pattern rules 4 and 5 follow for stall alerts."
  - title: "Agent Shapes — From Long-Horizon to Open-Ended (Yacine Mahdid, AI Engineer 2026)"
    url: https://youtu.be/QMtY2ZVLyUY
    note: "Reports agents that stop on long tasks with no defect, and the harness that keeps them moving by exposing a visible next step; behind rule 8."
---

A pipeline looks busy when every item has an owner. It is not busy. An assignee, an owner label or a claim records the last handoff, not present activity, so the pipeline reads as moving while nothing moves. Two stalls follow from treating that record as activity: a dependent item stays blocked after the work it waited on has merged, with every check green and no event telling its owner to continue; and an item keeps its stage owner's label after a partial landing, so the next owner is never told to start the remaining scope. Neither stall is a failure of the work. Both are advancement waiting on a person to notice.

Assignment fields do not prevent this, because they answer "who touched this last" and the question that matters is "what should happen next, and has it happened". The rules below make that second question a scheduled computation over the durable record, compare it with the recorded owner, and raise one alert when the two disagree for longer than a declared threshold.

## Rules

1. **MUST** record the remaining scope on the work item whenever a station completes only part of it: the units done, the units left, and the owner of each remaining unit.
2. **MUST NOT** treat an assignee, owner label or claim as evidence that work is in progress. Such a field records the last handoff, and it holds only while something recomputes it.
3. **MUST** re-derive each open item's next action on a declared schedule from the durable record (the ledger, commits and pull requests) and compare that derived action with the recorded owner.
4. **MUST** raise one alert to the recorded owner when a next action is ready and no stage action has happened within a declared threshold, then escalate once, and then to a person.
5. **MUST** declare every advancement trigger in one place: the event, the schedule and the threshold, each with a dedupe window, so no one creates a per-item reminder by hand.
6. **SHOULD** keep the sweep read-only. Dispatching work is a separate action with its own approval.
7. **SHOULD** close an item only when its recorded remaining scope is empty, not when the current station's own check passes.
8. **MUST** record the next runnable action on the unit as a command or a tool call, not only the remaining scope, and treat a run that stopped with no defect and no next action as a harness defect to fix, not as a model failure to retry.

## When to apply

- A pipeline of two or more agents or stations where an item advances only when a person notices that it can.
- Any pipeline whose state is carried by labels, assignees, claims or a status board rather than by the artefacts the work produces.
- A handoff where a station can complete only part of an item's scope, leaving the rest for a later owner.
- When an item sits idle although its blocker has merged, or its first step has landed.

## Procedure

1. **Name the durable record.** The ledger entries, commits and pull requests that mark a stage as done. Anything that is not in that set is commentary.
2. **Write the derivation.** For each open item, the rule that computes its next action from the record, expressed so a script can run it: a merged blocker makes the dependent pull request ready; a landed first step leaves the remaining units ready.
3. **Declare the triggers in one table.** The event, the schedule and the threshold for each advancement, each with a dedupe window. This table is the only place a reminder is defined.
4. **Compare.** Run the derivation on the schedule and compare the derived next action with the recorded owner. A ready next action with no stage action inside the threshold is a stall candidate.
5. **Alert once, then escalate.** Alert the recorded owner, wait one more threshold, escalate once, then route to a person.
6. **Record partial landings.** When a station lands only part of the scope, write the remaining units and their owners onto the item in the same step.
7. **Keep the sweep read-only.** Dispatch is a separate action behind its own approval, so a false positive cannot start work.

## Examples

Every advancement trigger in one place, with a threshold and a dedupe window:

```yaml
advancement:
  sweep:
    schedule: "*/10 * * * *"
    record: [ledger, commits, pull_requests]
  triggers:
    - name: dependency_merged
      event: pull_request.merged
      ready_next_action: "mark the draft pull request ready for review"
      threshold: 15m
      dedupe: 6h
    - name: partial_scope_landed
      event: pull_request.merged
      ready_next_action: "start the remaining units"
      threshold: 30m
      dedupe: 12h
  escalate:
    - after: 0m     # first alert, to the recorded owner
    - after: 60m    # one escalation
    - after: 120m   # then to a person
```

A sweep that derives the next action from the record and never from the label:

```ts
// read the record; the label is only a cache of the last handoff
const action = deriveNextAction(item, record); // ledger, commits, pull requests
const owner  = recordedOwner(item);

if (action.ready && !stageActionSince(item, action.since, trigger.threshold)) {
  alert(owner, action, { dedupe: trigger.dedupe });
}
```

The remaining scope, written when a station lands only part of the item:

```yaml
remaining_scope:
  done: ["step 1: schema and migration"]
  left:
    - unit: "step 2: backfill"
      owner: coder
    - unit: "step 3: docs"
      owner: planner
```

## Anti-patterns

- **Trusting the label.** "With coder" is a cache of the last handoff. It is stale the moment the coder's step merges, and nothing tells the next owner.
- **Reminders by hand.** A per-item reminder is invisible to the next person and dies with the tab. Declare the trigger once instead.
- **Sweeping only on demand.** A sweep that runs when someone remembers has the same failure it exists to catch.
- **Auto-dispatching from the sweep.** A read-only sweep that starts work turns one false positive into motion. Keep dispatch behind its own approval.
- **Unaimed alerts.** An alert with no dedupe window or threshold floods the owner, and the real stall is lost in it.
- **Closing on the station's check.** A station that passes its own check has not finished the item. Close on an empty remaining scope.
- **A run that stops with no next step.** An agent that gives up with no defect is a harness defect: the unit never exposed a runnable next action.

## Checklist

- [ ] The remaining scope is written onto the item whenever a station lands only part of it, with the owner of each remaining unit.
- [ ] No assignee, label or claim is treated as evidence of progress.
- [ ] Each open item's next action is re-derived from the record on a declared schedule and compared with the recorded owner.
- [ ] One alert goes to the owner, then one escalation, then a person.
- [ ] Every trigger is declared in one table with its event, schedule, threshold and dedupe window.
- [ ] The sweep is read-only, and dispatch stays a separate approved action.
- [ ] An item closes only when its remaining scope is empty.
- [ ] The runnable next action is recorded on each open unit, and a run that stops without one is treated as a harness defect.
