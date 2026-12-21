---
title: Keep an unknowns register with the probes that would settle it
description: Record open questions with severity and the probes that would settle them, close them only with evidence, and treat absence as bounded by the search.
id: BP-0167
domain: D.AGT.CTX
type: guideline
roles: [researcher, implementer, orchestrator]
stage: [build, verify]
status: adopted
version: 1.0.1
rule_ids: [R1, R2, R3, R4, R5, R6, R7]
updated: 2026-12-14
reviewed: 2026-12-14
review_by: 2027-06-14
related: [BP-0052, BP-0011, BP-0161, BP-0163]
superseded_by: null
sources:
  - title: "Craft Anything — crates/evidence/src/unknown.rs (Unknown)"
    url: https://github.com/storytold/craft-anything/blob/main/crates/evidence/src/unknown.rs
    note: "The entry carries question, severity, probes, evidence for and against, status and resolution, and an update must name the revision it is based on; behind rules 1, 3, 4 and 7."
  - title: "Craft Anything — crates/engine/src/tools/session_tools.rs (core_unknown_add, core_unknown_edit)"
    url: https://github.com/storytold/craft-anything/blob/main/crates/engine/src/tools/session_tools.rs
    note: "The two tools that open and close an entry; behind rules 1 and 3."
  - title: "Craft Anything — crates/ai/src/rebuild/brief.rs"
    url: https://github.com/storytold/craft-anything/blob/main/crates/ai/src/rebuild/brief.rs
    note: "The brief asks for the question, the probes that would settle it and how much it matters, and says missing evidence is never proof; behind rules 1 and 2."
  - title: "Craft Anything — crates/setup/src/skill.md"
    url: https://github.com/storytold/craft-anything/blob/main/crates/setup/src/skill.md
    note: "Absence is not proof: state the search boundary and the coverage the tool reported; and predict before verifying; behind rules 2 and 6."
---

An agent hits a gap and moves on. The gap goes into prose — "I could not find the check" — or it is guessed at and never revisited. Worse, absence is treated as proof: a search that found nothing becomes "the value is not there", although it covered one file or one page of results. The run ends looking settled, with the gaps unmarked.

The register keeps each open question as an entry with what would settle it. Severity says which questions can block the result; the probes give the next agent a way to answer instead of re-deriving the question. Closing requires evidence, not a change of mood: a resolution and the ids that support it, or an explicit decision about what was done instead. The search boundary travels with the entry, so "not found" is recorded as "not found in this scope".

## Rules

1. **MUST** record every question that matters and the evidence does not answer as an entry with the question, its severity, and the probes that would settle it.
2. **MUST NOT** treat a search that found nothing as proof of absence; record the search boundary and the coverage the tool reported, and keep the question open.
3. **MUST** close an entry only with evidence: a resolution plus the evidence ids that settle it, or a recorded decision and what was done instead (an estimate, a placeholder, a question for the person).
4. **MUST** version each entry with optimistic concurrency, so an update based on a stale revision is refused instead of overwriting a newer one.
5. **SHOULD** make unresolved high-severity entries block "done", and list them in the report's open-questions section.
6. **SHOULD** predict before verifying: write what a probe is expected to show before running it, and update the entry when the result disagrees instead of explaining the result away.
7. **SHOULD** link evidence for and against each entry as it arrives, so the entry carries its own case.

## When to apply

Use it in any work that outlives one turn or one agent: an investigation, an unattended build loop, a migration, a research sweep. It is the register behind the acceptance rule that open unknowns block "done" ([BP-0161](/agent-engineering/workflow/decide-done-with-a-controller-run-acceptance-predicate/)) and the working-memory ledger that holds open questions ([BP-0011](/agent-engineering/context-memory/manage-short-term-memory/)). The permission to answer "I don't know" ([BP-0052](/agent-engineering/workflow/prevent-and-catch-hallucinations/)) is what makes the register possible.

It is not for a question that one cheap probe answers immediately; answer it and record the evidence. The trade-off is noise: a register full of low-severity entries stops being read. Use severity, and keep the probes concrete enough that the next agent can run one.

## Procedure

1. Open an entry when the evidence leaves a question that matters, with the question, its severity and at least one probe.
2. Record the search boundary when the entry comes from something not found: what was searched, how much of it, and what was not examined.
3. Before running a probe, write the expected result; after it, link the evidence for and against and update the entry.
4. Close the entry with a resolution and its evidence ids, or with a recorded decision and what was done instead.
5. Refuse an update based on a stale revision; re-read the entry and retry.
6. Carry unresolved high-severity entries into the run report and block "done" on them.

## Examples

An open entry with the probes that would settle it:

```json
{
  "id": "unk_…",
  "question": "Does the loader verify the signature before mapping the image?",
  "severity": "high",
  "probes": ["cross-reference VerifySignature callers", "run the loader with a tampered header"],
  "status": "open",
  "evidence_for": [],
  "evidence_against": []
}
```

A closure that cites its evidence:

```text
status: resolved
resolution: the loader calls VerifySignature before Map, at 0x4012a0
evidence_ids: [ev_9f3c…, ev_a17b…]
```

An absence that carries its boundary rather than becoming a proof:

```text
Searched all 1,204 bytes of .rdata (coverage: complete) for "api_key": none found.
Not examined: compressed resources. The question stays open for that scope.
```

_Worked example: Craft Anything._ The `Unknown` record in `crates/evidence/src/unknown.rs` carries the question, a severity, a domain, the probes that would settle it, evidence for and against, a status and a resolution. Its id is `unk_` plus 16 hex digits derived from the first revision's question and domain, and every update names the revision it is based on, so a stale write is refused. `core_unknown_add` and `core_unknown_edit` in `crates/engine/src/tools/session_tools.rs` open and close entries. The brief in `crates/ai/src/rebuild/brief.rs` asks for the probes and the severity and states that missing evidence is never proof. The shipped skill adds "state the search boundary and the coverage" and "predict, then verify".

## Anti-patterns

- Recording "not found" as a finding, with no statement of what was searched.
- Closing an entry because time ran out, without a resolution or a recorded decision.
- Overwriting a newer entry with an update based on an old revision.
- Hiding an estimate or a placeholder in prose instead of recording it on the entry.
- Keeping a register so full of low-severity entries that nobody reads the high ones.

## Checklist

- [ ] Every open question that matters has an entry with a severity and probes
- [ ] A failed search records its boundary and coverage, and does not close the question
- [ ] An entry closes only with evidence ids or a recorded decision
- [ ] Updates use the current revision and a stale update is refused
- [ ] Unresolved high-severity entries block done and appear in the report
- [ ] A probe is predicted before it runs, and evidence is linked as it arrives
