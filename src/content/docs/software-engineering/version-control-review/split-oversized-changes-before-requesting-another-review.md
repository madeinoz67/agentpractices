---
title: Split oversized changes before requesting another review
description: When a change exceeds the repository's stated size limit, or another review round would exceed the round cap the repository declared, split it into parts cut fresh from the default branch, each mapped to the open findings, before another review is requested — or escalate to the owner when it has no independently reviewable seams.
id: BP-0192
domain: D.SWE.VCS
type: guideline
roles: [implementer, orchestrator]
stage: [build, verify]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3]
updated: 2026-12-30
reviewed: 2026-12-30
review_by: 2027-06-30
related: [BP-0008, BP-0034, BP-0036]
superseded_by: null
sources:
  - title: Google Engineering Practices — Writing small CLs
    url: https://google.github.io/eng-practices/review/developer/small-cls.html
    note: Grounds what it covers — small changes review faster and more thoroughly, a reviewer may reject a change solely for being too large, related test code stays with its change, and splits are planned before coding starts. It does not cover round caps, cutting parts fresh from the default branch, or finding maps; the round cap comes from BP-0036 rule 10, and the cut and the finding map are unsourced project experience.
---

Large agent-built changes review slowly and review badly. Each round makes a reviewer re-read a big diff, findings arrive faster than they are fixed, and review capacity is spent on work that cannot merge in its current shape. The experience behind this practice comes from one repository's record — unsourced project experience of this corpus's owner, not a published source: a 2,300-line pull request reached five review rounds before it was split into three parts; a related oversized pull request was closed unmerged with its substance redistributed to tighter branches; meanwhile the smallest changes moved fastest, with a small fix-pass merging cleanly and a zero-finding pair passing in one round. That repository's owner then made the rule standing.

The neighbouring practices each cover one part of this ground. [BP-0008](/agent-engineering/workflow/decompose-tasks/) decomposes tasks into units before they are built, and [BP-0034](/software-engineering/version-control-review/make-agent-commits-reviewable/) rule 9 asks for pull requests small enough to review in one sitting. [BP-0036](/software-engineering/version-control-review/review-agent-written-changes/) rule 10 bounds the review-and-fix loop with a declared round cap and leaves a choice when a round would exceed it: split the change, or escalate to the owner. What none of them governs is the split itself — when the mid-flight cut must happen once the change is built, partially reviewed and too big, how the parts are cut, and what each part owes the findings already on record. This practice governs that cut.

## Rules

1. **MUST** stop and split the change before requesting another review round when it exceeds the repository's stated size limit, or when another round would exceed the round cap declared under [BP-0036](/software-engineering/version-control-review/review-agent-written-changes/) rule 10. When the change has no independently reviewable seams, escalate to the owner instead, whichever trigger fired. **MUST NOT** split one decision across parts ([BP-0008](/agent-engineering/workflow/decompose-tasks/) rule 6). Size is changed lines excluding tests; a whole deleted file counts as one line, and a mechanical rewrite by a trusted tool that the checks cover is excluded from the count and named in the pull request description.
2. **SHOULD** cut each part fresh from the default branch rather than carving the rejected pull request. Give each part an explicit mapping of every open review finding to the part that answers it, and give each part its own tests. A part that cannot pass the repository's checks without an unmerged earlier part is stacked on that part: it says so in its description and passes the checks on top of it.
3. **MAY** pre-define a fallback cut when the change starts: the seams at which the work would split, with the finding classes each seam would absorb. The split is then executed rather than invented under review pressure.

## When to apply

From the moment a change is built and under review until it merges. The practice fires mid-flight — when the diff exceeds the limit stated for the repository, or when the next round would exceed the declared cap. It does not replace sizing work before the build; it takes over when that sizing was missed or the change grew in review.

Reviewers hold the loop cap ([BP-0036](/software-engineering/version-control-review/review-agent-written-changes/) rule 10); the implementer or orchestrator holds this practice. When the repository states no size limit, set one before the next change starts — 500 changed lines, measured as rule 1 defines size, is a workable default — and record it where agents read it (for example `AGENTS.md`).

## Procedure

