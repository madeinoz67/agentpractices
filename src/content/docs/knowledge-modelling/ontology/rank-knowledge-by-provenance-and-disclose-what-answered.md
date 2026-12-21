---
title: Rank knowledge by provenance and disclose what answered
description: Record where each fact came from, resolve conflicts by authority rather than recency, cite what answered, and curate the metadata agents retrieve.
id: BP-0143
domain: D.KNO.ONT
type: guideline
roles: [planner, implementer, reviewer]
stage: [plan, build, operate]
status: draft
version: 2.0.0
rule_ids: [R1, R2, R3, R4, R5]
updated: 2026-12-01
reviewed: 2026-12-01
review_by: 2027-12-01
related: [BP-0031, BP-0118, BP-0028]
superseded_by: null
sources:
  - title: Databricks — Genie ontology
    url: https://docs.databricks.com/aws/en/genie/genie-ontology
    note: Each snippet carries an authority score based on where it came from, how often it is used and how fresh it is (rules 1 and 5)
  - title: Databricks — Conversation API
    url: https://docs.databricks.com/aws/en/genie-agents/conversation-api
    note: An incomplete or untested agent returns incorrect results even when the integration is correct, which makes curated metadata and examples a first-order lever (rule 4)
---

An agent answers from a mixture of curated definitions, extracted text and its own inference, and the reader cannot tell which. Conflicting evidence is resolved by whichever source ranked higher in a search, and the metadata and examples that decide accuracy are nobody's artefact.

Provenance is what turns retrieval into evidence: where a fact came from, which source won a conflict, and what the answer actually used.

## Rules

1. **MUST** record where each fact or snippet came from, and store an authority level that weights provenance above usage and freshness.
2. **MUST** resolve conflicting evidence by authority, with curated or certified sources above extracted or inferred ones, rather than by recency or similarity.
3. **MUST** cite the sources an answer used, and name the conflicting source when authority resolved a disagreement.
4. **MUST** treat the metadata and examples an agent retrieves as first-order accuracy inputs, curated and tested like code.
5. **SHOULD** recompute authority when provenance, usage or freshness changes, and let consumers filter by it.

## When to apply

- An agent answers from curated and extracted sources at once
- Two sources disagree
- Metadata or examples drive retrieval quality
- A reader must judge whether to trust an answer

## Procedure

1. Record the origin of every fact or snippet, and store an authority level for it.
2. Resolve conflicts by authority, with curated and certified sources above extracted and inferred ones.
3. Cite the sources used, and name the conflicting source when authority decided.
4. Curate and test the metadata and examples the agent retrieves, like code.
5. Recompute authority when provenance, usage or freshness changes, and let consumers filter by it.

## Examples

A product question can be answered from a certified policy document or from an inferred summary derived from it. Both are retrieved; the policy wins the conflict and the summary is cited as the conflicting source.

A retrieval example is edited to include the term customers actually use. The evaluation set shows the miss rate fall, so the example is reviewed and versioned like code.

## Anti-patterns

- Ranking by similarity alone when a curated source exists.
- An answer with no citation.
- Examples and descriptions nobody owns.
- Treating freshness as authority, so a recent wrong source wins.

## Checklist

- [ ] Every fact or snippet records its origin
- [ ] An authority level is stored and used
- [ ] Conflicts resolve by curated over inferred
- [ ] Answers cite sources and name conflicts
- [ ] Metadata and examples are curated and tested
