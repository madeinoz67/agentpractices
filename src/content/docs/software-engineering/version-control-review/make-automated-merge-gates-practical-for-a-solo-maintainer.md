---
title: Make automated merge gates practical for a solo maintainer
description: "Keep a one-person repository merging: agent pull requests under an automation identity, an owner-only bypass on required review, attributed commits, bounded review, and the live gate verified end to end."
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
    note: the required-review rule and bypass actors rules R3 and R7 work with, and the real scope of the unattributed-Copilot extra-approval setting rule R7 checks — Copilot-opened pull requests not attributed to a person, on by default, no effect when the ruleset requires zero approvals
  - title: GitHub Docs — Creating rulesets for a repository
    url: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository
    note: the bypass list and its pull-request-only mode — how the escape hatch rule R3 requires is granted in the repository settings, documented as owner-only
  - title: GitHub Docs — Automatically merging a pull request
    url: https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/automatically-merging-a-pull-request
    note: auto-merge merges only when all required reviews are met and all required status checks have passed — so it skips the owner only on a gate that requires no approvals, the R4 anti-pattern
  - title: GitHub Docs — REST API endpoints for rules
    url: https://docs.github.com/en/rest/repos/rules
    note: reading the active branch rules and the live ruleset's pull_request parameters and bypass_actors — how rule R7 verifies the effective gate; the page documents the bypass actor entry rule R3 prefers, the `User` actor type with the owner's numeric user id, alongside the other actor types; it also documents that bypass_actors is returned only to a caller with write access, so a null read means unknown rather than absent
  - title: agentpractices issue #374 — a one-person repository deadlocks its own merge path
    url: https://github.com/madeinoz67/agentpractices/issues/374
    note: an incident where a one-hour approval-automation change ran all day across ten review rounds while the pull request backlog grew to twelve and each control was individually justified; behind rules R5 and R6
---

## Rules

### Identities GitHub can check

1. **MUST** open every agent pull request under an automation identity distinct from the human approver — a GitHub App or a bot account — and confirm the pull request's author is that identity before asking for review; never open an agent pull request with the owner's login, because GitHub does not let the author of a pull request approve it.
2. **MUST** attribute automated commits to a GitHub-linked identity — a verified email or the account's noreply address — so GitHub resolves a named author for every automated commit and the audit trail and records show who or what made each change; verify on a real commit that GitHub shows a linked author for it, not null.

### The owner's escape hatch

3. **MUST** give a single-owner repository an explicit owner emergency bypass on the required-review ruleset — a `User` bypass actor that names the owner, in pull-request bypass mode, the named-person break-glass [BP-0078](/software-engineering/version-control-review/agents-never-push-to-main/) rule 11 asks for — and document that only the owner uses it; the admin `RepositoryRole` actor is a fallback, and it covers every admin credential, so prefer the named user. A required-review rule with no bypass deadlocks the pull requests the owner authors — their own changes, and any agent pull request opened with the owner's login — because the author cannot approve their own pull request and nobody else can; pull requests the automation identity opens stay approvable by the owner, which is the baseline BP-0078 configures with one required approval and an empty bypass list.
4. **MUST NOT** let an agent use the owner bypass, approve its own pull request, or merge past the owner-controlled gate: the bypass is human-only.

### Keep review bounded

5. **MUST** cap review rounds: fix the blocking findings and stop, and run one reviewer lane at the ready head unless the owner asks for more; a finding at the lowest severity of [BP-0006](/operations/evaluation/evaluate-agent-output/)'s scheme — minor, or an ungraded nit — must not force another round: close it as recorded, deferred, with the disposition and a tracker id on the finding, which leaves it not open. A critical or important finding follows [BP-0036](/software-engineering/version-control-review/review-agent-written-changes/) rule 11: one introduced or worsened by the change always blocks, a pre-existing one may be carried with the disposition and a tracker id recorded on it, and one that needs the owner blocks until the owner's decision is recorded with a tracker id, which an agent must not record itself; [BP-0036](/software-engineering/version-control-review/review-agent-written-changes/) rule 10 bounds the fix-and-re-review loop itself.
6. **SHOULD** treat a growing backlog and blown-out per-task cycle time as an over-engineering signal — agent best practices exist to make agents more efficient, reliable and safe, balanced against usability and agility — so when adding a control makes time to merge worse or the backlog grows, simplify or remove a merge gate, such as a required-review count, an extra-approval rule or a review lane, before adding another review round; [BP-0190](/operations/evaluation/score-agent-and-factory-effectiveness-with-a-small-outcome/) rule 9 owns detecting the signal by gate and [BP-0188](/operations/observability/make-the-work-backlog-observable-count-it-age-it-alarm-on-it/) owns counting and ageing the backlog.

