---
title: Bind each review approval to the exact commit and let the merge gate enforce it
description: "Make a review approval machine-checkable: schema-checked verdict bound to the reviewed commit SHA, merge-gate enforcement from the default branch's own validator, fail-closed parsing."
id: BP-0187
domain: D.SWE.VCS
type: guideline
roles: [reviewer, implementer, orchestrator]
stage: [build, verify]
status: draft
version: 1.1.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8]
updated: 2026-12-30
reviewed: 2026-12-30
review_by: 2027-06-30
related: [BP-0036, BP-0043, BP-0075, BP-0125, BP-0053, BP-0006, BP-0034, BP-0153]
superseded_by: null
sources:
  - title: GitHub Docs — Events that trigger workflows
    url: https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
    note: which workflow file each event runs — the reason rule R4 takes the validator from the default branch, and why the check must also answer merge_group
  - title: GitHub Docs — Available rules for rulesets
    url: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets
    note: required status checks and merge queue — the merge gate that enforces rule R2
  - title: git-diff documentation
    url: https://git-scm.com/docs/git-diff
    note: --no-renames keeps a rename visible as a delete plus an add, which the post-review allowlist check in rule R3 needs
  - title: NIST SP 800-218 — Secure Software Development Framework (PS.2)
    url: https://csrc.nist.gov/pubs/sp/800/218/final
    note: changes are reviewed and approved before release; these rules bind that approval to the exact artefact reviewed
---

## Rules

### A structured verdict, bound to a commit

1. **MUST** have the reviewer return a structured, schema-checked verdict — reviewed commit, verdict, findings with severity and status, and scope — and derive the readable review record from that verdict deterministically, never transcribing it by hand; follow [BP-0043](/multi-agent-systems/communication-protocols/communicate-between-agents/) rule 2 for the message shape.
2. **MUST** record the full commit SHA the verdict reviewed, and have the merge gate refuse a merge unless a valid approving record exists at the pull request's head commit.
3. **MUST** invalidate the approval when any commit follows the reviewed commit, except commits that touch only an explicit, minimal allowlist — the record, its artifact and declared state files — checked per commit across the whole range, not only at the endpoints, and computed with rename detection off (`git diff --no-renames`).

### Validation the change cannot reach

4. **MUST** validate the approval record with the default branch's own validator, never a copy from the change under review ([BP-0075](/security-safety/supply-chain/keep-repositories-safe-for-agents/) rule 10), and without executing the change's code.
5. **MUST** fail closed in that validator on malformed input — a missing required member, duplicate keys or sections, wrong types, unknown keys, or newlines in a value rendered into the record — and refuse approval while a finding at the top two severities is open, as [BP-0036](/software-engineering/version-control-review/review-agent-written-changes/) rule 8 requires.

### Evidence and independence

6. **SHOULD** commit the review request and the reviewer's raw structured result with the record so the approval can be reproduced, and derive the reviewer's model family from the provider-reported model id, not from the requested alias ([BP-0053](/multi-agent-systems/coordination-handoff/prevent-error-amplification/)).
7. **MUST** state whether an approval is authenticated or only tamper-evident: a record the change's own author session can write is evidence, not independent approval, until an identity separate from the author signs it ([BP-0043](/multi-agent-systems/communication-protocols/communicate-between-agents/) rule 3).

### Open findings

8. **SHOULD** refuse approval while any in-scope finding is open. A critical or important finding introduced or worsened by the change always blocks approval. A critical or important finding that is pre-existing on the default branch may be carried, with the disposition and a tracker id recorded on the finding, and is then not open. A critical or important finding that needs the owner blocks approval until the owner's decision is recorded on it with a tracker id; an agent must not record that decision itself. A finding at the lowest severity of [BP-0006](/operations/evaluation/evaluate-agent-output/)'s scheme (minor) — or an ungraded nit — may be closed as recorded, deferred, with the disposition and a tracker id recorded on the finding, and is then not open, as [BP-0036](/software-engineering/version-control-review/review-agent-written-changes/) rule 11 requires.

## When to apply

Agent review approvals are usually prose: a comment or a summary saying the change looks
good, not data a merge gate can check. Four failures follow. A reviewer approves commit A,
a later push changes the code to B, and the approval still stands because nothing ties it
to a SHA. The readable review record is typed by hand from the reviewer's reply, so it
drifts from what the reviewer actually said. The gate that grades the approval runs a copy
of the checker taken from the change under review, so the change can edit its own gate. A
hand-written validator accepts malformed approvals: what looked like a passing verdict
turns out to be a duplicate key, a missing findings member, or a newline that forged a
record field.

In a factory that merges agent-written pull requests with no person reading each diff, the
approval record is the control, and none of these gaps is visible from the green check.
These rules close them: the verdict becomes schema-checked data, the record is derived
from it, the binding to the reviewed commit is explicit, the validator comes from the
default branch, and the merge gate enforces the result.

