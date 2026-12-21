---
title: Make agent runs durable and bound every wait
description: Persist run state so a crash resumes, bound every wait with a deadline, and own retries with backoff because the API will not retry for you.
id: BP-0140
domain: D.AGT.WF
type: guideline
roles: [implementer, orchestrator]
stage: [build, operate]
status: draft
version: 1.1.0
rule_ids: [R1, R2, R3, R4, R5]
updated: 2026-12-01
reviewed: 2026-12-01
review_by: 2027-12-01
related: [BP-0123, BP-0048, BP-0102]
superseded_by: null
sources:
  - title: Databricks — Agent concepts
    url: https://docs.databricks.com/aws/en/agents/concepts
    note: Durable execution so that runs survive restarts and crashes (rule 1)
  - title: Databricks — Conversation API
    url: https://docs.databricks.com/aws/en/genie-agents/conversation-api
    note: The API does not retry failed requests, so the caller owns backoff, and polling is bounded by a wall-clock deadline that returns a timeout (rules 2 and 3)
---

An agent run lives in a process. A crash loses it, a restart begins again, and a long wait turns into a poll loop with no end. Retries are assumed to come from the platform, so a transient failure ends the run and a permanent one repeats forever.

Durability is the precondition for every retry and idempotency rule: a run that cannot resume cannot be retried safely.

## Rules

1. **MUST** persist run state so a crashed or restarted run resumes rather than restarts.
2. **MUST** bound every wait with a deadline that ends in a timeout, not in a loop.
3. **MUST** own retries with backoff, because the model or tool API does not retry for you.
4. **SHOULD** record the resume point, so a retried run does not repeat a side effect it already performed.
5. **SHOULD** alert when a run exhausts its deadline or retry cap, so a stalled run surfaces before a person notices by its absence.

## When to apply

- A run can outlive its process: long tasks, tool calls, human waits
- A crash or restart loses work
- A flow polls an API for a result
- Retries are part of the design

## Procedure

1. Persist the run's state at each step, with enough detail to resume rather than restart.
2. Record the resume point before a side-effecting call, so a retry does not repeat it.
3. Bound every wait with a wall-clock deadline that returns a timeout.
4. Own retries with exponential backoff and a cap; do not assume the API retries.
5. Alert when a run exhausts the deadline or the retry cap.

## Examples

A research agent calls three tools and then waits for a slow upstream job. The wait has a ten-minute deadline; if it trips, the run returns a timeout and the operator sees which step did not complete.

The process is killed mid-run. On restart the run resumes at the persisted step, and the tool call already executed is not repeated because its result was stored before the call returned.

## Anti-patterns

- A run whose only state is in memory.
- A poll loop with no deadline.
- Assuming the platform retries failed requests.
- Retrying a side effect that has no recorded completion.

## Checklist

- [ ] Run state is persisted so a crash resumes
- [ ] The resume point is recorded before each side effect
- [ ] Every wait has a wall-clock deadline
- [ ] The caller owns bounded retries with backoff
- [ ] Exhaustion alerts a person
