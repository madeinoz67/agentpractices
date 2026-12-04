---
title: Make the pull request template the rubric a change is graded against
description: Put intent first in one template, require the door, the cleanup and the system recap, record the verification as a command and its result, and fail CI on an empty required section.
id: BP-0153
domain: D.SWE.VCS
type: pattern
roles: [implementer, reviewer, orchestrator]
stage: [build, verify]
status: draft
version: 1.0.0
updated: 2026-12-04
reviewed: 2026-12-04
review_by: 2027-06-04
related: [BP-0034, BP-0149, BP-0152, BP-0105]
superseded_by: null
sources:
  - title: kody-hq/kody — pull request template
    url: https://github.com/kody-hq/kody/blob/main/.github/pull_request_template.md
    note: "A working template in this shape: Intent with Door and Cleanup, then Why, Summary, referencing, testing and a system-changes section; the concrete instance behind rules 1 to 6."
  - title: "Closing the Agentic Loop — Kent C. Dodds (AI Engineer Code Summit, 2026)"
    url: https://www.youtube.com/watch?v=Zo4hSRXD1Ww
    note: "Argues the template is the rubric the agent knows it will be graded on, that intent is the first thing a reviewer reads, and that review should look at system changes rather than code changes; behind rules 1, 2, 5 and 7."
---

A pull request template is usually a form. The author deletes the headings and writes "fixes bug", or fills them with a restatement of the diff. A reviewer then faces several hundred lines with no statement of what the change is for, and approves it because the checks are green. Nothing in the process ever asked whether the change belonged in the system at all.

An agent makes the template matter more than it does for a person, because the template is the only part of the review it sees before it starts. Written as a rubric, it tells the agent what a complete change looks like: the intent, what the change does to the system, what it leaves behind. Written as a form, it teaches the agent that a heading can be satisfied with a sentence.

The pattern is to make the template the rubric: intent first, then the facts a reviewer needs to judge the system change rather than the diff, and a check that an empty section fails.

## Rules

1. **MUST** give every pull request one template, and treat it as the rubric the author is graded against rather than a form to skip.
2. **MUST** put intent first: what the change is for, in one or two sentences, before any description of what it does.
3. **MUST** make the author declare whether the change is reversible and, when it is not, what cannot be undone ([BP-0149](/software-engineering/version-control-review/let-a-one-way-or-two-way-door-set-the-review-budget/)).
4. **MUST** require a cleanup declaration: nothing left over, something to remove later, or removed in this change, with what to delete when something is left.
5. **MUST** require a system recap naming each building block the change touches and grading it as composes, extends or adds ([BP-0152](/agent-engineering/context-memory/keep-a-primitives-catalogue-so-agents-reuse-what-exists/)).
6. **MUST** record the verification the author ran as the command and its result, not as a claim that it works.
7. **MUST** have reviewers check the change against the project's principles, and turn each principle a machine can check into a lint or a test rather than a review comment ([BP-0105](/software-engineering/code-quality-comments/enforce-codebase-invariants-in-the-compiler-and-ci-not-in/)).
8. **SHOULD** fail CI when a required section is empty, so the template is enforced rather than trusted.
9. **MUST NOT** keep a field that no reviewer reads and no check uses; a template that accumulates fields becomes a form.

## When to apply

Use one template for every repository agents write pull requests in. It pays most where the reviewer looks at a fraction of the changes, because the template is then the only account of the change anyone reads: a good recap can be reviewed in a minute, and a missing one tells the reviewer to open the diff.

This is not a replacement for the checks. It is what the checks cannot produce: why the change exists, what it does to the structure of the system, and what it leaves behind. A template cannot make a bad change good, and a failing check cannot be talked past by a good intent paragraph.

Do not build it for a repository with no reviewers and no agent-authored changes. A single-author repository that merges straight to main has nothing to recap, and the template would become the paperwork rule 9 warns about.

## Procedure

1. Copy the current template and cut it to the fields a reviewer will actually use.
2. Put intent first, and mark the door and the cleanup inside it, because those three decide how much review the change needs. Give each field a one-line comment saying what a complete answer contains, so the author learns the rubric from the file rather than from a review comment.
3. Add the system recap, and give the author the primitives catalogue to grade against.
4. Make the testing section demand a command and its output.
5. Add a check that fails when a required section is empty or still says `TODO`.
6. Review the template on the same cadence as the practices it encodes, and remove a field nothing uses.

## Examples

A template shaped as a rubric:

```markdown
## Intent

What this change is for, not how it works.

**Door:** `two-way` | `one-way`

> `two-way`: cheap to reverse. Ship it, change it if wrong.
> `one-way`: expensive to undo, such as a stored shape, a public contract or
> deleted user data. Spend the review here, and say below what cannot be undone.

**What cannot be undone:** (only when Door is `one-way`)

**Cleanup:** `none` | `needed` | `done`

> `none`: no leftover old path.
> `needed`: something is left to delete later. Say what, below.
> `done`: the leftovers were removed in this change.

**What to delete:** (only when Cleanup is `needed`)

## System

Which building blocks this touches, and whether it composes, extends or adds.

- Primitive: `feature-flags`
- Grade: `extends` (adds a segment field to the register)

## Testing

The commands you ran and their results, not a claim that it works.

- `bun run verify` — pass
- `npm run control-kody -- request GET /workspaces --contains "Files"` — pass
```

In the repository each of those guidance lines is an HTML comment above its field, so GitHub hides it from a reviewer reading the rendered pull request while the author still sees it in the editor. They are shown here as visible text because a practice page is read raw as well as rendered: a comment would be invisible on the page and present in the markdown, which is the asymmetry an author should not build into anything an agent reads.

The intent section is what the reviewer reads first and often alone. The door and cleanup are the two decisions a diff cannot show: whether this can be undone, and whether it leaves something behind. The system section names what the change does to the building blocks, which is the part that compounds.

A check that enforces the sections:

```sh
# fail when a required section is empty or untouched
body=$(gh pr view "$PR" --json body --jq .body)
for section in "## Intent" "## System" "## Testing"; do
  echo "$body" | grep -A3 "^$section\$" | grep -q '[^[:space:]]' \
    || { echo "section is empty: $section" >&2; exit 1; }
done
```

## Anti-patterns

- A template that is deleted by the author on every pull request.
- A testing section that says "tested locally" instead of naming the command and its result.
- A system section added and never read, so it becomes the same restatement as the diff.
- A cleanup field with no option for "needed" and a follow-up issue, so leftovers are never written down.
- Reviewing the diff line by line while ignoring the intent and system sections.
- Adding a field for every incident, until the template is longer than the change.

## Checklist

- [ ] One template exists and is treated as the rubric
- [ ] Intent comes first and says what the change is for
- [ ] The author declares the door, and what cannot be undone when it is one-way
- [ ] The cleanup declaration is present, with what to delete when something is left
- [ ] The system recap names the primitives touched and grades each one
- [ ] Verification is a command and its result, not a claim
- [ ] Reviewers check against the project's principles, and machine-checkable ones become checks
- [ ] CI fails when a required section is empty
- [ ] No field survives that no reviewer reads and no check uses
