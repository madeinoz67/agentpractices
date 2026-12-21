---
title: Keep delegated agents within one cumulative spending limit
description: Give every billed descendant a root budget and a parent allocation, reserve against the whole ancestor chain at once, and never let delegation, retries or restarts create spending authority.
id: BP-0182
domain: D.OPS.CST
type: guideline
roles: [orchestrator]
stage: [operate]
status: draft
version: 1.0.1
rule_ids: [R1, R2, R3, R4, R5]
updated: 2026-12-21
reviewed: 2026-12-21
review_by: 2027-06-21
related: [BP-0041, BP-0169, BP-0051]
superseded_by: null
sources:
  - title: "Linux kernel — Control Group v2 (Top-down constraint, Delegation, Limits)"
    url: https://docs.kernel.org/admin-guide/cgroup-v2.html
    note: "Resources are distributed top-down, a delegate can only redistribute what it received, and nothing in a delegated sub-hierarchy escapes the parent's restrictions; child limits may be over-committed, so the check has to hold at every ancestor when a resource is consumed. Behind rules 1 and 2."
  - title: "IETF HTTPAPI — The Idempotency-Key HTTP Header Field (draft-ietf-httpapi-idempotency-key-header)"
    url: https://github.com/ietf-wg-httpapi/idempotency
    note: "A retried request carrying the same key is recognised as a duplicate and not processed twice, and a fingerprint detects a key reused for a different request. Behind rule 3's replay key."
  - title: "Go standard library — package context"
    url: https://pkg.go.dev/context
    note: "When a Context is cancelled, all Contexts derived from it are also cancelled: the model for propagating an ancestor's cancellation to every descendant. Behind rule 4."
---

## Rules

1. **MUST** give every billed descendant an immutable reference to its root budget and an allocation from its parent. Delegation may divide the parent's available authority among children but **MUST NOT** grant a child more than the parent has left.
2. **MUST** apply each reservation ([BP-0169](/operations/cost-performance/reserve-the-worst-case-spend-before-each-model-request/)) to the full ancestor chain in one atomic operation, refusing it if any ancestor would pass its limit. A child's reservation is counted once against the root, including when siblings reserve concurrently.
3. **MUST** attribute metered retries, fallbacks, tool calls and review to the task that originated them, and reuse that task's idempotency key on replay, so a restart resumes its existing allocation instead of creating a new one.
4. **MUST** block new descendant work when any ancestor is cancelled or exhausted, propagate the cancellation to every descendant, and settle their outstanding charges before releasing unused funds back to the parent.
5. **SHOULD** test sibling races and crash recovery against the cap. With US$4 committed to review under a US$10 cap, two concurrent US$4 developer requests must never both start, and a crash and restart must not raise the total committed.

## When to apply

A run budget ([BP-0041](/operations/cost-performance/budget-and-control-agent-cost/)) and a per-request reservation ([BP-0169](/operations/cost-performance/reserve-the-worst-case-spend-before-each-model-request/)) stop one agent overspending. They do not stop a team of agents. A US$10 workflow grants a developer US$6 and a reviewer US$4. The developer starts two children at US$4 each. Each child checks only its own allocation and passes, and the workflow has committed US$12. A restart that issues a fresh allocation instead of resuming the old one makes it worse, and retries, fallbacks and review calls billed to nobody in particular slip past every check.

The fix is to treat spending authority as conserved. Every billed descendant carries a reference to the root budget and an allocation from its parent, and delegation can divide that allocation but never add to it. Each reservation is checked against the whole ancestor chain in one atomic step, so concurrent siblings cannot both see room that only one of them has. Cancellation and exhaustion flow down the tree the same way the money does.

Use it whenever an orchestrator delegates metered work to sub-agents, workers or tools that can themselves delegate, and the whole workflow has one spending limit. It extends [BP-0041](/operations/cost-performance/budget-and-control-agent-cost/), which sets the run limits, and [BP-0169](/operations/cost-performance/reserve-the-worst-case-spend-before-each-model-request/), which reserves each request; this practice owns how authority is conserved across the delegation tree. Parent and child attribution in traces is [BP-0051](/operations/observability/observe-agent-workflows/).

It does not apply to a single agent with no billed descendants, or to work a subscription covers. The trade-off is contention: every reservation locks the ancestor chain, so a wide tree of parallel children serialises on its root. Keep the ledger write small, and allocate in coarser blocks when the lock becomes the bottleneck.

## Procedure

