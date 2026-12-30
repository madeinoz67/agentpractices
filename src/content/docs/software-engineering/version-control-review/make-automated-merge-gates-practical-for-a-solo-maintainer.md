---
title: Make automated merge gates practical for a solo maintainer
description: "Keep a one-person repository merging: agent pull requests under an automation identity, an owner-only bypass on required review, attributed commits, a one-round review cap, and the live gate verified end to end."
id: BP-0191
domain: D.SWE.VCS
type: guideline
roles: [implementer, reviewer, orchestrator]
stage: [build, verify]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7]
updated: 2026-12-30
reviewed: 2026-12-30
review_by: 2027-06-30
related: [BP-0036, BP-0078, BP-0125, BP-0187, BP-0188, BP-0190]
superseded_by: null
sources:
  - title: GitHub Docs — Reviewing proposed changes in a repository
    url: https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/reviewing-proposed-changes-in-a-repository
    note: the author of a pull request cannot approve their own pull request — the platform fact behind rule R1's separate automation identity
  - title: GitHub Docs — Available rules for rulesets
    url: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets
    note: the required-review rule, the unattributed-change extra-approval rule and bypass actors — the rules rules R2 and R3 configure and rule R7 verifies
  - title: GitHub Docs — Creating rulesets for a repository
    url: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository
    note: repository role bypass actors and their modes — the escape hatch rule R3 requires, documented as owner-only
  - title: GitHub Docs — REST API endpoints for rules
    url: https://docs.github.com/en/rest/repos/rules
    note: reading the live ruleset, its pull_request rule parameters and its bypass_actors — how rule R7 verifies the effective gate; the page also documents that bypass_actors is returned only to a caller with write access, which is who must run the check
  - title: agentpractices issue #374 — a one-person repository deadlocks its own merge path
    url: https://github.com/madeinoz67/agentpractices/issues/374
    note: an incident where a one-hour approval-automation change ran all day across ten review rounds while the pull request backlog grew to twelve and each control was individually justified; behind rules R5 and R6
---

## Rules

### Identities GitHub can check

1. **MUST** open every agent pull request under an automation identity distinct from the human approver — a GitHub App or a bot account — and confirm the pull request's author is that identity before asking for review; never open an agent pull request with the owner's login, because GitHub does not let the author of a pull request approve it.
2. **MUST** attribute automated commits to a GitHub-linked identity — a verified email or the account's noreply address — before enabling a rule that requires extra approval for unattributed changes, and verify on a real commit that GitHub shows a linked author for it, not null.

### The owner's escape hatch

3. **MUST** give a single-owner repository an explicit owner or admin emergency bypass on the required-review ruleset — a RepositoryRole bypass actor in pull-request bypass mode — and document that only the owner uses it; a required-review rule with no bypass deadlocks a one-person repository, because the one person who can approve is also the author.
4. **MUST NOT** let an agent use the owner bypass, approve its own pull request, or merge past the owner-controlled gate: the bypass is human-only.

### Keep review bounded

5. **MUST** cap review rounds: fix the blocking findings and stop — a low or nit finding must not force another round — and run one reviewer lane at the ready head unless the owner asks for more; [BP-0036](/software-engineering/version-control-review/review-agent-written-changes/) rule 10 bounds the fix-and-re-review loop itself.
6. **SHOULD** treat a growing backlog and blown-out per-task cycle time as an over-engineering signal — agent best practices exist to make agents more efficient, reliable and safe, balanced against usability and agility — so when adding a control makes time to merge worse or the backlog grows, simplify or remove a merge gate, such as a required-review count, an extra-approval rule or a review lane, before adding another review round; [BP-0190](/operations/evaluation/score-agent-and-factory-effectiveness-with-a-small-outcome/) rule 9 owns detecting the signal by gate and [BP-0188](/operations/observability/make-the-work-backlog-observable-count-it-age-it-alarm-on-it/) owns counting and ageing the backlog.

