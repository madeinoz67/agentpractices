---
title: Gate tool calls with a domain model, not just types
description: Validate a tool call's arguments before execution and its result against a domain model before the result enters context, and split commit from compute so a failed check can still be rejected.
id: BP-0111
domain: D.AGT.TOOL
type: guideline
roles: [implementer, planner]
stage: [build, operate]
status: draft
version: 1.3.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13]
updated: 2026-11-30
reviewed: 2026-11-30
review_by: 2027-11-30
related: [BP-0068, BP-0059, BP-0064, BP-0105, BP-0031, BP-0025, BP-0069, BP-0103, BP-0023]
superseded_by: null
sources:
  - title: "Frank Coyle — Why Agentic Systems Need Ontologies (AI Engineer World's Fair 2026)"
    url: "https://ai.engineer/talks/Sir59K8ZDPU-ontologies-for-agentic-systems"
    note: "The two-gate loop: Pydantic validates the call's input before the tool runs, an ontology validates the result before it propagates, and a side-effect-free agent keeps the output gate safe to reject."
  - title: "OWL 2 Web Ontology Language Primer (Second Edition)"
    url: "https://www.w3.org/TR/owl2-primer/"
    note: "Functional properties, disjoint classes, enumerated classes and transitive relations: the axioms rule 5 turns into executable constraints."
  - title: "RDF Schema 1.1"
    url: "https://www.w3.org/TR/rdf-schema/"
    note: "Domain and range, the typing constraints that make a relationship's endpoints checkable under rule 2."
  - title: "Shapes Constraint Language (SHACL)"
    url: "https://www.w3.org/TR/shacl/"
    note: "A W3C language for declaring machine-checkable shapes, cardinalities and allowed values over RDF data; a concrete form the result validator in rule 2 can take."
  - title: "Pydantic Validation"
    url: "https://docs.pydantic.dev/latest/"
    note: "Declarative argument validation with types, required fields, ranges and allowed values, the input gate in rule 1."
  - title: "Tool use with Claude"
    url: "https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview"
    note: "The client runs the tool and returns its result to the model, so the loop is code the application controls, which is where both gates belong."
  - title: "Claude Code hooks"
    url: "https://platform.claude.com/docs/en/claude-code/hooks"
    note: "PreToolUse and PostToolUse fire around every tool call, the harness events rule 11 attaches the two gates to."
  - title: "SPARQL 1.1 Query Language"
    url: "https://www.w3.org/TR/sparql11-query/"
    note: "Querying the store to ask whether a claim is true, the third check in the ladder rule 12 requires."
  - title: "ODRL Information Model"
    url: "https://www.w3.org/TR/odrl-model/"
    note: "Declaring permissions, prohibitions and duties, the permitted check in rule 12 that a schema cannot make."
---

A probabilistic model proposes a tool call from arguments that look plausible. A schema check catches a malformed call, but not a well-formed one that is wrong for the domain: a second refund on an order already refunded, a payout addressed to a support account instead of the buyer, an order status invented as free text because no allowed set was enforced. Application code that runs the call and appends the result to the conversation accepts all three, and the loop carries on reasoning over facts the business would never permit.

The failure is not the model's reasoning. It is that nothing between the tool and the context knows what the domain allows. A sentence in a spec, or in the tool description, is a hope; a constraint the application executes is a rule. Two gates around each call, one on the way in and one on the way out, catch these while the result can still be rejected rather than after a side effect has landed.

## Rules