### Verify the gate live

7. **MUST** verify the live merge gate end to end on a minimal pull request before building approval automation — the pull request author identity, the required checks, the approval count, the unattributed-Copilot extra-approval setting and whether it can touch this repository's pull requests, the bypass actors and the allowed merge methods — read from the live API rather than assumed from a ruleset file: `rules/branches/<default>` for every active rule on the branch whatever level configured it, and the rulesets call for the bypass actors.

## When to apply

A one-person repository that automates its merge path can deadlock against its own owner. GitHub does not
let the author of a pull request approve it, so an agent pull request opened with the owner's login greys
out the Approve button and waits for an approval that cannot come. A ruleset that requires an approving
review and carries no bypass does the same to any pull request the owner authors, their own changes
included, because the author is the only possible approver. Commits pushed with an unlinked email show a
null author in GitHub's records, which quietly erases who made each change from the audit trail. And when
the gate does open, review rounds pile on: a one-hour change runs all day across ten rounds while the
backlog grows, and every single control was individually justified.

Apply these rules wherever one person owns the merge path and agents open pull requests into it: a personal
repository with an agent fleet, a solo-maintained open-source project, or a single-owner automation
repository. A team repository with several possible approvers does not deadlock the same way, and the
escape hatch matters less there.

These rules keep the gate practical without removing it. The automation gets its own identity so the owner
can approve, and commits stay attributed so the records name an author (R1, R2); the owner keeps a
documented, human-only bypass so an owner-authored pull request can never deadlock the repository (R3, R4);
review is bounded to blocking findings with one lane (R5); worsening flow is read as a signal to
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
   `gh api repos/<owner>/<repo>/commits/<sha> --jq .author.login` and require a non-null login, so the
   audit trail and the records name an author for every automated commit.
3. Configure the required-review ruleset (R3): require one approving review, add a `User` bypass actor
   that names the owner in pull-request bypass mode — the admin `RepositoryRole` actor is the fallback,
   and it covers every admin credential — and document in the repository's contributor or operations
   doc that the bypass is the owner's emergency exit and nobody else's.
4. Verify the live gate (R7) on that minimal pull request before writing any approval automation: walk
   the author identity, the required checks, the approval count, the unattributed-Copilot extra-approval
   setting, the bypass actors and the allowed merge methods. Read the active rules for the branch with
   `gh api repos/<owner>/<repo>/rules/branches/main` — it returns every active rule whatever level
   configured it, organisation rulesets included — and read the bypass actors from
   `gh api repos/<owner>/<repo>/rulesets/RULESET_ID` as a caller with ruleset write access: the field is
   hidden from callers without it, so a null there means unknown, not absent — re-check with write access
   before concluding no bypass exists. Behave as each actor to confirm who the gate blocks and who it
   lets through.
5. Run review bounded (R5): one reviewer lane at the ready head; fix blocking findings across as many
   local commits as needed before asking again; close a minor or nit finding as recorded, deferred, with
   a disposition and tracker id on the pull request instead of forcing another round; stop when no
   blocking finding is open and hand the merge to the owner.
6. Watch the flow signals (R6): when the backlog grows or time to merge worsens after a gate was added,
   the owner simplifies or removes that gate first — lower the required-review count, drop an
   extra-approval rule, remove a review lane — and checks that escaped defects did not worsen, before
   any new control or review round is added.

## Examples

The live gate as the API reports it (R7) — every active rule on the branch whatever level configured it,
then the ruleset's bypass actors as a caller with write access:

```sh
# All active rules on the branch, including organisation-level rulesets.
gh api repos/OWNER/REPO/rules/branches/main \
  --jq '[.[] | {type, ruleset_source_type, ruleset_source, ruleset_id}]'

# The ruleset's bypass actors and pull-request parameters — write access needed
# to see bypass_actors at all.
gh api repos/OWNER/REPO/rulesets --jq '.[] | {id, name, enforcement}'
gh api repos/OWNER/REPO/rulesets/RULESET_ID \
  --jq '{bypass_actors, rules: [.rules[] | select(.type == "pull_request") | .parameters]}'
```

