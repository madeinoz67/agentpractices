---
title: Derive displayed status from the record
description: Compute every human-facing status field from the structured record of a work item, never maintain it by hand beside the record.
id: BP-0109
domain: D.MAS.HND
type: guideline
roles: [orchestrator]
stage: [operate]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5]
updated: 2026-11-29
reviewed: 2026-11-29
review_by: 2027-11-29
related: [BP-0048, BP-0040, BP-0084, BP-0003]
superseded_by: null
sources:
  - { title: "Kubernetes documentation: Controllers", url: "https://kubernetes.io/docs/concepts/architecture/controller/", note: "The control loop reconciles observed state to desired state from the stored state on every pass, never from a cached copy." }
  - { title: "Martin Fowler: CQRS", url: "https://martinfowler.com/bliki/CQRS.html", note: "Separates the write record from derived read models, the same split this practice requires between the record and every status view." }
---

A status that people read is a view. The record is the sequence of structured messages a pipeline already writes: the assignment, each status report, and each result. When the view is maintained by hand beside that record, the two separate, and the view starts lying in both directions. A queue reads as sixteen decisions waiting on a person when most of them are already accepted or merged. An issue reads as "with architect" after the architect handed it back. A count of work in flight reads as two while one lane holds four.

None of these is fixed by care. They are fixed by making the view a computation: read the record, decide what the status should be, and compare. That is the same control loop a cluster controller runs, and the same separation CQRS asks for between the write record and its read models. The rules below make the computation explicit, keep the record clean enough to compute from, and stop the pipeline from guessing where the record cannot decide.

## Rules

1. **MUST** keep one structured record per work item, meaning the assignment, status and result blocks in order, and compute every human-facing status field from that record rather than maintaining it by hand.
2. **MUST** compute the status with a predicate wherever the record decides the answer, and report a row with its reason wherever the record does not, never applying a guess.
3. **MUST NOT** write a receipt, an acknowledgement or a no-action message into the record: each changes the derived holder without changing the work, so every later reader derives the wrong answer.
4. **MUST** record the assignment itself in the record at the moment of dispatch; a dispatch written as prose, or one that asks the assignee to post a block when it finishes, records nothing and leaves the holder unjustified.
5. **SHOULD** detect "assigned but not started" from observable runtime state such as the worker's idle time, not from an acknowledgement from the agent, because an acknowledgement confirms delivery and says nothing about progress.

## When to apply

- A pipeline of two or more agents where a person or a dashboard reads a status: an issue label, a column, a count, a "waiting on you" list.
- Any status that a bot or a person sets by hand while the underlying work is recorded somewhere else.
- When a status report and the tracker disagree, or when a reader asks why an item is in a given state and no record supports it.

## Procedure

1. **Name the record.** The structured blocks on the work item, oldest to newest, plus the artefacts they reference (pull requests, merged commits, accepted decision records). Anything not in that set is commentary.
2. **Name each view.** Every status a person reads, and the field it comes from.
3. **Write the predicate.** For each view, the rule that derives it from the record, expressed so a script can run it: a parked item has no holder; a merged change closes the item; the newest assignment names the holder; a report from the holder keeps the holder.
4. **Split the outcomes.** `certain`, where the record decides, and `ambiguous`, where a person or the coordinator must read it. Apply `certain` fixes automatically; report `ambiguous` rows with the reason that made them ambiguous.
5. **Run it on a schedule** and keep the count. A rising count of ambiguous rows is a record-quality problem, not a labelling problem.
6. **Fix the record, not the view.** When a row is ambiguous because an assignment was never written, write the assignment. Relabelling to match a guess hides the gap.

## Examples

A reconciler that derives the holder of each open item:

```ts
// certainty: only the record decides these
if (parked(labels))            return { status: "none", certain: true };
if (mergedClosingPull(issue))  return { status: "none", certain: true };
if (dispatchIsNewest(issue))   return { status: `bot:${dispatch.to}`, certain: true };

// everything else is reported with its reason, never applied
if (newestBlock.to === "coordinator")
  return { status: null, certain: false,
           reason: "a later handoff goes to the coordinator and no dispatch is recorded after it" };
```

An assignment that the record can use, written by the dispatcher:

```yaml
handoff:
  schema_version: 1
  kind: handoff
  from: orchestrator
  to: coder
  issue: 42
  pr: null
  status: done
  summary: "Build the retry-stable fixture set; ADR 0001 is the design of record."
  decisions: ["assigned to coder under one-worker-per-instance"]
  artefacts: ["docs/adr/0001-retry-stable-fixtures.md"]
  open_questions: []
  risk: med
  confidence: high
```

What must not enter the record, and why:

| Message | Effect on the view |
| --- | --- |
| "I have nothing to do on this issue" block | Becomes the newest entry, so the holder derives as unknown |
| "Received, starting now" acknowledgement | Changes the holder's apparent state without the work changing |
| Prose dispatch asking the assignee to post a block later | No assignment exists until the assignee finishes |

## Anti-patterns

- **Hand-maintained labels.** Cheap to write, untestable, and wrong within a day of any parallel work.
- **A judge standing in for a predicate.** Asking a model what a status "should" be produces plausible fixes with no audit trail. Use it only for the residue a predicate genuinely cannot decide, and record its verdict as a report.
- **Acknowledgements as progress.** A receipt proves transport. It does not prove a worker started, and it pollutes the record the view is computed from.
- **Prose dispatches.** An assignment that exists only in a chat message is invisible to every later reader, including the one computing the status.
- **Auto-fixing ambiguous rows.** A guess applied automatically is indistinguishable, later, from a fact.

## Checklist

- [ ] One structured record per work item, and every human-facing status field is computed from it.
- [ ] A predicate exists for each view, and rows it cannot decide are reported with a reason rather than applied.
- [ ] No receipt, acknowledgement or no-action message is written into the record.
- [ ] Each assignment is recorded by the dispatcher at the moment of dispatch.

## References

- [BP-0048: Orchestrate agent workflows as gated phases with a durable ledger](/multi-agent-systems/coordination-handoff/orchestrate-agent-workflows/)
- [BP-0003: Use explicit handoff contracts between agents](/multi-agent-systems/coordination-handoff/handoff-contracts/)
- [BP-0040: Keep an audit trail of agent actions](/operations/observability/keep-an-audit-trail/)
- [BP-0084: Detect agents drifting from the practices they follow](/operations/evaluation/detect-agents-drifting-from-practice/)
- [Kubernetes documentation: Controllers](https://kubernetes.io/docs/concepts/architecture/controller/)
- [Martin Fowler: CQRS](https://martinfowler.com/bliki/CQRS.html)