1. At the root, create the budget record with its limit and a stable `root_id`. Nothing below the root can change the limit.
2. When delegating, create the child's allocation from the parent's remaining authority in the same locked step that reduces the parent's remainder. Record `root_id`, `parent_id`, the allocation and the originating task.
3. Before each metered request, walk from the requester to the root under one lock or transaction, check billed plus reserved plus the hold against every allocation on the path, and write the hold once.
4. Tag retries, fallbacks, tool and review calls with the originating task's id and allocation key, and tag each billable operation with its own replay key. On restart, the allocation key resumes the existing allocation, and the replay key returns the original hold instead of minting a new one.
5. On cancellation or exhaustion of any node, mark it closed, refuse new allocations and reservations beneath it, cancel the descendants, settle their holds, then return what is left to the parent.
6. Run race and crash tests in CI against the ledger with the cap set low.

## Examples

Allocation records in the shared ledger:

```json
[
  { "id": "root",      "root_id": "wf_91", "parent_id": null,        "limit_usd": 10.00, "state": "open" },
  { "id": "developer", "root_id": "wf_91", "parent_id": "root",      "limit_usd": 6.00,  "state": "open", "task": "t_dev",    "idem": "wf_91/t_dev" },
  { "id": "reviewer",  "root_id": "wf_91", "parent_id": "root",      "limit_usd": 4.00,  "state": "open", "task": "t_review", "idem": "wf_91/t_review" },
  { "id": "dev-a",     "root_id": "wf_91", "parent_id": "developer", "limit_usd": 4.00,  "state": "open", "task": "t_dev_a",  "idem": "wf_91/t_dev_a" }
]
```

A request for a second US$4 child under the developer is refused at allocation: the developer has US$2 left.

The reservation, checked against every ancestor at once:

```text
reserve(node, cost):
    lock(ledger)
    for n in path(node -> root):
        if n.state != open or n.billed + n.reserved + cost > n.limit:
            unlock(); return REFUSED(at = n.id, left = n.limit - n.billed - n.reserved)
    for n in path(node -> root): n.reserved += cost
    unlock(); return HOLD
```

A sibling race test the CI suite runs. `reserve` walks requester to root, so the developer's allocation is checked before the root, and the second reservation is refused where the walk first runs out of room:

```text
given root limit 10.00, reviewer reserved 4.00, developer allocation 6.00
start two developer reservations of 4.00 concurrently
expect exactly one HOLD and one REFUSED(at = developer)   # developer has 2.00 left
expect root.reserved == 8.00
```

A root-level race, separate from the children: two direct reservations against the root's own unallocated authority, the part the root retained instead of delegating:

```text
given root limit 10.00
given reviewer allocation 4.00, reserved 4.00
given developer allocation 4.00, reserved 4.00
given unallocated root authority 2.00
start two direct reservations of 2.00 concurrently
expect exactly one HOLD and one REFUSED(at = root)
expect root.reserved == 10.00
```

A restart test with spare capacity, so recovery is distinguishable from a blind retry that re-refuses for lack of funds:

```text
given root limit 10.00, reviewer reserved 4.00, developer allocation 6.00
persist a developer hold of 2.00 as hold h1, then crash
replay the same operation with the same replay key
expect hold h1 returned and root.reserved unchanged at 6.00
run a distinct billable operation of 2.00 under the same task
expect a new hold id and root.reserved == 8.00
```

The task's allocation key (for example `wf_91/t_dev`) resumes the allocation; the per-operation replay key returns the original hold. A distinct operation carries a different replay key, so it mints a new hold instead of colliding with the old one.

## Anti-patterns

- Checking only the child's own allocation, so the sum of children passes the parent.
- Over-committed child limits treated as a guarantee, without checking the ancestors when the money is spent.
- Reading each ancestor's remainder in separate steps, so two siblings both see room.
- Billing retries, fallbacks or review to a shared "misc" bucket outside the task's chain.
- A restart that requests a fresh allocation instead of resuming its idempotency key.
- A restart test that asserts only the committed total, so a replay that blindly retries the hold and is refused for lack of funds passes without recovering anything.
- Cancelling the parent but letting in-flight children start new requests, or releasing funds before their charges settle.

## Checklist

- [ ] Every billed descendant records `root_id`, its parent and an allocation no larger than the parent's remainder
- [ ] Each reservation is checked against the whole ancestor chain in one atomic step
- [ ] Retries, fallbacks, tools and review are attributed to the originating task, and replays reuse its idempotency key
- [ ] A replay returns the original hold by its replay key, and a distinct billable operation mints a new one
- [ ] Cancellation or exhaustion of an ancestor blocks new descendant work, and charges settle before funds are released
