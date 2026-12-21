---
title: Design event-driven automation that is safe to run at scale
description: Make every automatic effect idempotent, retry only transient failures, cap evaluation frequency, and give each automation an owner and an expiry.
id: BP-0123
domain: D.AGT.WF
type: guideline
roles: [planner, implementer, orchestrator]
stage: [build, operate]
status: draft
version: 1.0.1
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9]
updated: 2026-11-30
reviewed: 2026-11-30
review_by: 2027-11-30
related: [BP-0068, BP-0040, BP-0051, BP-0103]
superseded_by: null
sources:
  - title: "Palantir Foundry — Automate: effect settings"
    url: https://www.palantir.com/docs/foundry/automate/effect-settings/
    note: At-least-once execution semantics behind rule 1
  - title: "Palantir Foundry — Automate: manual and automatic retries"
    url: https://www.palantir.com/docs/foundry/automate/retries/
    note: Transient versus permanent failures and fallback eligibility behind rule 2
  - title: "Palantir Foundry — Automate: evaluation and effect errors"
    url: https://www.palantir.com/docs/foundry/automate/errors/
    note: Automatic cycle detection (rule 3), fallback behaviour and failure propagation
  - title: "Palantir Foundry — Automate: performance best practices"
    url: https://www.palantir.com/docs/foundry/automate/performance-best-practices/
    note: Frequency capping, bulk interfaces and the three cost levers behind rules 4 and 9
  - title: "Palantir Foundry — Automate: limits"
    url: https://www.palantir.com/docs/foundry/automate/limits/
    note: Queue and runtime ceilings, and automatic pausing under excessive activity (rule 5)
  - title: "Palantir Foundry — Automate: security"
    url: https://www.palantir.com/docs/foundry/automate/security/
    note: Execution identities, recipient permissions, and the manual-run check bypass behind rules 6 and 7
---

An automation that passes testing fails under load. Effects run twice because delivery is at least once. Transient errors are retried forever, and permanent ones are retried too. A cycle loops until somebody notices. Evaluation frequency follows the event, so cost tracks update count rather than decisions. A manual run quietly skips the checks the trigger would have made.

Treat automation as a system with a delivery guarantee, a cost curve and a failure policy, rather than a few conditions and an action.

## Rules

1. **MUST** make every automatic effect idempotent, because delivery is at least once and a duplicate can arrive.
2. **MUST** retry transient failures only, and route a permanent failure to an explicit fallback that records it.
3. **MUST** detect cycles and disable the looping automation automatically, rather than trusting authors to avoid them.
4. **MUST** cap evaluation frequency when inputs change often, and batch at the tool boundary rather than per item.
5. **MUST** choose queueing or bounded concurrency where order or load matters, and record which was chosen.
6. **MUST** give a standing automation a durable owner identity and an expiry that a person renews.
7. **MUST** audit manual runs separately, because a manual run skips the trigger-side checks.
8. **SHOULD** document each effect's purpose, data scope, execution identity and blast radius before building it.
9. **MUST NOT** automate work that a user-invoked action already performs on demand.

## When to apply

- Any rule that runs without a person: on a schedule, on an event, or on a data change
- When an automation calls an external system or sends a message
- When inputs update frequently or a backlog can build
- When an automation will outlive the person who created it

## Procedure

1. Write down each effect's purpose, data scope, execution identity and blast radius.
2. Make every effect idempotent, and say what a duplicate would do.
3. Classify failures as transient or permanent, set bounded retries for the first, and route the second to a fallback that records it.
4. Choose evaluation frequency against the update rate; cap it with a time condition where inputs change often.
5. Batch at the tool boundary: accept sets, not single items, where the effect allows it.
6. Decide between queueing and bounded concurrency, and record which one you chose and why.
7. Give the automation a durable owner and an expiry that a person renews.
8. Add a cycle check, and test a manual run to confirm what it does and does not verify.

## Examples

An object type has 1,000 records, each updated about 100 times a day. Triggering on every update allows up to 100,000 evaluations a day. A five-minute time condition caps it at 288 — the documented reduction is up to 340 times.

An effect sends an email when a contract is due for review. The mail provider rate-limits, so the effect retries a bounded number of times with an interval; a permanent failure such as a deleted contract record goes to a fallback that writes a failure record for a person to read.

## Anti-patterns

- Retrying every error class, including the ones that will never succeed.
- Building a trigger loop and relying on authors to avoid cycles.
- One evaluation per item, where a batch interface was available.
- An automation owned by a person's account that stops when they leave.
- A manual run treated as equivalent to a triggered run.

## Checklist

- [ ] Every effect is idempotent
- [ ] Retries cover transient failures only, with a fallback for the rest
- [ ] Cycles are detected and the looping automation is disabled
- [ ] Evaluation frequency is capped where inputs change often
- [ ] Queueing or bounded concurrency is chosen and recorded
- [ ] A durable owner and an expiry exist
- [ ] Manual runs are audited separately
- [ ] Effects are documented before they are built
