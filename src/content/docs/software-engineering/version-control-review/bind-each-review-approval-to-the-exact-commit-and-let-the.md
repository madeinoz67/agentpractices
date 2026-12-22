---
title: Bind each review approval to the exact commit and let the merge gate enforce it
description: "Make a review approval machine-checkable: schema-checked verdict bound to the reviewed commit SHA, merge-gate enforcement from the default branch's own validator, fail-closed parsing."
id: BP-0187
domain: D.SWE.VCS
type: guideline
roles: [reviewer, implementer, orchestrator]
stage: [build, verify]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8]
updated: 2026-12-22
reviewed: 2026-12-22
review_by: 2027-06-22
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
3. **MUST** invalidate the approval when any commit follows the reviewed commit, except commits that touch only an explicit, minimal allowlist — the record, its artifact and declared state files — and compute that diff with rename detection off (`git diff --no-renames`).

### Validation the change cannot reach

4. **MUST** validate the approval record with the default branch's own validator, never a copy from the change under review ([BP-0075](/security-safety/supply-chain/keep-repositories-safe-for-agents/) rule 10), and without executing the change's code.
5. **MUST** fail closed in that validator on malformed input — a missing required member, duplicate keys or sections, wrong types, unknown keys, or newlines in a value rendered into the record — and refuse approval while a finding at the top two severities is open, as [BP-0036](/software-engineering/version-control-review/review-agent-written-changes/) rule 8 requires.

### Evidence and independence

6. **SHOULD** commit the review request and the reviewer's raw structured result with the record so the approval can be reproduced, and derive the reviewer's model family from the provider-reported model id, not from the requested alias ([BP-0053](/multi-agent-systems/coordination-handoff/prevent-error-amplification/)).
7. **MUST** state whether an approval is authenticated or only tamper-evident: a record the change's own author session can write is evidence, not independent approval, until an identity separate from the author signs it ([BP-0043](/multi-agent-systems/communication-protocols/communicate-between-agents/) rule 3).

### Open findings

8. **SHOULD** refuse approval while any in-scope finding is open; carry a finding only when it is pre-existing on the default branch or needs the owner, with the disposition and a tracker id recorded on the finding.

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
3. The merge gate, a required check running the default branch's workflow (R4), reads the
   record at the pull request's head commit, validates it fail-closed (R5), checks that
   every commit after the reviewed one touches only the allowlist (R3, `git diff
   --no-renames`), and reports the verdict the ruleset's required check can gate on (R2).
4. The record states its authentication: who or what signed the verdict, and whether that
   identity is independent of the change's author (R7).
5. Open findings at the top two severities block the approval (R5); other in-scope
   findings block too unless they carry a recorded disposition (R8).

## Examples

A schema-checked verdict the reviewer returns:

```json
{
  "reviewed_commit": "f453fe6e8fed92dbd44bb27edbbcaee0805ea33d",
  "verdict": "approve",
  "scope": ["src/content/docs/**", "CHANGELOG.md"],
  "findings": [
    { "severity": "low", "status": "open", "note": "example wording could tighten", "tracker": "" }
  ],
  "authentication": { "kind": "authenticated", "identity": "reviewer-bot@factory" }
}
```

A merge-gate check that reads the default branch's validator, not the change's:

```yaml
# .github/workflows/merge-gate.yml — lives on the default branch
permissions: {}
jobs:
  approval-gate:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with: { fetch-depth: 0, persist-credentials: false }
      - run: bun scripts/validate-approval.ts --head "${{ github.sha }}"
```

The allowlist check the gate runs for commits after the reviewed one:

```sh
git diff --no-renames "$REVIEWED_COMMIT" "$HEAD_SHA" -- \
  ':!docs/reviews' ':!*.approved.json' ':!.agent-state'
```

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

## Checklist

- [ ] Reviewer returns a schema-checked verdict with reviewed commit, verdict, findings and scope (R1)
- [ ] Full reviewed commit SHA recorded; the merge gate refuses without a valid approving record at the head commit (R2)
- [ ] Any later commit invalidates the approval unless it touches only the allowlist, checked with `git diff --no-renames` (R3)
- [ ] The validator comes from the default branch and never executes the change's code (R4)
- [ ] The validator fails closed on malformed input and refuses with top-severity findings open (R5)
- [ ] Review request and raw reviewer result committed with the record (R6)
- [ ] The record states authenticated or tamper-evident, with an identity independent of the author for the former (R7)
- [ ] No in-scope finding is open at approval unless it carries a disposition and tracker id (R8)