Apply the rules wherever a review verdict gates a merge — a person's review of
agent-written work, or a machine reviewer inside an orchestration line. A repository where
a person merges their own small changes may run the lighter parts only; the SHA binding
(R2) and the default-branch validator (R4) are the parts that matter there too. The
practices that own the surrounding lanes: [BP-0036](/software-engineering/version-control-review/review-agent-written-changes/)
owns the review itself, [BP-0153](/software-engineering/version-control-review/make-the-pull-request-template-the-rubric-a-change-is/)
owns the pull request record, [BP-0125](/software-engineering/release-engineering/keep-approval-merge-and-deploy-as-separate-gates/)
owns the gate separation.

## Procedure

1. The review request carries the head commit SHA and the scope. The reviewer returns the
   structured verdict against that SHA (R1): verdict, findings with severity and status,
   scope, and the reviewed commit it names (R2).
2. Store the verdict where the record builder can read it, together with the request and
   the reviewer's raw result (R6). Derive the readable record from the verdict; never type
   it by hand.
3. The merge gate, a required check on the default branch (R4), resolves the commit it
   inspects and the trusted ref per event — `pull_request_target` gives the pull request's
   head SHA and the base commit, `merge_group` gives the queue's head and base — checks out
   the trusted ref for the validator, fetches the inspected head as data only, and
   publishes the gate result as a status on that SHA, not `github.sha` (R2). It validates the record at that commit
   fail-closed (R5), checks ancestry (`git merge-base --is-ancestor` of the reviewed commit
   in the head), then inspects every intervening commit (R3, `git diff-tree --no-renames`):
   a merge commit may not change a path away from both parents outside the allowlist, a
   commit already on the default branch is reviewed there, and every other commit must
   touch only the allowlist. A failed enumeration or any git error fails the gate.
4. The record states its authentication: who or what signed the verdict, and whether that
   identity is independent of the change's author (R7).
5. A critical or important finding introduced or worsened by the change blocks the
   approval (R5); a pre-existing one may be carried with a disposition and tracker id,
   and one that needs the owner blocks until the owner records a decision with a tracker
   id; other in-scope findings block too unless carried, or closed as recorded, deferred
   with a disposition and tracker id (R8).

## Examples

A schema-checked verdict the reviewer returns:

```json
{
  "reviewed_commit": "f453fe6e8fed92dbd44bb27edbbcaee0805ea33d",
  "verdict": "approve",
  "scope": ["src/content/docs/**", "CHANGELOG.md"],
  "findings": [
    {
      "severity": "important",
      "status": "carried",
      "disposition": "pre-existing on main at f453fe6e; carried, not introduced by this change",
      "tracker": "#359"
    }
  ],
  "authentication": { "kind": "authenticated", "identity": "reviewer-bot@factory" }
}
```

A merge gate whose validator comes from the default branch and whose inspected commit is
named per event. The pull request's head is fetched as data and never checked out or
executed (BP-0075 rule 6):

```yaml
# .github/workflows/merge-gate.yml — this file runs from the default branch (pull_request_target, merge_group)
on:
  pull_request_target:
  merge_group:
permissions: {}
jobs:
  approval-gate:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      statuses: write   # publish the result on the inspected commit
    steps:
      # The inspected commit and the trusted ref, resolved per event and reported in the result.
      - name: Resolve inspected commit and trusted ref
        run: |
          case "${{ github.event_name }}" in
            pull_request_target)
              INSPECTED="${{ github.event.pull_request.head.sha }}"
              TRUSTED="${{ github.event.pull_request.base.sha }}" ;;
            merge_group)
              INSPECTED="${{ github.event.merge_group.head_sha }}"
              TRUSTED="${{ github.event.merge_group.base_sha }}" ;;
            *) echo "unsupported event" >&2; exit 1 ;;
          esac
          echo "INSPECTED=$INSPECTED" >> "$GITHUB_ENV"
          echo "TRUSTED=$TRUSTED" >> "$GITHUB_ENV"
      # The only checkout: the trusted commit, pinned, so the validator never comes from
      # the change's tree. The pull request's head is fetched as data and never checked out.
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with: { ref: "${{ env.TRUSTED }}", persist-credentials: false }
      - run: git fetch --no-tags origin "$INSPECTED"
      - id: gate
        run: bun scripts/validate-approval.ts --head "$INSPECTED"
      # On both events the job's own check run attaches to the base commit, not the head
      # being inspected. Publish the result as a status on the inspected commit; the
      # ruleset's required check names the "approval-gate" context.
      - name: Report the result on the inspected commit
        if: always()
        env:
          GH_TOKEN: ${{ github.token }}
        run: |
          state=failure
          [ "${{ steps.gate.outcome }}" = "success" ] && state=success
          gh api "repos/${{ github.repository }}/statuses/$INSPECTED" \
            -f state="$state" -f context="approval-gate" \
            -f description="approval gate on $INSPECTED"
```

The range check the gate runs for every commit after the reviewed one, as a small Bun
script. Every git call goes through one helper that throws on any non-zero exit, so a
`rev-list` or `diff-tree` failure fails the gate: an error can never read as "no parent"
or "no paths". Merge commits are not refused: the merge queue's synthetic commit must
pass, so each merge may only change a path away from both parents when that path is on
the allowlist, commits already on the default branch are reviewed there, and every other
commit must touch only the allowlist:

