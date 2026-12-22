---
title: "Make the work backlog observable: count it, age it, alarm on it"
description: Define queue states in one place, count only actionable items as ready, expose the oldest-item age and time since the last advancement with threshold alarms, require a blocker reason and owner, and deduplicate backlog alarms.
id: BP-0188
domain: D.OPS.OBS
type: guideline
roles: [orchestrator, planner, implementer]
stage: [plan, operate]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8]
updated: 2026-12-22
reviewed: 2026-12-22
review_by: 2027-06-22
related: [BP-0110, BP-0051, BP-0109, BP-0048, BP-0040, BP-0168, BP-0098]
superseded_by: null
sources:
  - title: "Google SRE Book — Monitoring Distributed Systems"
    url: https://sre.google/sre-book/monitoring-distributed-systems/
    note: the four golden signals and the rule to alert on symptoms the reader can act on; applied here to queue age, state counts and saturation (work in progress)
  - title: "Google SRE Book — Handling Overload"
    url: https://sre.google/sre-book/handling-overload/
    note: queue length and per-request deadline as the measures of overload; supports exposing oldest-item age and work in progress rather than total depth alone
  - title: "Google SRE Book — Postmortem Culture: Learning from Failure"
    url: https://sre.google/sre-book/postmortem-culture/
    note: action items with owners and tracked follow-up; supports requiring a reason and an owner on every blocked item and deduplicating alerts so the signal stays readable
---

## Rules

### Define states from the record

1. **MUST** define every queue state — ready, in progress, blocked, waiting on a human — in one place and compute the count of each state from the work record on demand, never from an owner or status label an agent last wrote ([BP-0110](/multi-agent-systems/coordination-handoff/sweep-open-work-for-stalls-instead-of-trusting-assignments/) rule 2).
2. **MUST** count only actionable items as ready: exclude epics, decision records and items whose next action is a person's reply, so the queue count separates work agents can start from work waiting on people.

### Measure age, blockers and progress

3. **MUST** expose the age of the oldest open item in each state and the time since the last recorded advancement — for each open item and for the queue — not only the queue depth, and alarm when any of them exceeds a declared threshold.
4. **MUST** require every blocked or waiting-on-human item to carry a blocker reason and an owner, and flag any item in such a state without a reason as a queue defect.

### Alarm once per condition

5. **MUST** deduplicate backlog alarms: one open alert per condition with a cap on occurrences, counted one per evaluation tick rather than per writer, and enforced atomically on a stable condition key — a unique constraint, an upsert or one serialised writer — so concurrent checks cannot open two; further occurrences update that alert, and one escalation goes to a named person; **MUST NOT** raise a new ticket on every check.

### Report the queue and cap work in progress

6. **SHOULD** publish a regular queue digest — depth by state, oldest ages, items opened and closed, top blockers — on the surface its readers already use ([BP-0051](/operations/observability/observe-agent-workflows/) rule 5), with the items waiting on a person shown beside the counts.
7. **SHOULD** set a work-in-progress cap for the in-progress state and alarm when it is exceeded or when a ready item sits unclaimed past its threshold.

### Make silent stops visible

8. **MUST** show a run or item that stopped with neither a recorded defect nor a recorded next action as a harness defect in the queue metrics, so a silent stop is visible without opening every item ([BP-0110](/multi-agent-systems/coordination-handoff/sweep-open-work-for-stalls-instead-of-trusting-assignments/) rule 8).

## When to apply

An agent work backlog usually shows one number — how many items are open — and that number
hides every failure that matters. In one factory build, a watchdog counted 10 epics and a
decision record as ready, so the waiting-on-human branch of its state machine could never
fire and it kept spawning sessions that found no work. A run stalled for five days with zero
checkpoints while the queue looked busy. One stuck state raised about 170 duplicate ALERT
issues because the alarm created a new ticket on every tick. None of these was visible from
the queue count. The queue has to report what is ready to act on, how old the oldest item in
each state is, what is blocked and why, and whether anyone has acted recently.

Apply these rules to any queue of work records that agents and people share: an issue
tracker, an orchestrator ledger, a task board. They do not restate the practices that own
the neighbouring lanes. [BP-0110](/multi-agent-systems/coordination-handoff/sweep-open-work-for-stalls-instead-of-trusting-assignments/)
owns the sweep that re-derives each item's next action and raises the alert;
[BP-0109](/multi-agent-systems/coordination-handoff/derive-displayed-status-from-the-record/)
owns deriving displayed status from the record;
[BP-0098](/operations/observability/measure-agent-line-flow-not-just-individual-runs/) owns
line flow metrics and work-in-progress caps;
[BP-0051](/operations/observability/observe-agent-workflows/) owns workflow telemetry;
[BP-0048](/multi-agent-systems/coordination-handoff/orchestrate-agent-workflows/) owns the
durable ledger; [BP-0040](/operations/observability/keep-an-audit-trail/) owns the audit
trail; [BP-0168](/agent-engineering/context-memory/write-a-turn-handoff-note-at-every-turn-boundary/)
owns the recorded next step.