1. **MUST** validate a tool call's arguments in application code against a declared schema before the tool runs — types, required fields, ranges, allowed values — and refuse a call that fails. A schema the model sees in the tool description is a hint; the check that counts is the one the code runs.
2. **MUST** validate the tool's result against a domain model before the result enters the model's context, checking what a schema cannot: cardinality (at most one), mutually exclusive categories, closed value sets, and the kind of entity each end of a relationship may hold.
3. **MUST** keep a read path free of side effects, because a read can be retried or executed on page load without the caller's intent.
4. **MUST** treat the domain model that the gates validate against as a governed artefact: designed, named and versioned, with changes reviewed, because a stale or wrong model enforces the wrong rules.
5. **MUST** express an invariant that spans several records as a write to one shared record, because conflict detection sees only the records a call writes.
6. **MUST NOT** let one tool call both compute a change and commit it. Split the read or prepare step from the commit step, so a result that fails the output gate can still be rejected without undoing anything.
7. **MUST** return a failed check to the model with the specific violation, cap the number of repair attempts, then escalate to a person. A validator that errors, times out, or cannot see the data it needs fails closed.
8. **MUST** express a rule the model cannot be trusted to obey — "at most once", "never both", "one of these three", "both ends the right kind" — as a constraint the validator executes, not as an instruction in the prompt.
9. **SHOULD** keep the constraint set bounded to the violations with a known cost, and reuse an existing vocabulary ([BP-0025](/knowledge-modelling/semantics-metadata/use-standard-metadata-vocabularies/)) rather than modelling the whole domain. The constraints do not need to describe the business; they need to forbid what the loop must not do.
10. **MUST** test the validator itself: for each constraint, a case it must reject and a valid case it must accept, both kept as regression tests.
11. **SHOULD** log every rejection with the call, the violated constraint and the outcome, so a recurring violation becomes a new constraint, a tool fix or an environment change ([BP-0103](/agent-engineering/workflow/amend-the-agent-environment-when-the-same-failure-repeats/)).
12. **SHOULD** attach the input gate to the harness's pre-tool event and the output gate to its post-tool event where the harness fires events around tool calls (for example Claude Code `PreToolUse` and `PostToolUse`), so every call is checked without each tool remembering to ([BP-0021](/agent-engineering/tool-use/use-hooks-for-deterministic-control/)).
13. **SHOULD** separate the output checks by the question each answers — well formed (schema), fits the declared shape (cardinality, allowed values), true against the store (a query), permitted by policy (rules) — because a green schema check says nothing about the other three.

## When to apply

- Any agent whose tool calls change durable state: refunds and payments, orders, tickets, records, deployments, permissions.
- Any loop where the model reads a tool's result and acts on it in the next turn.
- A domain with rules prose cannot enforce: at most one of something, never both of two categories, a fixed status vocabulary, a relationship that only holds between certain kinds of entity.
- Before an agent is given write access to a system of record.
- A tool whose output is composed from several sources, where a wrong join or a stale copy produces a well-formed result that contradicts the domain.

## Procedure

1. **Name the nouns and the relationships the agent's decisions depend on**, once, with stable names ([BP-0024](/knowledge-modelling/semantics-metadata/define-terms-once/), [BP-0031](/knowledge-modelling/knowledge-graphs/build-agent-knowledge-graphs/)). A constraint cannot name a concept the system has never defined.
2. **Write the constraints as a closed list.** Each names one failure it prevents: at most one refund per order; buyer and support account are disjoint; status is one of a fixed set; a refund points at an order that exists.
3. **Split the write tool.** One call reads and prepares the change with no side effect; a second call commits. If the tool cannot be split, it returns a dry-run result and the commit is a separate tool with its own approval ([BP-0069](/agent-engineering/workflow/design-human-approvals-people-read/)).
4. **Put gate 1 in code** before dispatch, and **gate 2** between the tool result and the append to the context. Both live in the application or in the harness's tool events, never in the prompt.
5. **On failure, return the violation, not just a boolean.** Let the model repair it; cap the attempts; then escalate to a person with the call, the violation and what was expected.
6. **Test the validator.** For each constraint, one failing case and one passing case. Add a test for the fail-closed path: a validator that raises must reject, not accept.
7. **Log rejections and review them.** A violation that recurs is a missing tool, a missing constraint or an environment fault, not bad luck.

## Examples

A schema for the call's arguments, and a validator for the result's meaning:

