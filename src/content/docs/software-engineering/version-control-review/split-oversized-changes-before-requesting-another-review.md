---
title: Split oversized changes before requesting another review
description: When an agent-built change passes the repository's size limit or accumulates two rejected review rounds, split it into parts cut fresh from the default branch, each mapped to the open findings, before another review is requested.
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
    note: Grounds every rule — small changes review faster and more thoroughly, a reviewer may reject a change solely for being too large, related test code stays with its change, and the split is planned before coding starts rather than invented afterwards.
---

Large agent-built changes review slowly and review badly. Each round makes a reviewer re-read a big diff, findings arrive faster than they are fixed, and review capacity is spent on work that cannot merge in its current shape. One repository's record shows the pattern and its correction: a 2,300-line pull request reached five review rounds before it was split into three parts; a related oversized pull request was closed unmerged with its substance redistributed to tighter branches; meanwhile the smallest changes moved fastest — a small fix-pass merged cleanly and a zero-finding pair passed in one round. That repository's owner then made the rule standing.

Sizing practices cover the start of the work: [BP-0008](/agent-engineering/workflow/decompose-tasks/) decomposes tasks into units before they are built, and [BP-0034](/software-engineering/version-control-review/make-agent-commits-reviewable/) rule 9 asks for pull requests small enough to review in one sitting. Neither governs the mid-flight moment: the change is already built, already partially reviewed, and too big. This practice does. It gives the split two triggers, a procedure for cutting the parts, and a fallback cut that is defined before the pressure arrives.

## Rules

1. **MUST** split the change before requesting another review round when it passes the repository's stated size limit (for example 500 changed lines, tests excluded) or when the pull request has accumulated two rejected review rounds — whichever happens first. The round trigger is the implementer's side of the review-loop cap in [BP-0036](/software-engineering/version-control-review/review-agent-written-changes/) rule 10: when either condition fires, the next action is a split, not another round on the same diff.
2. **SHOULD** cut each part fresh from the default branch rather than carving the rejected pull request. Give each part an explicit mapping of every open review finding to the part that answers it, and give each part its own tests.
3. **MAY** pre-define a fallback cut when the change starts: the seams at which the work would split, with the finding classes each seam would absorb. The split is then executed rather than invented under review pressure.

## When to apply

From the moment a change is built and under review until it merges. The practice fires mid-flight — after a rejected review round, or as fixes land and the diff grows past the limit. It does not replace sizing work before the build; it takes over when that sizing was missed or the change grew in review.

Reviewers hold the loop cap ([BP-0036](/software-engineering/version-control-review/review-agent-written-changes/) rule 10); the implementer or orchestrator holds this practice. When the repository states no size limit, set one before the next change starts — 500 changed lines with tests excluded is a workable default — and record it where agents read it (for example `AGENTS.md`).

Measure size as a reviewer reads it. A deleted file is close to free, and a mechanical rewrite by a trusted tool that the checks cover reviews smaller than its line count. Tests are excluded from the count, but a part still carries its own tests (rule 2).

## Procedure

1. **Detect the trigger.** After each rejected round, and as fixes land, count changed lines excluding tests, and count the pull request's rejected rounds.
2. **Stop fixing.** Do not request another round on the same diff; further fixes widen it.
3. **Inventory the open findings.** List every finding from every round that is not yet resolved, labelled by class: defect, weakened verification, scope creep, security, naming and structure.
4. **Choose seams** a reviewer can verify independently: separate refactorings from behaviour changes, group by file set or by vertical feature. Use the fallback cut if one was defined at the start.
5. **Cut each part fresh from the default branch.** Branch from it, then bring in only that part's changes from the rejected work — whole files by checkout, interleaved changes by cherry-pick or re-apply — and resolve conflicts per part.
6. **Map every open finding** to the part that answers it, in that part's description. A finding no part answers is either out of scope or needs its own part; say which.
7. **Give each part its own tests** and run the repository's checks on the part alone. A part that cannot pass without an unmerged earlier part is stacked on that part and says so.
8. **Close or convert the rejected pull request.** Redistribute its substance, link each part to it, and let each part be reviewed on its own record.

## Examples

The incident that made the rule standing: a 2,300-line agent-built pull request went five review rounds. At the split it became three parts cut fresh from the default branch — the refactorings the change had absorbed, the core behaviour with its tests, and the configuration and documentation. Every open finding was mapped into the core or the configuration part. The parts merged; the original shape did not.

Cutting a part fresh:

```sh
git switch -c fix/42-part-core origin/main
git checkout <rejected-branch> -- src/core/ tests/core/
# For changes interleaved with other parts, cherry-pick the commits that
# belong to this part and re-apply the rest on the next part's branch.
```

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
- Splitting by layer — all models, then all handlers, then all tests — so no part can be verified alone.
- Splitting without a finding map, so findings drift between parts and close silently.
- Splitting and leaving the rejected pull request open: two records of the same work, twice the review.
- Declaring no size limit, then arguing about what "oversized" means at round three.

## Checklist

- [ ] The change was split before another review round was requested once the size limit or two rejected rounds was reached (R1)
- [ ] Each part was cut fresh from the default branch, not carved from the rejected pull request (R2)
- [ ] Every open review finding is mapped to the part that answers it, in that part's description (R2)
- [ ] Each part carries its own tests and passes the repository's checks alone (R2)
- [ ] A fallback cut was defined when the change started, or its absence recorded as a lesson (R3)