## Procedure

1. Write the state definitions once, beside the code that computes them: ready, in progress,
   blocked and waiting on a human, each as a predicate over the work record's own fields — a
   lease's expiry and renewal, execution activity, blocker, next action, timestamps — not a
   free-text label an agent wrote and not a claim or assignee alone
   ([BP-0110](/multi-agent-systems/coordination-handoff/sweep-open-work-for-stalls-instead-of-trusting-assignments/)
   rule 2). In progress means a live, unexpired lease or observed execution activity, never
   a bare claim. Keep an `unmatched` bucket for an open item that matches no predicate, so it
   is reported rather than guessed ([BP-0109](/multi-agent-systems/coordination-handoff/derive-displayed-status-from-the-record/)
   rule 2).
2. Evaluate the predicates over every open item each time the metrics or the digest is
   produced. Do not read a cached count an agent wrote (R1).
3. Count only actionable items as ready: an item is ready when an agent can start it now.
   Exclude epics, decision records and items whose next action is a person's reply, and show
   those in their own bucket (R2).
4. Compute per state the item count and the id and age of the oldest open item. For every
   open item compute the time since its own last recorded advancement, and across the queue
   the time since any item last advanced. Advancement is a recorded change to an item — a
   state change, a handoff, a linked commit or a new next action — not an acknowledgement or
   a receipt comment ([BP-0109](/multi-agent-systems/coordination-handoff/derive-displayed-status-from-the-record/)
   rule 3). Declare the thresholds in the same place as the state definitions — for example
   oldest ready item 24 hours, oldest blocked item 48 hours, oldest waiting-on-human item
   7 days, an item without advancement for 48 hours, no queue advancement for 24 hours — and
   alarm on any state or item breach; the queue-wide clock alone lets one active item hide
   another that has stalled (R3).
5. Check every blocked and waiting-on-human item for a blocker reason and an owner. An item
   in either state without a reason or an owner is a queue defect: count it and name the
   item in the digest (R4).
6. Give each alarm condition a stable key — the condition and the state or item it applies
   to. Record an occurrence with an atomic upsert on that key: a unique constraint on the
   open alert's key, an upsert, or one serialised writer, so two concurrent watchers cannot
   both open an alert. An occurrence is one evaluation tick in which the condition holds;
   two watchers that evaluate the same tick write the same key and tick, so the occurrence
   count and the escalation time do not depend on how many watchers run. The first
   occurrence opens the alert; later ticks update it with the new age, count and occurrence
   number. When the occurrence count reaches the declared cap, escalate once to the named
   person who owns the queue (R5).
7. Set the work-in-progress cap for the in-progress state and the threshold for a ready item
   left unclaimed, and raise keyed alarms when either is exceeded (R7).
8. Publish the digest on the surface the readers already use — the tracker, the dashboard or
   the channel — with depth by state, oldest ages, the longest time since a recorded
   advancement for an item and for the queue, items opened and closed since the last digest,
   top blockers, the waiting-on-human items beside the counts, and any harness defect: an
   item or run whose last run stopped with no recorded defect and no recorded next action
   (R6, R8).

## Examples

The state definitions, each a predicate over the work record:

| State | Predicate over the work record | Counts as ready? |
| --- | --- | --- |
| ready | actionable item, unclaimed, a next action is recorded, no open blocker | yes |
| in progress | an active worker is executing it: a live lease that has not expired, or observable execution activity such as a running worker or a recent run record | no |
| blocked | an open blocker that is not a person's reply | no |
| waiting on a human | the next action is a person's reply or approval | no |
| unmatched | open item that matches no predicate above | no — reported as a queue defect |

Epics and decision records are never counted as ready, whatever their status. A claim,
assignee or owner label is not evidence of work in progress
([BP-0110](/multi-agent-systems/coordination-handoff/sweep-open-work-for-stalls-instead-of-trusting-assignments/)
rule 2): only a live lease or observed execution activity counts.

A queue digest for one tick, with three thresholds crossed:

