---
title: Return typed errors with remediation the agent can act on
description: Give every tool error a stable code and a remediation string, mark what is retryable, and read arguments as the schema declares them.
id: BP-0172
domain: D.AGT.TOOL
type: guideline
roles: [implementer, orchestrator]
stage: [build, operate]
status: adopted
version: 1.0.1
rule_ids: [R1, R2, R3, R4, R5, R6, R7]
updated: 2026-12-14
reviewed: 2026-12-14
review_by: 2027-06-14
related: [BP-0128, BP-0007, BP-0111]
superseded_by: null
sources:
  - title: "Craft Anything — crates/evidence/src/error.rs (ErrorCode, ToolError)"
    url: https://github.com/storytold/craft-anything/blob/main/crates/evidence/src/error.rs
    note: "The closed code set, including NotFound, EngineMissing, OverLimit, StaleRevision and ConsentRequired; ToolError carries code, category, message, retryable, remediation and details, and for_people joins the message with the remediation; behind rules 1 to 5 and 7."
  - title: "Craft Anything — crates/setup/src/skill.md (error table)"
    url: https://github.com/storytold/craft-anything/blob/main/crates/setup/src/skill.md
    note: "The agent-facing table that maps each code to an action: open a target, read the remediation, page or read by evidence id, re-read and retry, ask the person; behind rules 1, 3 and 4."
  - title: "Craft Anything — crates/engine/src/tool.rs (params_as_schema)"
    url: https://github.com/storytold/craft-anything/blob/main/crates/engine/src/tool.rs
    note: "A number or boolean written as text is read as what the schema declares, a string parameter keeps its text, nested values follow the schema and unknown fields are untouched (#1825); behind rule 6."
---

A tool fails with a sentence. The agent cannot tell a missing target from a missing engine, a size limit from a stale record, or a refusal that needs consent, so it retries the wrong thing or gives up. The message may be clear to the person who wrote it and useless to the model that must choose the next call.

A typed error is a small contract. The code says what kind of failure it is, the remediation says what to do next, and a retryable flag says whether trying again can help. The agent branches on the code, and a person sees the message with the remediation beside it. The same principle applies before the call: read an argument written as text as the type the schema declares, so a trivial typing slip does not become a failed call and a retry loop.

## Rules

1. **MUST** give every tool error a stable machine-readable code from a closed set, so the agent branches on the code rather than parsing the message.
2. **MUST** include a remediation string that names the next action in plain words, and show it to people beside the message.
3. **MUST** mark whether the error is retryable, and define what retry means for each retryable code (page an over-limit result, re-read a stale record and merge).
4. **MUST** distinguish a consent request from a failure: a consent-required result asks the person and is never treated as an error to route around.
5. **SHOULD** attach structured details the agent can use, such as the parameter path for a bad input or the evidence id for an over-limit result.
6. **MUST** read an argument written as text as the type the schema declares ("200" for an integer), and leave a parameter declared as a string exactly as written.
7. **SHOULD** keep the code set small and documented, with one meaning per code, so a branch on a code stays correct across tool versions.

## When to apply

Use it for every tool server, CLI and API an agent calls, and especially where the agent runs unattended and no person reads the failure before the next call. The input half of the practice depends on the tool already declaring a schema ([BP-0128](/software-engineering/api-interface-design/give-a-model-or-tool-a-typed-contract-and-enforce-it-where/)); the error half is what makes that contract usable when a call fails.

It does not apply to an internal error the agent cannot act on: give it one code, report it, and do not invent a branch for it. The trade-off is that a code set is a contract. Changing a code's meaning breaks every agent that branched on it, so add codes deliberately and write what each one means where agents read it ([BP-0007](/documentation-writing/agent-readable-docs/write-agent-readable-docs/)).

## Procedure

1. Define a closed set of codes with one meaning each, covering the failures the agent can act on differently.
2. For each failure, return the code, the message, a remediation sentence, the retryable flag and any structured details.
3. Write the agent-facing table: code, what it means, what to do. Name the specific move where one exists, such as paging a result or re-reading a stale record.
4. Treat consent as its own outcome: ask the person, and never route around a refusal.
5. Before rejecting an argument, read a text value as the type the schema declares, and leave declared strings as written.
6. Render the message and remediation together for people, without duplicating the sentence.

## Examples

An error an agent can act on without parsing prose:

```json
{
  "code": "over_limit",
  "message": "The result has 48,210 matches.",
  "retryable": true,
  "remediation": "Request a page with offset and limit, or read the evidence record by id.",
  "details": { "evidence_id": "ev_9f3c…" }
}
```

The table the agent is given:

| Code | What it means | What to do |
| --- | --- | --- |
| `not_found` | The target or path does not exist, or none is open | Open a target first, or check the path |
| `engine_missing` | A needed program or engine is not available | Read the remediation; install or enable what it names |
| `over_limit` | The result is too large to send | Page it, or read it by evidence id |
| `stale_revision` | The record changed since it was read | Re-read, merge, retry |
| `consent_required` | The action needs the person's consent | Ask; never route around it |

Arguments read as the schema declares:

```text
schema { "limit": { "type": "integer" } }    input { "limit": "200" }  → limit = 200
schema { "note":  { "type": "string"  } }    input { "note":  "200" }  → note = "200"
```

_Worked example: Craft Anything._ `crates/evidence/src/error.rs` defines a closed `ErrorCode` set that includes `NotFound`, `EngineMissing`, `OverLimit`, `StaleRevision` and `ConsentRequired`. `ToolError` carries the code, a category, the message, a `retryable` flag, an optional remediation and optional structured details; `with_remediation` attaches the next action, and `for_people` joins the message and the remediation into one readable sentence. Only `TimedOut`, `Cancelled`, `OverLimit` and `StaleRevision` are retryable. The shipped skill's error table (`crates/setup/src/skill.md`) maps each code to the move the agent should make. `params_as_schema` in `crates/engine/src/tool.rs` reads a number or boolean written as text as the type the schema declares, leaves a declared string as written, follows nested objects and arrays, and touches no field the schema does not describe (#1825).

## Anti-patterns

- Free-prose errors only, so the agent guesses the failure kind from wording.
- One code for every failure, which makes branching useless.
- "Try again" as the remediation for a failure that cannot succeed.
- Retrying a consent refusal, or looking for a way around it.
- Rejecting `"200"` for an integer parameter the schema already declares.
- Branching on the message text instead of the code.

## Checklist

- [ ] Every tool error carries a stable code from a closed, documented set
- [ ] Each error carries a remediation that names the next action
- [ ] Retryability is declared, and what retry means is defined per code
- [ ] Consent is its own outcome, never an error to retry or route around
- [ ] Structured details are attached where the agent can use them
- [ ] Text arguments are read as the schema type; declared strings stay as written
- [ ] The code set is small, documented and stable across versions