### Verify the gate live

7. **MUST** verify the live merge gate end to end on a minimal pull request before building approval automation — the pull request author identity, the required checks, the approval count, any unattributed-change extra-approval rule, the bypass actors and the allowed merge methods — read from the live API rather than assumed from a ruleset file.

## When to apply

A one-person repository that automates its merge path can deadlock against its own owner. GitHub does not
let the author of a pull request approve it, so an agent pull request opened with the owner's login greys
out the Approve button and waits for an approval that cannot come. A ruleset that requires an approving
review and carries no bypass leaves nobody who can approve, because the only reviewer is the author. A
rule that requires extra approval for unattributed changes blocks every agent commit authored with an
unlinked email. And when the gate does open, review rounds pile on: a one-hour change runs all day across
ten rounds while the backlog grows, and every single control was individually justified.

Apply these rules wherever one person owns the merge path and agents open pull requests into it: a personal
repository with an agent fleet, a solo-maintained open-source project, or a single-owner automation
repository. A team repository with several possible approvers does not deadlock the same way, and the
escape hatch matters less there.

These rules keep the gate practical without removing it. The automation gets its own identity so the owner
can approve (R1, R2); the owner keeps a documented, human-only bypass so the repository can never deadlock
(R3, R4); review is bounded to blocking findings with one lane (R5); worsening flow is read as a signal to
simplify a gate, not to add a round (R6); and the live gate is verified end to end before any approval
automation is built on top of it (R7).

The neighbouring practices each own one lane: [BP-0078](/software-engineering/version-control-review/agents-never-push-to-main/)
owns the issue, branch and pull request discipline and the credentials that cannot bypass; [BP-0187](/software-engineering/version-control-review/bind-each-review-approval-to-the-exact-commit-and-let-the/)
owns binding each approval to the exact commit it reviewed; [BP-0125](/software-engineering/release-engineering/keep-approval-merge-and-deploy-as-separate-gates/)
owns keeping approval, merge and deploy as separate gates; [BP-0036](/software-engineering/version-control-review/review-agent-written-changes/)
owns the review itself.

## Procedure

1. Create the automation identity (R1): a GitHub App installed on the repository, or a bot account with
   write access, distinct from the owner. Open a first minimal pull request with it and confirm
   `gh pr view <number> --json author` reports the App or bot login, never the owner's.
2. Make automated commits attributable (R2): set the committer email to the account's verified address
   or its noreply address, then on a real commit read
   `gh api repos/<owner>/<repo>/commits/<sha> --jq .author.login` and require a non-null login before
   enabling the unattributed-change rule in the ruleset.
3. Configure the required-review ruleset (R3): require one approving review, add the RepositoryRole
   bypass actor in pull-request bypass mode for the admin role, and document in the repository's
   contributor or operations doc that the bypass is the owner's emergency exit and nobody else's.
4. Verify the live gate (R7) on that minimal pull request before writing any approval automation: walk
   the author identity, the required checks, the approval count, the unattributed-change rule, the
   bypass actors and the allowed merge methods, reading each from `gh api repos/<owner>/<repo>/rulesets`
   as a caller with write access — a read-only caller silently gets `bypass_actors: null` — and behave
   as each actor to confirm who the gate blocks and who it lets through.
5. Run review bounded (R5): one reviewer lane at the ready head; fix blocking findings across as many
   local commits as needed before asking again; record a low or nit finding on the pull request instead
   of forcing another round; stop when no blocking finding is open and hand the merge to the owner.
6. Watch the flow signals (R6): when the backlog grows or time to merge worsens after a gate was added,
   the owner simplifies or removes that gate first — lower the required-review count, drop an
   extra-approval rule, remove a review lane — and checks that escaped defects did not worsen, before
   any new control or review round is added.

## Examples

The live gate as the API reports it (R7) — the pull-request rule, its parameters and the bypass actors,
read as a caller with write access:

