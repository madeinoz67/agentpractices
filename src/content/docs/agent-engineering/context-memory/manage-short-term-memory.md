---
title: Manage short-term (working) memory
description: Treat the context window as a finite working memory — load just in time, keep task state in an external ledger, compact at milestones, and re-read rather than recall.
id: BP-0011
domain: D.AGT.CTX
type: guideline
roles: [any]
stage: [build, operate]
status: draft
version: 1.1.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10]
updated: 2026-12-08
reviewed: 2026-12-08
review_by: 2027-06-04
related: [BP-0002, BP-0010, BP-0012, BP-0013]
sources:
  - title: "Anthropic — Effective context engineering for AI agents"
    url: https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
    note: Frames the window as a finite budget loaded just in time, the case for compacting at task boundaries
  - title: "Claude Cookbook — Context engineering: memory, compaction, and tool clearing"
    url: https://platform.claude.com/cookbook/tool-use-context-engineering-context-engineering-tools
    note: Worked code for compaction and for clearing bulky tool results once their conclusion is recorded
  - title: "Context Language Models (arXiv 2609.37725)"
    url: https://arxiv.org/abs/2609.37725
    note: Treats context as an editable file and trains the edit policy, which is why a compaction policy is measured rather than assumed, behind rule 10
---
## Rules

1. **MUST** treat the context window as a limited budget. Load information when a step needs it (by path, query or ID), not up front "in case".
2. **MUST** keep task state in an external ledger (plan, task list, decisions, open questions, file paths touched), not only in the conversation.
3. **MUST** update the ledger at each milestone: after a step completes, a decision is made, or a plan changes.
4. **MUST** re-read a file, page or tool result before acting on it if it was loaded before a compaction or many turns ago. Do not act on recalled content.
5. **MUST** keep these through any compaction or summary: the goal and done-criteria, decisions and their reasons, open items, and the identifiers (paths, IDs, URLs) needed to reload detail.
6. **SHOULD** drop or summarise bulky tool output (long logs, full file dumps, search results) once its conclusion is recorded.
7. **SHOULD** send deep or noisy work (broad searches, large log analysis) to a sub-agent with its own context, and take back only its conclusions and references.
8. **SHOULD** record where each working fact came from (file and line, URL, command), so it can be re-checked instead of trusted.
9. **MAY** compact proactively at natural boundaries (end of a task unit) rather than waiting for the window to fill.
10. **MUST** measure the task success rate and the cost per completed task before and after a change to the compaction policy, and adopt the policy only on a measured gain. A policy that loses the goal, the decisions or the identifiers is rejected, whatever the cost gain.

## When to apply

Any task longer than a few turns, any task that reads large files or logs, and any session that may be compacted, resumed, or handed to another agent.

## Procedure

1. **Start a ledger** (a file such as `progress.md`, or the harness's task list) with goal, done-criteria and the unit list.
2. **Work one unit at a time.** Load only what the unit needs.
3. **At each milestone**, write to the ledger: what was done, the evidence, decisions, and what is next.
4. **Before compaction or handoff**, make sure the ledger alone is enough to resume.
5. **After compaction or resume**, read the ledger first and reload detail by reference.

```markdown
# Ledger — add --json to parts CLI
Goal: every data command supports --json (BP-0001). Done when: tests pass, jq parses output.
- [x] U1 schema — schema/list.json; fixture validates (bun test schema)
- [ ] U2 list --json — next
Decisions: field names snake_case (matches API). Open: does `show` include stock history?
Touched: cmd/list.go, schema/list.json
```

## Examples

A long log, reduced to its conclusion before the next step:

```text
$ bun test 2>&1 | tail -3
 214 pass
 0 fail
```

Keep the command and the three lines; drop the other 211.

Before acting on something loaded earlier, reload it:

```text
[after compaction]
Agent: re-read cmd/list.go:40-70 before editing (rule 4), rather than trusting the earlier read.
```

A sub-agent returns conclusions and references, not its transcript:

```yaml
conclusion: the 500 comes from a nil map write in handler.go:88
evidence: ["bun test handler.test.ts → fails at 88"]
references: [handler.go:88, handler.test.ts:31]
```

## Anti-patterns

- Reading the whole repository or every log at the start.
- Relying on "I saw that earlier" after the window has been compacted.
- A summary that keeps the narrative but drops the file paths and decisions.
- Letting a sub-agent return its full trace instead of conclusions.
- Keeping the only copy of the plan in the conversation.
- Changing the compaction policy on intuition, with no measurement of task success or cost before and after.

## Checklist

- [ ] Ledger exists and is current
- [ ] Context loaded by reference, just in time
- [ ] Bulky output summarised once used
- [ ] Facts re-read after compaction before acting
- [ ] A change to the compaction policy is measured on task success and cost per completed task

