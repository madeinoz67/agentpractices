---
title: Make every pipeline safe to rerun
description: Give each output one builder, scope schedules to their owner, prefer connecting builds, and make reruns idempotent with bounded retries.
id: BP-0131
domain: D.SWE.REL
type: guideline
roles: [implementer, orchestrator]
stage: [build, operate]
status: draft
version: 1.0.1
rule_ids: [R1, R2, R3, R4, R5, R6, R7]
updated: 2026-11-30
reviewed: 2026-11-30
review_by: 2027-11-30
related: [BP-0072, BP-0051, BP-0103, BP-0041]
superseded_by: null
sources:
  - title: "Palantir Foundry — Building pipelines: scheduling best practices"
    url: https://www.palantir.com/docs/foundry/building-pipelines/scheduling-best-practices/
    note: "One builder per dataset, owner-scoped schedules, connecting over full builds, and bounded retries: rules 1-3, 5 and 6"
  - title: "Palantir Foundry — Data integration: builds"
    url: https://www.palantir.com/docs/foundry/data-integration/builds/
    note: A job computes one or more outputs that update together, so a rerun must be defined as a whole job (rule 4)
  - title: "Palantir Foundry — Data integration: schedules"
    url: https://www.palantir.com/docs/foundry/data-integration/schedules/
    note: What a run means, including a run that is ignored because the output is already current (rule 4)
---

A pipeline that cannot be rerun safely turns a transient failure into a data incident. Two schedules write the same dataset. A schedule builds datasets it does not own. A full build runs where a connecting build would do. Retries are unbounded or absent. The result is duplicated output, partial state and no authoritative version.

Make ownership explicit, make a rerun mean the same thing as the first run, and bound the retries so a failure surfaces instead of hiding.

## Rules

1. **MUST** scope each output dataset to exactly one builder, so two schedules never write the same output.
2. **MUST** give a schedule an owner and restrict it to datasets that owner owns.
3. **MUST** prefer incremental or connecting builds, and make a full build a deliberate, recorded choice.
4. **MUST** make each job idempotent: a rerun produces the same output, not duplicates or partial state.
5. **MUST** add bounded retries with an interval, and alert when the retries are exhausted.
6. **MUST NOT** build trashed, unowned or orphaned datasets.
7. **SHOULD** combine datasets into logical schedules instead of one schedule per pipeline step.

## When to apply

- Any scheduled or triggered pipeline
- More than one schedule can reach the same output
- A pipeline is repaired after a failure
- Incremental or streaming builds are introduced

## Procedure

1. Assign each output dataset exactly one builder.
2. Give each schedule an owner and restrict it to that owner's datasets.
3. Prefer incremental or connecting builds; record any full build as a deliberate choice.
4. Make the job idempotent: a rerun produces the same output, not duplicates or partial state.
5. Add bounded retries with an interval, and alert when they are exhausted.
6. Remove trashed, unowned and orphaned datasets from schedules.
7. Group datasets into logical schedules instead of one schedule per step.

## Examples

A dataset is built by a nightly schedule and by a second schedule created during an incident. The two interleave and each overwrites the other's output. Naming one builder removes the race.

A build fails halfway. The retry re-runs the whole job, and because the job is idempotent the half-written output is replaced rather than appended to.

## Anti-patterns

- Two schedules writing one dataset because each owner added their own.
- A schedule that builds other teams' datasets.
- A full build every night because incremental felt risky.
- Retries with no cap, so a permanent failure retries forever.
- A trashed dataset still on a schedule.

## Checklist

- [ ] Each output has exactly one builder
- [ ] Schedules are owner-scoped
- [ ] Connecting or incremental builds are preferred, with full builds recorded
- [ ] Reruns are idempotent
- [ ] Retries are bounded and exhaustion alerts
- [ ] No trashed or unowned datasets remain on a schedule
