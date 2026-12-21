---
title: Keep a pitfalls log of mistakes and the rules that prevent them
description: Maintain one repository file of mistake, cost and rule, read it before the first change and append to it when a new mistake is worth not repeating.
id: BP-0173
domain: D.AGT.WF
type: guideline
roles: [implementer, orchestrator, reviewer]
stage: [build, operate]
status: adopted
version: 1.0.1
rule_ids: [R1, R2, R3, R4, R5, R6, R7]
updated: 2026-12-14
reviewed: 2026-12-14
review_by: 2027-06-14
related: [BP-0151, BP-0152, BP-0103]
superseded_by: null
sources:
  - title: "Craft Anything — docs/pitfalls.md"
    url: https://github.com/storytold/craft-anything/blob/main/docs/pitfalls.md
    note: "1,616 lines of mistake, cost and rule, grouped by area (git and pull requests, tests, building, design, agent tooling), with the read-before-first-change and append-on-a-new-mistake instruction at the top; behind every rule."
---

An agent works around a trap and carries on. The next agent, and the same agent tomorrow, pays the same cost again. The only trace of the first encounter is a transcript nobody re-reads, and the workaround looks like the correct way to work.

A pitfalls log is a standing file of rules learned the expensive way. Each entry says what happened, what it cost, and the rule that prevents it. It is read before the first change, so the rule arrives before the mistake rather than after it, and appended when a new mistake is worth not repeating. The friction tracker ([BP-0151](/agent-engineering/workflow/have-agents-file-the-friction-they-hit-then-work-it/)) handles work to be done; this file holds rules to be known at the moment of the change.

## Rules

1. **MUST** keep one pitfalls file in the repository, in plain words, with an entry for every mistake worth not repeating.
2. **MUST** write each entry as what happened, what it cost, and the rule that prevents it; the rule is the point of the entry.
3. **MUST** read the log before the first change in any session that will change the repository.
4. **MUST** append an entry when a new mistake is worth not repeating, in the same change or the one that follows.
5. **MUST NOT** record a session-only nit or a one-off; an entry that only that session could act on is noise.
6. **SHOULD** group entries by area (git and review, tests, building, tooling) and title each with the mistake, not the module.
7. **SHOULD** turn a repeated entry into a check (a lint, a test or a hook) and say in the entry when the rule is enforced by one.

## When to apply

Use it wherever agents change one repository repeatedly and the traps repeat with them: a coding fleet, a maintenance loop, a project whose build and tooling take unusual commands. It is most valuable where the mistake is cheap to make and expensive to notice — a push to the wrong branch, a shell construct that waits for input, a build cache shared between worktrees.

It does not replace the tracker: a ticket is work someone will do, while a log entry is a rule the next agent must follow before it touches anything. The trade-off is growth. A long log costs reading time at the start of every session, so a repeated entry should become a check ([BP-0103](/agent-engineering/workflow/amend-the-agent-environment-when-the-same-failure-repeats/)), and entries that share one rule should be merged.

## Procedure

1. Create the file with a one-line purpose and the two instructions at the top: read it before the first change, append when a new mistake is worth not repeating.
2. Group entries under area headings.
3. On a mistake, add an entry with the headline stating the mistake, a sentence or two on what happened and what it cost, and the rule as a short imperative list.
4. Read the log before your first change, and treat each entry as a constraint on the work, not as background reading.
5. When an entry recurs, add a check that enforces the rule and note the check in the entry.
6. Merge entries that share a rule, and keep an entry only while it adds something a check does not.

## Examples

An entry about a push that landed on the wrong branch:

```markdown
**A bare `git push` went to `main` after a branch switch.** The switch worked and the pull failed,
and the failure was read as "still on my branch"; the next push landed on `main`.
- Check `git branch --show-current` before every commit and push.
- Push by name (`git push origin <branch>`), never a bare `git push` after switching around.
```

An entry about a command that waits for a terminal:

```markdown
**A command waited for input until the run timed out.** `git stash show -p` opened a pager, and an
empty interpreter heredoc started an interactive session; both sat waiting for a terminal.
- Use `--no-pager` (or `GIT_PAGER=cat`) for commands that may page.
- Never feed an interpreter an empty script; write the script to a file and run the file.
```

_Worked example: Craft Anything._ `docs/pitfalls.md` runs to 1,616 lines, grouped under Git and pull requests, Tests, Building and running, Design, and Agent tooling. Its opening states the contract: it records mistakes made while building the project, what they cost, and the rule that prevents each one; read it before the first change, add to it when you make a new mistake worth not repeating, and keep entries short — what happened, then the rule. Entries inside the file include the wrong-branch push, an `&&` chain that merged a half-finished pull request, and a pager plus empty heredoc that hung a run.

## Anti-patterns

- The transcript as the only record of a hard-won lesson.
- A ticket with a symptom and no rule, so the next agent still makes the mistake.
- A rule with no account of the mistake that produced it, which reads as arbitrary and gets ignored.
- A log that is never read before work starts, so it is written but not used.
- Recording one-off confusion, which buries the real traps.

## Checklist

- [ ] One pitfalls file exists in the repository, in plain words
- [ ] Each entry states what happened, what it cost and the rule that prevents it
- [ ] The log is read before the first change of a session
- [ ] A new mistake worth not repeating gets an entry in the same change or the next
- [ ] Session-only nits are not recorded
- [ ] Entries are grouped by area and titled by the mistake
- [ ] A repeated entry becomes a check, and the entry says so