```sh
gh api repos/OWNER/REPO/rulesets --jq '.[] | {id, name, enforcement}'
gh api repos/OWNER/REPO/rulesets/RULESET_ID \
  --jq '{bypass_actors, rules: [.rules[] | select(.type == "pull_request") | .parameters]}'
```

```json
{
  "bypass_actors": [
    { "actor_id": 234, "actor_type": "RepositoryRole", "bypass_mode": "pull_request" }
  ],
  "rules": [
    {
      "type": "pull_request",
      "parameters": {
        "required_approving_review_count": 1,
        "require_extra_approval_for_unattributed_changes": true,
        "dismiss_stale_reviews_on_push": true,
        "require_last_push_approval": false,
        "required_review_thread_resolution": true,
        "allowed_merge_methods": ["merge", "squash", "rebase"]
      }
    }
  ]
}
```

The author and attribution checks (R1, R2) on a real pull request and a real commit:

```sh
# The pull request's author must be the automation identity, not the owner.
gh pr view 42 --json author --jq .author.login

# The commit's GitHub author must be linked (non-null) before the
# unattributed-change rule is enabled.
gh api repos/OWNER/REPO/commits/1a2b3c4 \
  --jq '{login: .author.login, email: .commit.author.email}'

# The email the next commit will present — check it before committing,
# not after the merge is blocked.
git config user.email
```

What the deadlock looks like when it is read live: the same API call with no bypass configured and
approvals required returns `"bypass_actors": null` and
`"required_approving_review_count": 1` — an agent-authored pull request now needs an approval
from the one person who is also its author. That pair of values on a single-owner repository is the
deadlock; fix it by adding the owner bypass actor (R3), not by opening the pull request with the
owner's login.

## Anti-patterns

- **An agent pull request opened with the owner's login.** Approve is greyed out for the author; the
  pull request waits on an approval that cannot come (R1).
- **Enabling extra approval for unattributed changes before the commits are linked.** Every agent
  commit with an unlinked email then needs an extra approval nobody can give; the pull request shows
  `author: null` on its commits (R2).
- **A required-review rule with no bypass on a one-person repository.** The owner is the only possible
  approver and also the author; every merge deadlocks until the ruleset is edited under pressure (R3).
- **Trusting the ruleset file over the live API.** The file and the effective gate drift — history
  versions, evaluation mode, actors changed in the UI — and automation built on the file skips the
  real requirement. A read-only caller also gets `bypass_actors: null` and cannot see the escape hatch
  it is checking for (R7).
- **Another review round for nit findings.** Each round re-reads the whole change; a one-hour change
  takes a day and the backlog grows while it loops (R5).
- **A bypass an agent can reach, or auto-merge on a green check.** Green required checks plus an
  enabled auto-merge merge the pull request without the owner; the bypass is the owner's emergency
  exit and stays human-only (R4).
- **Answering slow flow with more control.** When time to merge worsens right after a gate was added,
  the first move is to simplify or remove that gate, not to add an approver, a lane or another round (R6).

## Checklist

- [ ] Agent pull requests are opened by a distinct App or bot identity, confirmed on the pull request's author field, never the owner's login (R1)
- [ ] Automated commits carry a verified or noreply address, and a real commit shows a linked GitHub author before any unattributed-change rule is enabled (R2)
- [ ] The required-review ruleset carries a RepositoryRole bypass actor in pull-request mode, documented as the owner's emergency exit only (R3)
- [ ] No agent uses the owner bypass, approves its own pull request, merges past the owner-controlled gate, or enables auto-merge that would (R4)
- [ ] Review rounds are capped: blocking findings fixed, low or nit findings recorded, one reviewer lane at the ready head unless the owner asks for more (R5)
- [ ] A growing backlog or worsening cycle time after a gate was added triggers simplifying or removing that gate before adding control (R6)
- [ ] The live gate was verified end to end on a minimal pull request — author, checks, approvals, extra-approval rules, bypass actors, merge methods — read from the live API by a write-access caller (R7)
