---
title: Use hooks for deterministic control, not as the only guardrail
description: Use hooks where something must happen on an event every time (format, test, log, notify, block), keep hard allow/deny in the permission system, back hooks that block changes to a path with a result check that CI decides, and review hooks from projects and plugins like code before trusting them.
id: BP-0021
domain: D.AGT.TOOL
type: guideline
roles: [any, orchestrator]
stage: [plan, build, verify, operate]
status: draft
version: 1.2.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16]
updated: 2027-01-01
reviewed: 2027-01-01
review_by: 2027-12-31
related: [BP-0020, BP-0019, BP-0016, BP-0005, BP-0013, BP-0075, BP-0163, BP-0193]
sources:
  - title: "Claude Code docs — Hooks reference"
    url: https://code.claude.com/docs/en/hooks
    note: "The event list, the /hooks listing that shows each hook's source, and the debug flag for a hook that will not block"
  - title: "Claude Code docs — How Claude remembers your project"
    url: https://code.claude.com/docs/en/claude-md
    note: Why an instruction file is context the agent reads rather than enforcement, which is what pushes musts into hooks and deny rules
  - title: "Soheib Kiani — Harness Engineering Full Course: Build Better AI Systems (video)"
    url: https://www.youtube.com/watch?v=jrsFtdbfPbc
    note: "The reported block and script workaround on a generated file at 17:31, and the diff check before the agent finishes at about 18:03; the CI comparison, the target-branch baseline, ignored files and the code-owner approval are this practice's extension, not the video's"
---
## Rules

### When to use a hook

1. **MUST** use a hook (or a permission rule) — not an instruction file or skill — for anything that must always or never happen. Instructions are context the agent reads; hooks run every time the event fires.
2. **SHOULD** use hooks for work that must follow an event every time: format or lint after an edit, run the affected tests, add an audit log entry, notify a person, inject current context at session start, or stop the agent finishing while checks fail.
3. **MUST** keep hard allow and deny decisions in the harness's permission system (deny rules, managed settings), and use hooks to add checks on top. In Claude Code the hook `if` filter is best-effort; permission rules are the enforcement layer.
4. **MUST NOT** rely on a hook alone for a control whose failure would be serious. Combine it with least privilege for the agent's credentials and sandboxing ([BP-0013](/agent-engineering/context-memory/use-temporary-workflow-memory/) rules 17–19, [BP-0005](/security-safety/prompt-injection-untrusted-input/treat-observed-content-as-data/)).

### Scope and ownership

5. **MUST** put each hook at the right scope: personal (`~/.claude/settings.json`), project shared (`.claude/settings.json`, committed and reviewed), project personal (`.claude/settings.local.json`), organisation (managed settings), plugin, or the frontmatter of a skill or a subagent.
6. **MUST** review hooks that come with a project, plugin, skill or sub-agent before enabling them. Hooks run arbitrary commands with your permissions.
7. **SHOULD**, in managed environments, enforce organisation hooks centrally and restrict others (in Claude Code, managed settings such as `allowManagedHooksOnly`, and allow-lists for HTTP hook URLs and variables).

### Operating hooks

8. **SHOULD** list and review configured hooks regularly (Claude Code `/hooks` shows every hook, its source and its command), and remove ones no longer needed.
9. **SHOULD** check the debug log when a hook seems not to run or not to block, before changing it (Claude Code `--debug`).
10. **SHOULD** tell the agent, in its instruction file, which hooks exist and what they enforce, so it does not fight them or retry blocked actions in a loop.
11. **MAY** temporarily disable hooks for a single diagnostic run only with the owner's agreement, never as a way around a block.

### Backing a change-blocking hook with a check on the result