```ts
// scripts/approval-gate.ts — the range check the merge gate runs (Bun).
// Every git failure throws, so the gate fails closed on any tool error.
const ALLOWLIST = [/^docs\/reviews\//, /^\.agent-state\/approvals\.json$/];
const allowed = (p: string) => ALLOWLIST.some((re) => re.test(p));

function git(...args: string[]): string {
  const r = Bun.spawnSync(["git", ...args], { stderr: "inherit" });
  if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")} exited ${r.exitCode}`);
  return r.stdout.toString();
}

function isAncestor(a: string, b: string): boolean {
  const r = Bun.spawnSync(["git", "merge-base", "--is-ancestor", a, b]);
  if (r.exitCode === 0) return true;
  if (r.exitCode === 1) return false;
  throw new Error(`merge-base --is-ancestor ${a} ${b} exited ${r.exitCode}`);
}

// --root lists a parentless commit's files; without it an unrelated root commit reads as empty.
const changed = (...args: string[]): string[] =>
  git("diff-tree", "--root", "--no-renames", "--no-commit-id", "-r", "--name-only", ...args)
    .split("\n").filter(Boolean);

const { REVIEWED_COMMIT: reviewed, INSPECTED: head, TRUSTED: trusted } = process.env;
if (!reviewed || !head || !trusted) {
  throw new Error("REVIEWED_COMMIT, INSPECTED and TRUSTED are required");
}
if (!isAncestor(reviewed, head)) throw new Error("reviewed commit is not an ancestor of head");

// One validated call enumerates the range: a rev-list failure throws, never runs zero checks.
for (const commit of git("rev-list", "--topo-order", `${reviewed}..${head}`).split("\n").filter(Boolean)) {
  // Parent count comes from the same validated call: an error can never read as "no parent".
  const [, ...parents] = git("rev-list", "--parents", "-n", "1", commit).trim().split(" ");
  if (parents.length > 2) throw new Error(`octopus merge ${commit} is refused`);
  if (parents.length === 2) {
    // Merge commit: a path changed away from BOTH parents injects content the review
    // never saw, unless it is on the allowlist (a conflict-resolved record file).
    const againstFirst = new Set(changed(parents[0], commit));
    const injected = changed(parents[1], commit).filter((p) => againstFirst.has(p) && !allowed(p));
    if (injected.length > 0) throw new Error(`merge ${commit} injects: ${injected.join(", ")}`);
  } else if (!isAncestor(commit, trusted)) {
    // Not already on the default branch: the commit must touch only the allowlist.
    const outside = changed(commit).filter((p) => !allowed(p));
    if (outside.length > 0) throw new Error(`commit ${commit} touches: ${outside.join(", ")}`);
  }
}
```

There is no shell pipeline: the parent list comes from `rev-list --parents`, the same
validated call that enumerates the range, and the intersection is computed in a `Set`, so
no `sort` or `rev-parse` failure can vanish. `--root` makes a parentless commit list all
its paths, so an unrelated root commit merged into the branch cannot contribute
unreviewed files unnoticed. The example is covered by a regression test against the
failure matrix — legitimate merge, evil merge, disallowed change, non-ancestor, octopus
merge, unrelated root commit, and simulated `rev-list` and `diff-tree` failures.

## Anti-patterns

- **A prose approval as the control.** "LGTM" in a comment gates nothing and drifts from
  the change; BP-0034 rule 3 already asks for what changed and why — a verdict is that,
  as data.
- **The gate runs the change's own validator.** The pull request then edits its own gate;
  BP-0075 rule 10 exists because `pull_request` runs the change's workflow file.
- **An approval that survives a later push.** Without the SHA binding and the allowlist
  check, commit B merges on commit A's verdict.
- **A hand-typed record.** The transcription drifts, and a malformed record only shows up
  after the merge it was meant to guard.
- **The author's session writes the approval.** A record the author session can write is
  tamper-evident at best; only an identity separate from the author makes it approval.
- **An endpoint-only diff for the allowlist.** Comparing the reviewed commit with the head
  misses a prohibited change a later commit reverts; the range is inspected per commit.

## Checklist

- [ ] Reviewer returns a schema-checked verdict with reviewed commit, verdict, findings and scope (R1)
- [ ] Full reviewed commit SHA recorded; the merge gate refuses without a valid approving record at the head commit (R2)
- [ ] Any later commit invalidates the approval unless it touches only the allowlist, checked with `git diff --no-renames` (R3)
- [ ] The validator comes from the default branch and never executes the change's code (R4)
- [ ] The validator fails closed on malformed input and refuses with top-severity findings open (R5)
- [ ] Review request and raw reviewer result committed with the record (R6)
- [ ] The record states authenticated or tamper-evident, with an identity independent of the author for the former (R7)
- [ ] No in-scope finding is open at approval; a critical or important finding introduced or worsened by the change blocks, a pre-existing one carries with a disposition and tracker id, an owner-needed one blocks until the owner records a decision with a tracker id, and a minor or nit finding closes recorded, deferred (R8)
