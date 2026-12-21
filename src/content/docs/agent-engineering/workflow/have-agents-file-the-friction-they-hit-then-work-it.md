---
title: Have agents file the friction they hit, then work it
description: Give agents one place to file reproducible friction after every ship loop, with priority and a decision marker, and have agents work it highest priority first.
id: BP-0151
domain: D.AGT.WF
type: pattern
roles: [implementer, orchestrator, reviewer]
stage: [build, operate]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9]
updated: 2026-12-03
reviewed: 2026-12-03
review_by: 2027-06-03
related: [BP-0103, BP-0105, BP-0099]
superseded_by: null
sources:
  - title: Closing the Agentic Loop — Kent C. Dodds (AI Engineer Code Summit, 2026)
    url: https://www.youtube.com/watch?v=Zo4hSRXD1Ww
    note: "The friction loop as run in practice: every pull request files what slowed it down, another agent fixes it highest priority first, and a repeated review comment becomes a static check; behind rules 2, 6 and 7."
  - title: kcd-skills — friction-log skill
    url: https://github.com/kentcdodds/kcd-skills/tree/main/skills/friction-log
    note: "A working implementation of the filing bar and the fields an item carries, including what it cost and what was already investigated; behind rules 3, 4 and 8."
---

An agent meets a broken harness, a type that lies about its contract, a test that fails at random, or a document that disagrees with the code. It works around the problem and carries on, because its task is the pull request and the papercut is not the task. Nothing records that the workaround happened. The next agent meets the same papercut, works around it the same way, and the cost is paid again with no one to invoice.

This is the blind area of agent-run work. A person doing the same task would mention the broken harness in the standup, because they are in the room. An agent is not in the room, and it has been told not to interrupt with things outside its task. The friction is real, reproducible, and invisible to the people who could rank it.

The pattern closes that gap: a place to file, a bar for what is worth filing, a priority so the work can be ordered, and agents on the other side who fix it.

## Rules

1. **MUST** give agents one place to file friction: a durable, recurring pain with a reproducible gap in the harness, the types, the tests or the docs, recorded in the project's tracker.
2. **MUST** require every ship loop to file what slowed it down before the change is reported finished.
3. **MUST** write each item so the next agent could act on it without the filing session: what happened, what was wanted, how to reproduce, what it cost, what was already checked, and the relevant files.
4. **MUST** search open friction items first and comment on a match rather than opening a duplicate.
5. **MUST** give each item a priority, and a decision marker when the fix needs a judgement call that belongs to a person.
6. **MUST** have agents work friction highest priority first, and leave decision-marked items for the human.
7. **MUST** turn a friction item that names a repeatable rule violation into a static check, such as a lint, a type or a test, and close the item when the check lands.
8. **MUST NOT** file one-off confusion or session-only nits; an item only that session could act on is noise.
9. **SHOULD** sweep open friction on a schedule with an agent, closing what is already fixed or no longer valid.

## When to apply

Use it whenever agents do repeated work in one repository: a coding fleet, a triage loop, a support desk, a content pipeline. The signal that you need it is a reviewer comment you have made before, or a workaround you would not have known about unless you read the agent's reasoning.

It pays most where the person who owns the work streams does not do the work. In that setting, the friction log is the only channel through which the day-to-day cost of the toolchain reaches the person who can fix it.

Do not use it as a second issue tracker for feature requests. Friction is about the machinery of doing the work, not about what the product should do next. And do not let it become a diary: an item that no future agent could act on is not friction, it is a note.

## Procedure

1. Create an issue form or template with the required fields from rule 3, and a `friction` label.
2. Put the filing step in the ship loop's definition of done, so a change is not finished until the leftovers are filed.
3. Add the search-first step to the same instructions, so the agent comments on an existing item rather than opening a near-duplicate.
4. Define the priority scheme and the decision marker. A plain `P0` to `P3` plus `needs-decision` is enough to start.
5. Point an agent at the open items on a schedule, highest priority first, leaving decision-marked items alone.
6. When an item names a rule that could be checked, write the check and close the item on the check landing ([BP-0105](/software-engineering/code-quality-comments/enforce-codebase-invariants-in-the-compiler-and-ci-not-in/)).
7. Review the queue on a cadence for items that are stale, fixed, or no longer worth doing.

## Examples

An item that the next agent can act on without the session:

```markdown
**What happened** — `bun run verify` passed locally but failed in CI on the
`versions` step. The local run used a cached `catalog.json` from a previous build.

**What I wanted** — a local verify that matches CI.

**How to reproduce** — run `bun run verify` twice; the second run reads the cache
written by the first.

**What it cost** — about 25 minutes, including one wasted push.

**Already checked** — not a flake; it reproduces on a clean clone with a warm cache.

**Files** — `scripts/version-guard.ts`, `package.json`
```

The loop in practice: after the pull request merged, the agent files the item; the next sweep picks it up, and the fix is a `--no-cache` flag in the local script.

An item that turns into a check: three separate agents report that an export may be unused but the linter does not catch it. The fourth filing is not another issue; the queue item becomes a lint rule, and the rule is what closes it.

## Anti-patterns

- Filing friction in a chat channel, where it scrolls away and no agent can search it.
- A filing step that exists on paper and not in the ship loop, so items appear only when someone remembers.
- Items with no reproduction steps, which are the same as a complaint.
- Every item marked high priority, which is the same as no priority.
- An agent fixing a decision-marked item because the fix looked obvious.
- Sweeping the queue by closing items without fixing or checking them.
- Filing the same item from four sessions instead of searching first and commenting.

## Checklist

- [ ] There is one place agents file friction, and it is searchable
- [ ] The ship loop files leftovers before it reports a change finished
- [ ] Each item carries what happened, what was wanted, how to reproduce, the cost, what was checked, and the files
- [ ] Agents search open items before filing
- [ ] Each item has a priority, and a decision marker where a person must call it
- [ ] Agents work highest priority first and leave decision-marked items alone
- [ ] Repeatable rule violations become static checks, and the check closes the item
- [ ] One-off confusion and session nits are not filed
- [ ] The queue is swept on a schedule and stale items are closed
