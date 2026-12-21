---
title: Reserve the worst-case spend before each model request
description: Reserve the maximum a request could cost in a shared ledger, refuse it if that breaches the limit, and settle at the real cost or the worst case.
id: BP-0169
domain: D.OPS.CST
type: guideline
roles: [orchestrator, implementer]
stage: [build, operate]
status: adopted
version: 1.0.1
rule_ids: [R1, R2, R3, R4, R5, R6, R7]
updated: 2026-12-14
reviewed: 2026-12-14
review_by: 2027-06-14
related: [BP-0041, BP-0140, BP-0162]
superseded_by: null
sources:
  - title: "Craft Anything — crates/ai/src/rebuild/ledger.rs"
    url: https://github.com/storytold/craft-anything/blob/main/crates/ai/src/rebuild/ledger.rs
    note: "Reserve the worst case before sending, settle at the real cost or the worst case when it is unknown, a JSON ledger under an OS file lock shared by the project's processes, and HOLD_LIFETIME_MS of two hours; behind rules 1 to 4 and 6."
  - title: "Craft Anything — crates/ai/src/rebuild/spending.rs"
    url: https://github.com/storytold/craft-anything/blob/main/crates/ai/src/rebuild/spending.rs
    note: "The limit holds only when the builder is billed to an API key, not on a subscription; behind rule 5."
  - title: "Craft Anything — crates/engine/src/workspace.rs (BUILD_BUDGET_USD)"
    url: https://github.com/storytold/craft-anything/blob/main/crates/engine/src/workspace.rs
    note: "The default limit of US$10 per project, the declared limit in rule 2."
---

A spending limit checked after requests finish is a report, not a limit. Concurrent processes each read the same remaining budget and each send a request, so together they pass the cap. A request whose cost cannot be known — an answer cut off, a wait that timed out, a stop — leaves the ledger uncertain, and booking it at zero hides the spend.

The fix is a reservation. Before sending a metered request, compute its worst case and reserve that amount in a ledger the run's processes share, under a lock, so the check and the reservation are one step. Refuse the request if the reservation would pass the limit. When the request ends, settle at the real cost if it is known; otherwise the worst case stands. The budget itself is [BP-0041](/operations/cost-performance/budget-and-control-agent-cost/); this practice is the mechanism that enforces it request by request.

## Rules

1. **MUST** before each request billed to a metered key, compute its worst case from the estimated input plus the maximum output the request may write, and reserve that amount in the shared ledger.
2. **MUST** refuse to send a request when what was already billed plus what is reserved would exceed the project's limit, and report the refusal instead of sending.
3. **MUST** settle each reservation when the request ends: at the real cost when it is known, and at the reserved worst case when it is not (cut off, timed out or stopped).
4. **MUST** keep the ledger in storage the run's processes share, changed only under an OS-level lock, so the check and the reserve are one atomic step.
5. **MUST NOT** apply the limit to work the person's subscription covers; it holds only where a metered key pays.
6. **SHOULD** record the owner and the time each reservation was last confirmed, and stop counting another process's reservation after a declared lifetime, so a crashed run does not hold budget forever.
7. **SHOULD** state in the refusal how much is left and what unknown-cost requests may already have consumed, so the person can raise the limit knowingly.

## When to apply

Use it for any unattended loop on a metered API with a spend cap, and especially when more than one process, worker or session can spend the same project's budget at the same time. It complements the durable-run rules in [BP-0140](/agent-engineering/workflow/make-agent-runs-durable-and-bound-every-wait/), which keep a run alive, and the progress bound in [BP-0162](/agent-engineering/workflow/stop-a-refinement-loop-when-the-output-stops-changing/), which stops a loop that is going nowhere.

It does not apply where a subscription covers the work and no metered key is billed, and it is not a substitute for a turn, token or wall-clock cap. The trade-off is the hold lifetime: a reservation from a process that died counts until the lifetime expires, and a run that idles longer than the lifetime without changing the ledger can have its unrecorded spend missed by another process. Choose a lifetime longer than any single request and shorter than the leak you can tolerate.

## Procedure

1. Store the project's limit where every process can read it, and treat a missing or invalid limit as the declared default rather than no limit.
2. Before each metered request, compute the worst case: estimated input tokens plus the maximum output the request may write, at the current prices.
3. Take the lock, read what was billed and what is reserved, add the hold if the total fits the limit, write the ledger and release the lock.
4. Send the request. On completion, settle the hold at the real cost, or at its worst case when the cost is unknown.
5. On refusal, report what is left and what unknown-cost requests may have consumed, and offer to raise the limit.
6. Stamp each hold with its owner and confirmation time, and expire another process's holds after the declared lifetime.

## Examples

A reservation in a shared ledger:

```json
{
  "id": "hold_7f21",
  "owner": "host:session",
  "pid": 48211,
  "at_ms": 1765680000000,
  "usd": 0.42,
  "settled": false,
  "unknown": false
}
```

The check and the reserve, as one locked step:

```text
reserve(cost):
    lock()
    if billed + reserved + cost > limit:
        unlock(); return REFUSED(left = limit - billed - reserved)
    write_hold(cost, owner, now)
    unlock()
    return HOLD
```

A refusal that tells the person what to do next:

```text
Not sent: US$0.42 reserved plus US$9.71 billed would pass this project's US$10.00 limit.
US$0.18 of the billed total is from requests whose cost could not be known.
Raise the limit to continue, or stop the build here.
```

_Worked example: Craft Anything._ `crates/ai/src/rebuild/ledger.rs` holds reservations in `inbox/spending-holds.json`, changed only under the OS lock on `inbox/spending.lock`. Before a request, it computes the worst case with `worst_case` (estimated input plus the output bound) and refuses when billed plus reserved plus the hold would pass the limit. A hold is settled at the real cost, or at its worst case when the cost is unknown; a process whose holds were never dropped stops counting after `HOLD_LIFETIME_MS`, two hours. `crates/ai/src/rebuild/spending.rs` applies the limit only when the builder is billed to an API key, and `BUILD_BUDGET_USD` in `crates/engine/src/workspace.rs` is the default US$10 per project. A service whose requests carry no output bound can exceed its hold; the difference is counted when the hold is settled.

## Anti-patterns

- Reading the remaining budget and sending the request without reserving it.
- Settling a request whose cost is unknown at zero, so the spend disappears.
- A ledger per process, or one written without a lock, so two processes both see room.
- Applying the spending limit to work a subscription already covers.
- Holds that never expire, so one crashed run holds the rest of the budget forever.
- Refusing with only "over limit", so the person cannot tell what consumed it.

## Checklist

- [ ] Each metered request reserves its worst case before it is sent
- [ ] A request is refused when billed plus reserved would pass the limit
- [ ] Each hold is settled at the real cost, or at the worst case when unknown
- [ ] The ledger is shared and every change holds the OS lock
- [ ] The limit applies only where a metered key pays
- [ ] Holds record their owner and expire after a declared lifetime
- [ ] A refusal states what is left and what unknown-cost requests consumed
