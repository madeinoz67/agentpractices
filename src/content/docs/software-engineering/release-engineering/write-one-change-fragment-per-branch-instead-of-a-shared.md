---
title: Write one change fragment per branch instead of a shared changelog
description: Use one note file per branch with a title and what, why and how to undo, and fail the check when a user-visible default changes without one.
id: BP-0174
domain: D.SWE.REL
type: pattern
roles: [implementer, orchestrator]
stage: [build, operate]
status: adopted
version: 1.0.1
rule_ids: [R1, R2, R3, R4, R5, R6]
updated: 2026-12-14
reviewed: 2026-12-14
review_by: 2027-06-14
related: [BP-0034, BP-0072, BP-0078]
superseded_by: null
sources:
  - title: "Craft Anything — docs/changes/README.md"
    url: https://github.com/storytold/craft-anything/blob/main/docs/changes/README.md
    note: "One note file per change named after the branch, the required title and the What changed, Why and How to change it back parts, and the gather-at-release and clear-after-release steps; behind rules 1, 2, 3, 4 and 6."
  - title: "Craft Anything — xtask/src/changes.rs"
    url: https://github.com/storytold/craft-anything/blob/main/xtask/src/changes.rs
    note: "The check that fails when a default changes without a note, the places it reads (an impl Default body, a function named default*, an enum's default variant, a serde default), and the clear command; behind rules 3, 4 and 5."
---

Parallel agent pull requests that edit one changelog file conflict, and the conflict is resolved by a merge that drops someone's line. A shared changelog also makes every contributor touch the same lines at the same time, so the conflict rate grows with the number of agents. Meanwhile a change that moves a user-visible default ships silently, because the release notes are written later from memory.

The change fragment is one small file per branch. Two branches never share a name, so their notes never conflict, and the note is written while the reason is still known. A check makes the habit real: when a user-visible default changes and no note was added, CI fails. At release time the notes are gathered into the release notes, and only the notes the release used are cleared.

## Rules

1. **MUST** write the note for a user-visible change as one file per change, named from the branch so two pull requests never share a name.
2. **MUST** give each note a title people read and the three parts: what changed, why, and how to change it back.
3. **MUST** fail the check when a user-visible default changes and no note is added, and when a note is missing its title or one of the three parts.
4. **MUST** gather the fragments into the release notes at release time, and clear the notes the release used from the commit the release was cut from.
5. **SHOULD** scope the check to the places a default can change (settings, the project manifest, an enum's default variant, a serde default) and ignore comments, layout, and a new or removed setting.
6. **SHOULD** write the note in plain words for the person who uses the product, not for the reader of the code.

## When to apply

Use it when several agents or people merge into one branch in parallel and the product has behaviour a person notices: defaults, limits, steps that appear or disappear. It is the release-record half of the batching practice in [BP-0072](/software-engineering/release-engineering/batch-the-release-round-trip/), and it fits commits and pull requests that a reviewer can read ([BP-0034](/software-engineering/version-control-review/make-agent-commits-reviewable/)) and a `main` that stays protected ([BP-0078](/software-engineering/version-control-review/agents-never-push-to-main/)).

It is not needed for an internal library whose defaults no user sees, where a release record written from commits is enough. The trade-off is that a check can only see defaults that are declared somewhere it can read. A person still judges whether a change is visible; the check catches the common case and lets the rest be written down.

## Procedure

1. Decide what counts as user-visible: a default value, a limit, a step the person used to see.
2. Add one file per change, named from the branch without its prefix, so names are unique by construction.
3. Write the title people read, then what changed, why, and how to change it back; add the pull request number once it exists.
4. Run the check against the base the pull request merges into, and fix a missing or incomplete note rather than bypassing it.
5. At release, gather the fragments into the release notes, in the order people will read them.
6. Clear the notes the release used, from the release's commit, so the next release starts empty and notes added later survive.

## Examples

A fragment written for a person who uses the product:

```markdown
# The build command timeout now defaults to 2 hours

What changed: a build may run a command for 2 hours; it was 8.
Why: an inventory sweep on a large disk stopped halfway, and the restart repeated the work.
How to change it back: Settings › Builds › Command timeout.
PR: #1234
```

The check, run against the base the pull request merges into:

```sh
cargo xtask changes --check origin/main
```

The clear step after a release, run from the release's commit:

```sh
cargo xtask changes --clear
```

_Worked example: Craft Anything._ `docs/changes/README.md` sets the convention: one note per change, named after the branch without its prefix, with a title and the required What changed, Why and How to change it back parts; the gatherer refuses a note without them. `cargo xtask changes --check origin/main` in `xtask/src/changes.rs` fails when a change since that commit moves a default in `crates/engine/src/settings.rs` or `crates/engine/src/workspace.rs` and adds or edits no note. It reads each field of an `impl Default` body, a function named `default*`, an enum's default variant, and a serde default, and it ignores comments, layout, and a new or removed setting. `cargo xtask changes` prints the gathered "Changes you'll notice" section, and `cargo xtask changes --clear` deletes the notes a release used, run from the release's commit so notes added later survive.

## Anti-patterns

- One changelog file edited by every parallel pull request, which conflicts and loses lines in the merge.
- Release notes written at release time from memory, so a changed default is never mentioned.
- A note without "how to change it back", which leaves the reader unable to undo the surprise.
- Bypassing the check with a skip label instead of writing the note.
- Treating a new or removed setting as a user-visible change, which adds noise the check was designed to avoid.

## Checklist

- [ ] A user-visible change adds one note file named from its branch
- [ ] The note has a readable title and what changed, why, and how to change it back
- [ ] The check fails when a default changes without a note, or a note is incomplete
- [ ] Fragments are gathered into the release notes at release time
- [ ] The notes the release used are cleared from the release's commit
- [ ] The check reads the known default locations and ignores layout and new or removed settings
- [ ] Notes are written for the person using the product