```python
from typing import Literal
from pydantic import BaseModel, Field

class RefundArgs(BaseModel):
    order_id: str = Field(pattern=r"^A-\d+$")
    amount: float = Field(gt=0, le=5000)

Status = Literal["paid", "shipped", "refunded"]

def validate_result(refund: dict, order: dict) -> list[str]:
    """Return the domain violations of a proposed refund. Empty means admissible."""
    violations = []
    if order["refunded_at"] is not None:
        violations.append("order already refunded (at most one refund per order)")
    if refund["recipient_id"] == order["support_rep_id"]:
        violations.append("recipient is a support account, not the buyer (disjoint categories)")
    if order["status"] not in Status.__args__:
        violations.append(f"unknown status {order['status']!r} (closed value set)")
    return violations
```

Both gates around the loop, with compute separated from commit:

```python
while True:
    resp = client.messages.create(model=MODEL, tools=TOOLS, messages=context)
    if resp.stop_reason != "tool_use":
        print(resp.text)
        break

    call = get_tool_call(resp)

    # GATE 1 — the call's shape, before anything runs
    try:
        args = RefundArgs(**call.input)
    except ValidationError as exc:
        context.append(tool_result(call.id, {"error": exc.errors()}))
        continue

    # compute, do not commit
    preview = prepare_refund(args)                       # reads only, no writes
    violations = validate_result(preview, fetch_order(args.order_id))

    # GATE 2 — the result's meaning, before it enters the context
    if violations:
        context.append(tool_result(call.id, {"violations": violations}))
        continue

    receipt = commit_refund(preview)                     # the only write
    context.append(tool_result(call.id, receipt))
```

The same constraint written two ways, and why only one of them holds:

```text
Prompt:   "An order may be refunded at most once."          -> a hope
Axiom:    :refunded a owl:FunctionalProperty                 -> a rule the validator executes
Prompt:   "Status is paid, shipped or refunded."             -> a hope
Axiom:    :Status owl:oneOf (:paid :shipped :refunded)       -> rejects "probably shipped"
```

The same two gates wired to the harness instead of the tool code, so every call is checked:

```json
{
  "hooks": {
    "PreToolUse": [
      { "matcher": "refund_order", "hooks": [ { "type": "command", "command": "bun ~/gates/validate-args.ts" } ] }
    ],
    "PostToolUse": [
      { "matcher": "refund_order", "hooks": [ { "type": "command", "command": "bun ~/gates/validate-result.ts" } ] }
    ]
  }
}
```

## Anti-patterns

- **Trusting the tool description as the check.** The schema in the tool definition steers the model; it does not stop a call. Only code that runs before the tool does.
- **Validating the call and not the result.** A correctly shaped call can still return a domain contradiction. The input gate cannot see the answer.
- **Committing inside the tool, checking afterwards.** By the time the validator runs, the refund has landed. The check becomes a report of the damage.
- **Modelling the whole domain.** A constraint set that tries to describe the business is never finished and never read. Bound it to the failures with a known cost.
- **Retrying the same call unchanged.** A violation returned without the reason produces the same call until the attempt cap. Return the specific violation, not `false`.
- **Failing open.** A validator that crashes, times out or finds a missing field and passes the result on has inverted its purpose. Every one of those paths is a rejection.
- **Treating a green type check as domain correctness.** Types say the value is an `int`. They do not say the order has not already been refunded.

## Checklist

- [ ] Every tool call's arguments are validated in code against a declared schema before the tool runs.
- [ ] Every tool result is validated against the domain model before it enters the model's context.
- [ ] A change is computed in one step and committed in another, so a failed output check leaves nothing to undo.
- [ ] A failed check returns the specific violation, caps the repair attempts, then escalates to a person.
- [ ] A validator that errors, times out or lacks data fails closed.
- [ ] Each domain rule that prose cannot enforce is an executable constraint, not an instruction.
- [ ] Each constraint has a reject case and an accept case kept as regression tests.