1. **Detect the trigger.** Measure size as rule 1 defines it — after each rejected round and as fixes land — and compare the pull request's next round against the cap declared under [BP-0036](/software-engineering/version-control-review/review-agent-written-changes/) rule 10.
2. **Stop fixing.** Do not request another round on the same diff; further fixes widen it.
3. **Inventory the open findings.** List every finding from every round that is not yet resolved, labelled by class: defect, weakened verification, scope creep, security, naming and structure.
4. **Choose seams** a reviewer can verify independently: separate refactorings from behaviour changes, group by file set or by vertical feature. Use the fallback cut if one was defined at the start. A seam that would split one decision across parts is not a seam ([BP-0008](/agent-engineering/workflow/decompose-tasks/) rule 6). When no independently reviewable seam exists, stop here and escalate to the owner — whichever trigger fired — with the trigger, the open findings, and the reason no part can stand alone.
5. **Cut each part fresh from the default branch.** Fetch, branch from the default branch, then apply only that part's changes from the rejected work as a path-limited three-dot diff with a three-way apply — this keeps fixes merged to the default branch after the rejected branch was cut, and carries the branch's deletions. Resolve conflicts per part.
6. **Map every open finding** to the part that answers it, in that part's description. A finding no part answers is either out of scope or needs its own part; say which.
7. **Give each part its own tests** and run the repository's checks on the part alone. A part that cannot pass without an unmerged earlier part is stacked on that part and says so (rule 2).
8. **Close or convert the rejected pull request.** Redistribute its substance, link each part to it, and let each part be reviewed on its own record.

## Examples

Cutting a part fresh, keeping later default-branch fixes and carrying the branch's deletions:

```sh
git fetch origin
git switch -c fix/42-part-core origin/main
git diff --binary origin/main...<rejected-branch> -- src/core tests/core | git apply --3way --index
```

The three-dot diff is taken against the merge base, so only the rejected branch's changes to those paths are applied; `--3way` replays them on the fresh default branch, so fixes merged to `main` after the rejected branch was cut survive, and files the rejected branch deleted under the path are deleted in the part.

A fallback cut recorded when the change starts:

```yaml
fallback_cut:
  seams:
    - id: refactorings
      holds: [mechanical moves, renames]
      absorbs: [naming and structure findings]
    - id: behaviour
      holds: [feature logic]
      absorbs: [defects, weakened verification]
      depends_on: [refactorings]
    - id: config-docs
      holds: [configuration, documentation]
      absorbs: [scope creep surfaced as configuration drift]
```

A finding map in a part's description:

```markdown
## Open findings answered here
- F1 (defect, round 3): race in cache invalidation → fixed in this part, test added
- F4 (scope creep): metrics export → moved to its own issue #51, not in any part
```

## Anti-patterns

- Requesting "one more round" on the oversized diff because the fixes are almost done.
- Carving the rejected pull request by deleting hunks in place, so each part still shows the history of the rejected shape.
- **Whole-file checkout from a stale branch** (`git checkout <rejected-branch> -- src/`): it copies the branch's old version of every file, silently reverting fixes merged to the default branch since the branch was cut, and it cannot carry the branch's deletions.
- Layer splits that cannot be verified alone — all models, then all handlers, then all tests — when a self-contained part was possible. Horizontal splits are legitimate when each part stands alone (a shared interface or stub that lands, with its own tests, before its consumers); the failure is a split no part of which can be accepted on its own.
- Splitting without a finding map, so findings drift between parts and close silently.
- Splitting and leaving the rejected pull request open: two records of the same work, twice the review.
- Declaring no size limit, then arguing about what "oversized" means at the cap.

## Checklist

- [ ] The change was split — or escalated to the owner when it had no independently reviewable seams — before another review round was requested, whichever trigger fired: the stated size limit exceeded, or the next round would exceed the declared cap (R1)
- [ ] No part splits one decision across parts (R1)
- [ ] Each part was cut fresh from the default branch, not carved from the rejected pull request (R2)
- [ ] Every open review finding is mapped to the part that answers it, in that part's description (R2)
- [ ] Each part carries its own tests and passes the repository's checks alone, or is stacked on the part it depends on and says so (R2)
- [ ] A fallback cut was defined when the change started (R3)
