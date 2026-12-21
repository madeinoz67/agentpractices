---
title: Keep an evidence ledger and label every claim's confidence
description: Give every finding a content-derived evidence id and a confidence class, and treat a claim with no id as a hypothesis.
id: BP-0166
domain: D.AGT.CTX
type: guideline
roles: [researcher, implementer, orchestrator]
stage: [build, verify]
status: adopted
version: 1.0.1
rule_ids: [R1, R2, R3, R4, R5, R6]
updated: 2026-12-14
reviewed: 2026-12-14
review_by: 2027-06-14
related: [BP-0059, BP-0052, BP-0118, BP-0161]
superseded_by: null
sources:
  - title: "Craft Anything — crates/evidence/src/lib.rs (Evidence, Confidence, Authority, Coverage)"
    url: https://github.com/storytold/craft-anything/blob/main/crates/evidence/src/lib.rs
    note: "The evidence record with its confidence class, authority, coverage and limitations, and its content-derived id; behind rules 1, 2 and 3."
  - title: "Craft Anything — crates/evidence/src/canonical.rs"
    url: https://github.com/storytold/craft-anything/blob/main/crates/evidence/src/canonical.rs
    note: "Canonical JSON and SHA-256, the mechanism that makes an id stable across runs; behind rule 1."
  - title: "Craft Anything — crates/setup/src/skill.md"
    url: https://github.com/storytold/craft-anything/blob/main/crates/setup/src/skill.md
    note: "Observe, derive and infer and say which; cite evidence ids for every claim; a claim with no id is a hypothesis; summary first, then page; behind rules 2, 4 and 5."
---

An agent's findings live in its context and its prose. When it reports, the reader cannot tell which statements came from the bytes, which were computed from them, and which were guessed. A claim cannot be re-checked because there is nothing to check it against; a long result is pasted whole or lost; and the next turn re-runs a call that already succeeded because the result exists only as text.

An evidence ledger turns each finding into a record with a stable identity. The id is derived from the record's content, so the same evidence keeps the same name across runs and a citation resolves later. The confidence class says how the claim was reached, and the coverage and limitations say what the evidence does and does not cover. A report then cites ids, and anything without one is visibly a hypothesis rather than a fact.

## Rules

1. **MUST** store each piece of evidence as a record with a stable id derived from its content (operation, inputs and result), so the same evidence keeps the same id and a re-run does not create a duplicate.
2. **MUST** give every record a confidence class — observed (read directly), derived (computed from observations) or inferred (judgement) — and never record a claim at a higher class than its evidence.
3. **MUST** record what the evidence covers and what it does not: the authority behind it, the coverage the tool reported, and its limitations, not only the result.
4. **MUST** cite the evidence id for every claim that matters; a claim with no id is a hypothesis and is labelled as one.
5. **SHOULD** return large results as a short summary plus the id, and page the detail by id on request, so the agent does not hold the whole result in its context.
6. **SHOULD** keep the ledger append-only, so findings reference existing ids and a correction adds a record that supersedes the old one instead of erasing it.

## When to apply

Use it for any investigation or long run whose result a person or another agent will act on: reading a codebase or a shipped artefact, a research sweep, a migration judged by findings. It is the mechanism behind the proof-before-claims rule ([BP-0059](/agent-engineering/workflow/validate-with-proof-not-claims/)) and the general duty to cite a source for a factual claim ([BP-0052](/agent-engineering/workflow/prevent-and-catch-hallucinations/)). Where the evidence is stored in a data model rather than an agent's working memory, keep the value and its provenance in one shape ([BP-0118](/knowledge-modelling/semantics-metadata/model-an-ai-derived-value-with-its-provenance-in-one-shape/)).

It is not needed for a one-line answer that cites a single `file:line`, and it is not a chat log: the ledger holds evidence, not the conversation. The trade-off is cost — recording is another action per finding. Keep ids content-derived and cheap to compute, and return a summary by default so the ledger does not become a second context window.

## Procedure

1. Choose the record's fields: operation, inputs, result, confidence, authority, coverage, limitations and the ids of any evidence it was derived from.
2. Derive the id from the record's canonical form, excluding display-only fields such as a summary, so equal evidence has an equal id.
3. Store the record and return the id with a short summary.
4. Record each finding with a statement, its evidence ids and its confidence class; refuse a finding with no id.
5. Label claims that have no evidence id as hypotheses, and keep them separate from findings.
6. Page a large result by id when the detail is needed, rather than re-running the call.

## Examples

An evidence record with the fields that make a claim re-checkable:

```json
{
  "id": "ev_<sha256 of the record's canonical JSON>",
  "operation": "read-file",
  "input": { "path": "src/auth.ts", "offset": 0, "limit": 200 },
  "confidence": "observed",
  "authority": "original-files",
  "coverage": { "status": "partial", "examined": 200, "total": 940 },
  "limitations": ["only the first 200 lines were read"]
}
```

A report section that separates evidence from hypothesis:

```text
Finding: the session cookie is set with SameSite=Lax (ev_9f3c…, observed)
Hypothesis: the client never sends the cookie cross-site (no evidence id — not yet tested)
```

_Worked example: Craft Anything._ The `Evidence` record in `crates/evidence/src/lib.rs` carries `confidence` (`Observed`, `Derived`, `Inferred`), `authority` (the shipped files, a run we controlled, an earlier record, an outside service, or reasoning), `coverage`, `limitations` and links to the records it was derived from. Its id is `ev_` plus the SHA-256 of the canonical JSON of every field except the display-only summary (`crates/evidence/src/canonical.rs`). The shipped skill (`crates/setup/src/skill.md`) tells the agent to say whether a fact is observed, derived or inferred, to cite an id for every claim, and to treat a claim with no id as a hypothesis. Large results come back as a summary plus an id and are paged by offset.

## Anti-patterns

- Pasting a long result into the context instead of keeping its id and summary.
- Reporting a claim as verified when it has no evidence id behind it.
- Editing an evidence record in place, so a citation silently changes meaning; add a superseding record instead.
- Labelling a guess as observed because it came from the tool's output rather than from a person.
- Re-running an identical call because the first result was never given an id.

## Checklist

- [ ] Every piece of evidence is a record with a content-derived id
- [ ] Every record carries a confidence class, and no claim is ranked above its evidence
- [ ] Coverage, authority and limitations are recorded, not only the result
- [ ] Every claim cites an id, and a claim without one is labelled a hypothesis
- [ ] Large results are returned as a summary plus an id and paged on request
- [ ] The ledger is append-only; corrections supersede rather than overwrite