```json
{
  "bypass_actors": [
    { "actor_id": 987654321, "actor_type": "User", "bypass_mode": "pull_request" }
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

The `actor_id` here is a placeholder: use the owner's numeric user id, which the `User` actor type
requires. Prefer this named-user actor over the admin `RepositoryRole` actor (R3) — the role actor
covers every admin credential, not one named person.

The author and attribution checks (R1, R2) on a real pull request and a real commit:

```sh
# The pull request's author must be the automation identity, not the owner.
gh pr view 42 --json author --jq .author.login

# The commit's GitHub author must be linked (non-null), so the records
# name who or what made the change.
gh api repos/OWNER/REPO/commits/1a2b3c4 \
  --jq '{login: .author.login, email: .commit.author.email}'

# The email the next commit will present — check it before committing,
# not after the null author reaches the records.
git config user.email
```

Reading the deadlock live takes a caller with ruleset write access, because `bypass_actors` is hidden
from callers without it: from such a caller, `null` means unknown, not absent — re-check with write
access before concluding there is no bypass. With write access, the signature of the deadlock is a
pull request whose author is the owner's login, `"required_approving_review_count": 1` and an empty
bypass list: the one person who can approve is the author. Fix it by adding the owner bypass actor
(R3) and opening agent pull requests under the automation identity (R1). A pull request the
automation identity opens under the same ruleset is not deadlocked — the owner can approve it, which
is the baseline BP-0078 configures.

## Anti-patterns

- **An agent pull request opened with the owner's login.** Approve is greyed out for the author; the
  pull request waits on an approval that cannot come (R1).
- **Unlinked commit emails.** A commit pushed with an unlinked email shows a null author in GitHub's
  records, erasing who made the change from the audit trail. The extra-approval setting will not catch
  it: it applies to Copilot-opened pull requests not attributed to a person, and only when the ruleset
  requires approvals at all (R2).
- **A required-review rule with no bypass for owner-authored pull requests.** A pull request the owner
  authors — their own change, or an agent pull request opened with the owner's login — deadlocks,
  because the author is the only possible approver. Pull requests the automation identity opens are
  not deadlocked by the same ruleset (R3).
- **Trusting the ruleset file over the live API.** The file and the effective gate drift — history
  versions, evaluation mode, actors changed in the UI — and automation built on the file skips the
  real requirement. A caller without ruleset write access also sees `bypass_actors: null` whether or
  not a bypass exists, and cannot check the escape hatch it is looking for (R7).
- **Another review round for nit findings.** Each round re-reads the whole change; a one-hour change
  takes a day and the backlog grows while it loops. Close a minor or nit finding as recorded, deferred
  instead (R5).
- **A bypass an agent can reach, or auto-merge where no approval is required.** Auto-merge waits for
  required reviews and checks; it skips the owner only when the gate requires zero approvals — then
  green checks merge the pull request with no person in the loop. The bypass is the owner's emergency
  exit and stays human-only (R4).
- **Answering slow flow with more control.** When time to merge worsens right after a gate was added,
  the first move is to simplify or remove that gate, not to add an approver, a lane or another round (R6).

## Checklist

- [ ] Agent pull requests are opened by a distinct App or bot identity, confirmed on the pull request's author field, never the owner's login (R1)
- [ ] Automated commits carry a verified or noreply address, and a real commit shows a linked GitHub author, not null (R2)
- [ ] The required-review ruleset carries a `User` bypass actor naming the owner in pull-request mode (admin `RepositoryRole` only as the fallback), documented as the owner's emergency exit only (R3)
- [ ] No agent uses the owner bypass, approves its own pull request, merges past the owner-controlled gate, or enables auto-merge on a gate that requires no approval (R4)
- [ ] Review rounds are capped: blocking findings fixed, minor or nit findings closed recorded, deferred with a disposition and tracker id, one reviewer lane at the ready head unless the owner asks for more (R5)
- [ ] A growing backlog or worsening cycle time after a gate was added triggers simplifying or removing that gate before adding control (R6)
- [ ] The live gate was verified end to end on a minimal pull request — author, checks, approvals, the extra-approval setting, bypass actors, merge methods — branch rules read from `rules/branches/main` and bypass actors read by a write-access caller (R7)