```text
Queue digest — 2026-12-22T06:00Z
depth: ready 4 | in progress 2 (cap 3) | blocked 3 | waiting on a human 3 | unmatched 0
oldest open: ready #1187 1d 4h (threshold 24h) | in progress #1170 5h | blocked #1150 1d 12h (threshold 48h) | waiting on a human #1102 9d (threshold 7d)
no recorded advancement: #1102 9d (threshold 48h) | queue last advanced 6h ago (threshold 24h) — ok
opened 5, closed 3 since the last digest
top blockers: #1150 contract unconfirmed (owner @plugin-owner) | #1131 review key pending (owner @on-call)
queue defects: #1140 blocked with no reason or owner
waiting on a human:
  #1102 decide the storage backend — owner @principal — 9d
  #1161 approve the new capability — owner @reviewer — 2d
  #1174 confirm the wire format — owner @consumer-team — 4d
harness defects: #1179 last run stopped with no defect and no next action recorded
alerts open:
  oldest-ready (#1187, 1d 4h, occurrences 6 of cap 6, escalated to @queue-owner)
  oldest-waiting-on-human (#1102, 9d, occurrences 2 of cap 6)
  item-stalled:#1102 (9d without recorded advancement, occurrences 4 of cap 6)
```

The alert lifecycle for the `oldest-ready` condition:

```text
tick 05:35Z: two watchdogs evaluate the same tick; both upsert key oldest-ready with tick 05:35Z -> one alert, one occurrence (occurrences = 1)
tick 05:40Z: #1187 is still the oldest ready item -> update the same alert (occurrences = 2)
tick 06:00Z: occurrences reaches the cap of 6 (one per tick) -> escalate once to @queue-owner; the alert stays open (the state shown in the digest above)
tick 06:15Z: #1187 closes and no ready item is past the threshold -> close the alert; do not open a new one for this condition
```

## Anti-patterns

- **One open-item count as the queue's health.** Ten "ready" items that are epics and a
  decision record keep the queue looking busy while the state machine spawns sessions that
  find no work (R2).
- **Trusting an owner or status label.** An assignee or a "ready" label records the last
  handoff; nothing recomputes it ([BP-0110](/multi-agent-systems/coordination-handoff/sweep-open-work-for-stalls-instead-of-trusting-assignments/)
  rule 2), so the count drifts from the record (R1).
- **A claim counted as work in progress.** A stale claim or assignee hides a stalled item;
  in progress needs a live lease or observed execution activity (R1).
- **Depth without age.** A queue of five items can hold one item that has sat blocked for a
  week; only the oldest age and the time since last advancement show it (R3).
- **One queue-wide advancement clock.** One active item resets the queue clock while another
  item sits stalled; the per-item time since advancement exposes it (R3).
- **A blocked item with no reason.** "Blocked" without a reason and an owner cannot be
  routed to anyone or resolved (R4).
- **A new alert ticket per tick.** One stuck state raised about 170 duplicate ALERT issues
  because each check opened a new ticket; the alert stopped being a signal (R5).
- **A check-then-create alert lookup.** Two concurrent watchers that both find no open alert
  open two alerts; only an atomic write keyed on the condition keeps one (R5).
- **A digest the readers do not see.** A digest in a console the team never opens is not a
  digest; publish it where the queue is read ([BP-0051](/operations/observability/observe-agent-workflows/)
  rule 5; R6).
- **A silent stop counted as progress.** A run that ended with no defect and no next action
  leaves the item looking in progress; it is a harness defect (R8).

## Checklist

- [ ] Every queue state defined in one place and counts computed from the work record on demand, never from an owner or status label an agent last wrote (R1)
- [ ] Ready counts only actionable items; epics, decision records and items waiting on a person's reply excluded (R2)
- [ ] Oldest open age per state and time since the last recorded advancement, per item and queue-wide, exposed with declared thresholds and alarms on any breach (R3)
- [ ] Every blocked or waiting-on-human item carries a blocker reason and an owner; a missing reason or owner is flagged as a queue defect (R4)
- [ ] One open alert per condition with a cap, counted once per evaluation tick and enforced atomically on a stable key; later occurrences update it; one escalation goes to a named person; no new ticket per check (R5)
- [ ] Regular digest published on the readers' own surface: depth by state, oldest ages, opened and closed, top blockers, waiting-on-human items beside the counts (R6)
- [ ] Work-in-progress cap for in-progress and threshold for an unclaimed ready item set, with alarms on both (R7)
- [ ] A run or item that stopped with no recorded defect and no recorded next action shown as a harness defect in the queue metrics (R8)
