---
title: Keep a linked memory map beside search
description: Keep a linked map of memory pages, smaller than the source, beside search, and measure whether it pays.
id: BP-0160
domain: D.AGT.CTX
type: guideline
roles: [orchestrator, implementer]
stage: [operate]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5, R6]
updated: 2026-12-08
reviewed: 2026-12-08
review_by: 2027-06-08
related: [BP-0031, BP-0028, BP-0012, BP-0011, BP-0010, BP-0039]
superseded_by: null
sources:
  - title: Anthropic — The components of agent memory
    url: https://www.anthropic.com/research/components-of-agent-memory
    note: Measures search plus a wiki at 61% of criteria against 53% for search alone, about 20,000 tokens saved per question over 128 sessions, and the failure where the wiki grew larger than its 350,000-file source; behind rules 1, 3, 4 and 6.
---

Search answers a question the agent already knows how to ask. It does not show what the store knows, which subjects exist, or how one finding relates to another. A growing memory store therefore costs the agent a search per question and gives nothing back between questions.

A linked memory map is a wiki: one page per subject, pages linked to related pages, and an index that names what exists. The agent reads the index, follows a link, and arrives at the page it needs. Anthropic measured 61% of criteria met with search plus a wiki against 53% with search alone, and about 20,000 tokens saved per question. The map has its own failure mode. Built with no size limit, one grew larger than the 350,000-file corpus it described and abstracted nothing, a map as large as the territory it maps.

## Rules

1. **MUST** keep the map smaller than the material it summarises. A map as large as its source has abstracted nothing.
2. **MUST** give each page one subject, and one writer as [BP-0012](/agent-engineering/context-memory/manage-long-term-memory/) requires for every memory record.
3. **SHOULD** link pages to related pages, and keep an index page that names what exists.
4. **SHOULD** keep search beside the map: the map routes, search finds the detail.
5. **MUST** repair dead links and merge duplicate pages on a schedule.
6. **SHOULD** measure the map by criteria met and tokens per question against search alone, and remove it if it does not pay.

## When to apply

Use it when a memory store has grown past the point where the agent can hold its shape: hundreds of notes, several subjects, work that resumes across sessions. It pays most where questions cross subjects or need several documents combined, because the map supplies the route that a passage search cannot.

Apply it where memory is already organised into notes or files that can be linked. It is not a substitute for search, and it is not needed for a store small enough to read.

Do not build it for a corpus that a typed graph serves better. When the questions are about relationships ("what depends on X", "who owns what"), [BP-0031](/knowledge-modelling/knowledge-graphs/build-agent-knowledge-graphs/) is the representation; a map is for navigation, not for queries over typed relationships.

## Procedure

1. Define the subjects a page can be about, and how a page is named. One page, one subject.
2. Generate or write a first page set, each with a single writer. Keep exact facts verbatim with their citation, as BP-0012 requires.
3. Write an index page: every subject, one line each, linked.
4. Link related pages, and keep search available over the underlying material.
5. Check the size: the map must stay smaller than the source. When it approaches the source, move detail down and leave links.
6. Run the maintenance pass (repair dead links, merge duplicates) on the same cadence as memory consolidation ([BP-0159](/agent-engineering/context-memory/consolidate-memory-offline-from-the-transcripts/)).
7. Measure on a set of representative questions: criteria met and tokens per question, with the map and with search alone. Keep the map only if it pays.

## Examples

An index page that names what exists, with one line per subject:

```markdown
# Memory index

- [Deployment](deployment.md) — how this service ships, rollback, environments
- [Contract terms](contracts.md) — exact terms, quoted from the signed documents
- [Incident 2026-11](incidents/2026-11.md) — what broke, what fixed it
```

A page whose size is checked against what it summarises:

```sh
map=$(cat memory/index.md memory/*.md | wc -c)
src=$(cat corpus/*.md | wc -c)
echo "map $map bytes, source $src bytes, ratio $((100 * map / src))%"
# a map approaching 100% has stopped abstracting
```

The measurement that decides whether the map stays:

```text
questions 25 | search alone: 53% criteria, 31k tokens/question
             | search + map: 61% criteria, 11k tokens/question
```

## Anti-patterns

- A map that mirrors the source file by file, so it is as large as what it maps.
- One shared page several agents write at once, which loses facts to overwrites.
- A map with no index, so the agent has to search the map as well as the corpus.
- Replacing search with the map, when the detail needed for the answer is below it.
- Counting pages as progress, rather than criteria met and tokens per question.
- Building the map once and never repairing its dead links or merging its duplicates.

## Checklist

- [ ] The map is smaller than the material it summarises
- [ ] Each page has one subject and one writer
- [ ] Pages are linked, and an index names every subject
- [ ] Search remains available beside the map
- [ ] Dead links are repaired and duplicate pages merged on a schedule
- [ ] The map is measured against search alone, and removed if it does not pay
