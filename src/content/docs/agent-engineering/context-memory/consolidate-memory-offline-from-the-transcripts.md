---
title: Consolidate memory offline from the transcripts
description: Run a scheduled pass over session transcripts that corrects memory notes against the transcript, merges duplicates and rebuilds the index.
id: BP-0159
domain: D.AGT.CTX
type: guideline
roles: [orchestrator, implementer]
stage: [operate]
status: draft
version: 1.0.1
rule_ids: [R1, R2, R3, R4, R5, R6, R7]
updated: 2026-12-08
reviewed: 2026-12-08
review_by: 2027-06-08
related: [BP-0012, BP-0011, BP-0083, BP-0039, BP-0157, BP-0103]
superseded_by: null
sources:
  - title: Anthropic — The components of agent memory
    url: https://www.anthropic.com/research/components-of-agent-memory
    note: Reports a wrong note corrected against the transcript that changed the run's outcome, a wiki built over 128 sessions that raised a 25-question score from 13% to 48% of criteria, and a second pass that repaired nine dead links; behind rules 1 to 5.
  - title: Anthropic Cookbook — Dreaming with a dynamic workflow
    url: https://platform.claude.com/cookbook/managed-agents-cma-dreaming-with-a-dynamic-workflow
    note: A runnable implementation of the consolidation pass as a dynamic workflow, the reference named in Examples.
  - title: Anthropic quickstarts — Managed agents knowledge wiki
    url: https://github.com/anthropics/claude-quickstarts/tree/main/managed-agents/knowledge-wiki
    note: A worked example of the linked representation the pass maintains, which rule 5's index and links describe.
---

A memory note is written while the agent is working, and at that moment it is a guess. The agent cannot yet tell which detail will matter, cannot check the note against what actually happened, and cannot see what the next session will need. A note that is wrong from the start, or that drifts as the environment changes, is read and trusted in a later session with the authority of something already decided.

The fix is to treat memory as something maintained rather than something only written. A consolidation pass runs on idle compute, outside the task loop, reads the session transcripts, and checks the notes against them. The transcript is the ground truth; the note is a claim. Anthropic reports a run where a note put a landmark on the wrong side of the map, the agent acted on it, failed, and wrote a second wrong note to explain the failure. Re-checking the note against the transcript caught the error and the run succeeded. Across 128 wiki-building sessions the same approach lifted a 25-question score from 13% to 48% of criteria.

## Rules

1. **MUST** run a memory consolidation pass on a schedule, outside the task loop, over the session logs and transcripts.
2. **MUST** check each memory note against the transcript or source it came from, and correct or delete a note that disagrees. The transcript is the ground truth; the note is a claim.
3. **MUST** record on each entry how it was validated: which transcript, which test, which correction. Do not record only what the entry says.
4. **MUST NOT** rewrite or delete a note that has no source to check it against. Mark it unverified instead.
5. **SHOULD** use the pass to merge duplicates, repair dead links, add an index page, and promote only stable facts to the preloaded layer.
6. **SHOULD** keep each pass bounded to a set of sessions, and record what changed, so the pass itself can be reviewed.
7. **SHOULD** focus the pass on notes that are likely to change or are often read, rather than re-checking the whole store on every run.

## When to apply

Use it for any agent that keeps memory across sessions: a coding agent with a project memory folder, an assistant with notes about a person, a research agent with a growing corpus of findings. It matters most where sessions are long, the environment changes between them, or a core note is injected into every session, because an error in that note is repeated every time.

Apply it when memory already exists but has never been reviewed, and when a later session acts on a note nobody can trace. It is the maintenance half of [BP-0012](/agent-engineering/context-memory/manage-long-term-memory/); it is not a substitute for writing good notes in the first place.

Do not run it inside the task loop. A pass that competes with the work steals attention from it, which is the problem the pass exists to solve.

## Procedure

1. Name the inputs: which transcripts, logs or source records a note can be checked against, and where they are kept.
2. Write the pass as a job with a schedule and a session budget. It reads a set of sessions and their notes.
3. For each note, find its source and compare. Record one of three outcomes: confirmed, corrected, or unverified because no source was found.
4. Apply corrections with the evidence attached, and never delete a note whose source is missing; mark it instead.
5. Merge duplicates, repair links to pages that do not exist, and add or refresh the index.
6. Promote only stable, confirmed facts to the layer that is injected into every session, and leave links to the detail below it.
7. Write a run record: notes read, corrected, marked unverified, merged, promoted. Review the record on a cadence.
8. Start with the notes that change most or are read most, and widen the pass only when it keeps up.

## Examples

A consolidation job with a bounded scope and a reviewable result:

```yaml
consolidation:
  schedule: "0 3 * * *"        # idle time, not the task loop
  inputs:
    transcripts: sessions/*.jsonl
    notes: memory/
  budget:
    sessions_per_run: 40
  outcomes: [confirmed, corrected, unverified]
  promote:
    to: memory/core.md
    only_confirmed: true
    max_lines: 200
```

A note before and after the pass, with the evidence that changed it:

```text
before: "PokéCenter is on the east side of Mt Moon. Mt Moon DONE."
after:  "PokéCenter is on the WEST side of Mt Moon (session 2026-11-04, steps 9980-10010:
         exited west, fell off the ledge, landed on Route 4)."
```

A run record that makes the pass itself reviewable:

```text
pass 2026-12-08: 118 notes read | confirmed 96 | corrected 7 | unverified 15 | merged 4 | links repaired 9 | promoted 2
```

_Runnable references._ Anthropic's cookbook builds the pass as a dynamic workflow, and the managed-agents quickstart shows the knowledge wiki that the pass maintains. Use them as a starting point, not a fixed design: the pass has to match your transcripts, your notes and your budget.

- [Dreaming with a dynamic workflow](https://platform.claude.com/cookbook/managed-agents-cma-dreaming-with-a-dynamic-workflow)
- [Knowledge wiki quickstart](https://github.com/anthropics/claude-quickstarts/tree/main/managed-agents/knowledge-wiki)

## Anti-patterns

- Reviewing memory during the task, which takes attention from the work and still cannot see the whole session.
- Trusting the note because it is already written; the note is the claim, not the evidence.
- Rewriting or deleting a note with no source to check it against, which loses information and hides the uncertainty.
- Re-checking the entire store on every run, so the pass costs more than it saves and is soon turned off.
- Letting the pass add notes freely, so consolidation becomes another writer of unverified claims.
- Promoting a note to the preloaded layer before it is confirmed, so one error is repeated in every session.
- No run record, so nobody can tell whether the pass is working.

## Checklist

- [ ] The pass runs on a schedule, outside the task loop, over transcripts and logs
- [ ] Every note is checked against its transcript or source, and corrected or deleted when they disagree
- [ ] Each entry records how it was validated, not only what it says
- [ ] A note with no source is marked unverified, never rewritten or deleted
- [ ] The pass merges duplicates, repairs dead links, refreshes the index and promotes only stable facts
- [ ] Each pass is bounded to a set of sessions and leaves a run record
- [ ] The pass focuses on volatile or frequently read notes