12. **MUST** back every hook that blocks changes to a path with a check on the result, whichever tool or script made the change: before the agent finishes, compare the working tree — untracked files included — with the commit the branch started from; in CI, compare the pull request with its target branch.
13. **MUST** let the CI check decide, and take its script, path list, generator and baseline from the target branch, not from the pull request — the protection [BP-0193](/agent-engineering/workflow/let-an-allowed-moves-table-decide-the-agent-s-next-state/) rule 4 gives a run's own checks. The local check is an early warning, not the decision: an agent with a shell can move a local ref (`git update-ref refs/remotes/origin/main HEAD` empties `git diff origin/main`). A pull request that changes the check's script, path list or generator is a change to a protected control, and needs the code owner's approval under rule 14.
14. **MUST** fail the CI check when a protected path differs, unless its code owner approved that change ([BP-0075](/security-safety/supply-chain/keep-repositories-safe-for-agents/) rule 12). For a generated file, rerun the generator and compare its output: a match passes and needs no approval, and a mismatch, such as one caused by a change to the generator itself, needs the code owner's approval like any other protected change.
15. **MUST** protect an untracked file that git ignores by denying writes to it in the sandbox, or by comparing its digest locally with a record the agent cannot edit: a plain `git status` or `git diff` does not show it, and CI never receives it because it is not committed.
16. **MUST** stop and report a failed result check to a person when the agent cannot restore the path itself — a hook that blocks the edit tool blocks the restoring edit too — instead of blocking the finish repeatedly ([BP-0163](/agent-engineering/workflow/classify-check-failures-as-refinable-or-terminal/) rule 4).

The check detects a change and does not undo it, so an irreversible action or a read of a secret still needs a block before the action (rule 3).

## When to apply

Any agent harness that supports hooks. Choosing between mechanisms:

| Need | Mechanism |
| --- | --- |
| Must never happen (delete prod data, push to `main`, read `.env`) | Permission deny rule / managed setting, plus a `PreToolUse` hook for richer checks; for a path blocked against changes, back the hook with a result check (rules 12 to 16) — a result check detects changes, not reads, so reading `.env` stays with the deny rule |
| Must happen after an event (format, test, log) | Hook (`PostToolUse`, `Stop`, `SessionStart` …) |
| A convention the agent should follow | Instruction file ([BP-0016](/agent-engineering/instructions-prompting/write-a-claude-md/)) |
| A procedure used for some tasks | Skill ([BP-0019](/agent-engineering/skills-reusable-procedures/use-skills/)) |

## Examples

| Event | Hook | Effect |
| --- | --- | --- |
| `PreToolUse` on `Edit\|Write` | Protect generated, vendored and secret paths | Blocks with a reason ([BP-0020](/agent-engineering/tool-use/author-agent-hooks/)) |
| `PostToolUse` on `Edit\|Write` | Run the formatter on the changed file | Code always formatted |
| `Stop` | Run `bun test`; block finishing on failure | Agent cannot report "done" with failing tests |
| `SessionStart` | Add current branch and open issue to context | Agent starts oriented |
| `Notification` | Desktop or phone notification | Person knows the agent is waiting |
| `Stop` | Compare the working tree, untracked files included, with the branch base; block finishing when a protected path differs | A change made by a script is caught, not only one from the edit tool; a check the agent cannot satisfy ends as a stop-and-report (rule 16) |
| CI | Compare the pull request with its target branch, with the check's script, path list and generator from the target branch | The decision survives a moved local ref, and an approved or regenerated change passes (rules 13 and 14) |

## Anti-patterns

- "Never run `rm -rf`" in `CLAUDE.md` with no deny rule or hook.
- Committing a project hook nobody reviewed, or enabling a plugin's hooks unread.
- A `Stop` hook that blocks forever because the check can never pass — stop and report instead (rule 16).
- A hook that blocks `Edit` and `Write` on a protected path with no check on the result — the agent writes a script to change the file, and the hook never sees it.
- Trusting a clean local diff: the agent can move the ref it diffs against (rule 13); CI decides.
- Disabling all hooks to get past a block.

## Checklist

- [ ] Musts and must-nots enforced by permissions and hooks, not prose
- [ ] Each hook at the right scope; project and plugin hooks reviewed
- [ ] Every change-blocking path hook backed by a result check: the finish gate compares the working tree with the branch base, and CI compares the pull request with its target branch and decides
- [ ] Check script, path list, generator and baseline taken from the target branch; a protected-path change, including a generator mismatch, carries its code owner's approval
- [ ] Untracked, git-ignored protected files write-denied in the sandbox or digest-checked against a record the agent cannot edit
- [ ] A result check the agent cannot satisfy ends in a stop-and-report, not a blocked finish
- [ ] Hooks listed in the instruction file
- [ ] Hooks reviewed periodically; debug log checked before changes

