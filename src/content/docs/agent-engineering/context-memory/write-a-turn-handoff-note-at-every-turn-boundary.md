---
title: Write a turn handoff note at every turn boundary
description: Read the handoff at the start of every turn and rewrite it at the end with state, next step, traps and unknowns.
id: BP-0168
domain: D.AGT.CTX
type: procedure
roles: [implementer, orchestrator]
stage: [build, operate]
status: adopted
version: 1.0.1
rule_ids: [R1, R2, R3, R4, R5, R6]
updated: 2026-12-14
reviewed: 2026-12-14
review_by: 2027-06-14
related: [BP-0003, BP-0011, BP-0002]
superseded_by: null
sources:
  - title: "Craft Anything — crates/setup/src/skill.md"
    url: https://github.com/storytold/craft-anything/blob/main/crates/setup/src/skill.md
    note: "The working-memory protocol: start or resume from the handoff, update the plan, record hypotheses and findings, and write the handoff at the end of every turn as if a stranger picks it up; behind rules 1 to 4."
  - title: "Craft Anything — crates/engine/src/tools/investigation_tools.rs (core_handoff_write)"
    url: https://github.com/storytold/craft-anything/blob/main/crates/engine/src/tools/investigation_tools.rs
    note: "The tool rewrites the note with where we are, what's next and traps to avoid, at the end of every turn; behind rule 2."
---

A turn ends and its context goes with it. The next turn, or another agent, starts from the conversation or from nothing, re-derives what was already known, retries a dead end, and hits the same trap. A long session that is compacted loses the next step first. The handoff is the cheapest thing an agent can leave and the first thing it forgets to write.

The note is a rewrite, not a diary. At the start of a turn the agent reads it and continues; at the end it replaces it with four parts — where things stand, the next step, the traps, and what is still unknown. Written for a stranger, it names the files, ids and commands instead of pointing at "the issue above". Reports are then built from recorded findings and evidence ids, not from chat text that no one can cite.

## Rules

1. **MUST** read the handoff note before the first analysis action of every turn, and continue from it instead of re-deriving the state.
2. **MUST** rewrite the handoff at the end of every turn, replacing the previous note, with four parts: where things stand, the next step, traps to avoid (dead ends, slow tools, misleading evidence), and what is still unknown.
3. **MUST** write it as if a stranger picks it up next: name the files, ids and commands, not "the issue above".
4. **MUST** build reports from recorded findings and their evidence ids, not from the chat transcript.
5. **SHOULD** keep the note in the project's own record (the issue, the run ledger or the working-memory file), so it survives a restart and the person can read it.
6. **SHOULD** state the next step as one action that can start immediately, not a topic.

## When to apply

Use it for any work that spans more than one turn, any session that may be compacted or resumed, and any run another agent can pick up. It is the turn-level companion to the agent-to-agent brief ([BP-0003](/multi-agent-systems/coordination-handoff/handoff-contracts/)) and the working-memory ledger ([BP-0011](/agent-engineering/context-memory/manage-short-term-memory/)): the ledger holds the plan and the decisions, the handoff says where to start and what to avoid right now.

It is not needed for a single-turn task. The trade-off is a rewrite at every turn boundary; keep the note short and structured, or it becomes a second transcript that nobody reads.

## Procedure

1. At the start of the turn, read the note. If there is none, write the brief and plan first.
2. Do the work, updating the plan and recording findings as they settle.
3. At the end of the turn, rewrite the note in four parts: state, next step, traps, unknowns.
4. Name the files, ids and commands the next turn needs.
5. Record each trap with why it is one, so it is not retried.
6. Keep the note where the project keeps its record, and make sure the person can read it.

## Examples

A handoff note that a stranger can act on:

```markdown
## Handoff

**State:** the auth middleware is extracted; tests pass except the cookie expiry case.

**Next:** make `test_cookie_expiry` pass by moving clock injection into `src/session.ts:88`.

**Traps:** `npm test` hangs on the watcher — use `npm test -- --run`.
The fixture at `test/fixtures/old.json` is stale and masks the failure.

**Unknown:** whether the client reads the cookie; no evidence yet (see unk_…).
```

A note that fails the stranger test, for contrast:

```text
Still working on the auth thing. See above. Next: keep going.
```

_Worked example: Craft Anything._ The shipped skill (`crates/setup/src/skill.md`) makes the handoff part of the working-memory protocol: start by showing the investigation and continuing from any handoff, record hypotheses and findings as the work proceeds, and at the end of every turn write the handoff as if a stranger picks it up. The `core_handoff_write` tool in `crates/engine/src/tools/investigation_tools.rs` says it plainly: rewrite the note with where we are, what's next and traps to avoid, at the end of every turn, so the next turn or agent resumes without re-deriving. The same skill says reports are built from recorded findings, never chat text.

## Anti-patterns

- A note that points at the conversation ("see above", "the issue from earlier").
- Appending every turn until the note is a transcript; rewrite instead.
- A next step that names a topic ("look at auth") rather than one action.
- Writing the handoff only when the session is about to end, so a crash loses the turn.
- Letting chat text stand in for findings, so the report cannot cite its evidence.

## Checklist

- [ ] The handoff is read before any analysis at the start of a turn
- [ ] The handoff is rewritten at the end of every turn with state, next step, traps and unknowns
- [ ] The note names files, ids and commands a stranger can use
- [ ] Reports cite recorded findings and evidence ids, not chat text
- [ ] The note lives in the project's record and survives a restart
- [ ] The next step is one immediately actionable action
