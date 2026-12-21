---
title: Give every feature flag an owner, a metric and a removal condition
description: Create each flag with a named owner, a metric and a removal condition, enforce the condition with a check, and delete the flag when the behaviour becomes permanent.
id: BP-0147
domain: D.SWE.REL
type: guideline
roles: [implementer, reviewer, orchestrator]
stage: [build, verify, operate]
status: draft
version: 2.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9]
updated: 2026-12-04
reviewed: 2026-12-04
review_by: 2027-06-03
related: [BP-0102, BP-0104, BP-0125]
superseded_by: null
sources:
  - title: Martin Fowler — Feature Toggles (aka Feature Flags)
    url: https://martinfowler.com/articles/feature-toggles.html
    note: Categorises toggles by longevity and dynamism, and prescribes a toggle removal task opened when a release toggle is created, expiry dates, and time-bomb tests that fail when a flag outlives its expiry; behind rules 1, 2, 3 and 8.
  - title: Railway — Your AI wants to nuke your database
    url: https://blog.railway.com/p/your-ai-wants-to-nuke-your-database
    note: The platform's own account of an agent deleting a customer's production volume and its backups in about nine seconds, and the 48-hour soft delete Railway added after it; the incident behind the blast-radius argument in the introduction and rules 4 and 6.
---

A flag is the cheapest way to ship something risky: merge it dark, switch it on when it is ready, switch it off if it misbehaves. The cost arrives later. The flag stays after the behaviour becomes permanent, so the code keeps two paths where it needs one, every reader has to work out which path is live, and the only person who knows whether it is safe to delete has left the thread. An agent makes this worse in a specific way: it will add a flag on request and it will never be around when the flag should go, because the request that produced it and the decision to remove it are months apart.

The rules below make a flag a thing with a lifetime rather than a switch nobody owns. Three fields at creation, a check that enforces the exit instead of a reminder that someone will forget, and a definition of done that includes deleting the flag. The same machinery is what makes a flag worth having: a change you can turn off in seconds is a change you can ship without a review meeting, and a flag you cannot delete safely is a change you can never finish.

## Rules

1. **MUST** give every feature flag three fields at creation: an owner (a named person, not a team), a metric that says whether the flag is working, and a removal condition (a date or a named event after which the flag is deleted).
2. **MUST** open the removal task in the same change that adds the flag, so a flag cannot be created without its exit.
3. **MUST** enforce the removal condition with a check rather than a reminder: a scheduled report or a test that fails, naming every flag past its removal condition.
4. **MUST** ship an unfinished or risky change dark behind a flag rather than on a long-lived branch, so it merges and can be switched off without a revert.
5. **MUST** record each flag's default state, the rule that turns it on (segment, percentage, environment) and who may flip it.
6. **MUST** delete the flag, its dead branch and the state the flag stored, in the same change that makes the new behaviour permanent, and record the deletion, rather than leaving the flag switched on forever or its data behind.
7. **MUST** state in the change's evidence what was tested with the flag on and with it off, before the flag is defaulted on.
8. **SHOULD** hold a cap on live flags per repository and treat reaching it as a signal to clean up, not to raise the cap.
9. **MUST** make the removal condition machine-readable, so a cleanup job can act on it without a person reading the flag list.

## When to apply

Use it for every flag that can reach production, whoever wrote it. It matters most where agents ship continuously and no single person reviews every change, because the flag inventory is exactly the kind of slow accumulation that no individual change is responsible for.

A flag used as a kill switch for a risky migration is the clearest case: it is the thing that makes the change reversible, so its own lifetime has to be governed. A permanent operational toggle, such as a maintenance mode that a human deliberately keeps, is not a feature flag under this practice; record it separately as an operational control with its own owner.

Do not build a flag system for a one-off script, or for a change that ships and is complete in a day. Two branches in a code path are cheaper than a flag and its paperwork. And do not use a flag to avoid deciding: a flag that stays at 10 percent for a year has become the decision.

## Procedure

1. Register the flag in one place the repository can read: a YAML, JSON or TOML file, or a table in the flag service's own API, with the three fields and nothing optional.
2. Open the removal task as part of the same pull request, linked from the registration.
3. Wire the flag through the code path so that its off state is the current behaviour, and the on state is the new one.
4. Record in the pull request what was exercised with the flag on and with it off.
5. Run one automated check over the register: every flag past its removal condition, every flag with no owner, every flag older than the cap allows.
6. Promote the flag in steps (internal, then a percentage, then all) and read the metric after each step.
7. When the metric holds, delete the flag and the off branch in one change, and close the removal task.
8. Review the register on a cadence and remove entries whose code is gone.

## Examples

A release toggle for a new checkout screen, declared in a code registry that only code review can change:

```ts
export const featureFlagDefinitions = [
  {
    key: 'checkout_v2',
    owner: 'alex.moreau',
    description: 'New checkout screen, replacing the single-page form.',
    defaultEnabled: false,
    defaultAudience: 'internal',
    successMetric: {
      eventType: 'checkout_completed',
      measure: 'event_count',
      goal: 'increase',
      hypothesis: 'The staged screen completes more checkouts than the one-page form.',
    },
    removeWhen: 'All accounts are on v2; delete the flag and its gate sites.',
    reviewBy: '2027-03-01',
  },
]
```

The `owner` field is this practice's addition. A registry can enforce a metric and a removal condition without it, and the reference implementation does. It is recorded here because a metric and a date do not answer the question the removal actually asks, which is who decides.

Adding or removing a key is a code review. Dropping a key leaves the rows that hold its runtime state behind, visible as stale until someone deletes them, so the removal has a second half.

The check that enforces the exit, as a test that fails CI:

```ts
// registry.node.test.ts
import { featureFlagDefinitions } from './registry.ts'

test('no flag is past its reviewBy date', () => {
  const now = new Date()
  const expired = featureFlagDefinitions.filter(
    (f) => f.reviewBy && new Date(f.reviewBy) < now,
  )
  expect(expired.map((f) => f.key)).toEqual([])
})
```

The test catches an expired date at the next pull request. A scheduled job catches the ones whose removal condition is a named event, because no date will ever pass. Between the two, a flag cannot quietly outlive its condition.

A kill switch for a schema migration: the migration runs behind `accounts_backfill_v2`, the flag's removal condition is "the old column is dropped", and the migration is not finished until the column is gone and the flag with it.

## Anti-patterns

- Creating the flag in one pull request and promising the removal task "next sprint".
- Removing a flag by setting it permanently on and leaving the branch, which is how a flag becomes a permanent conditional.
- Recording an owner as a team name, so nobody in particular turns it off.
- Measuring nothing, so the flag defaults on because nobody can show that it hurt.
- Letting an agent add flags because the register is not part of the change it is asked to produce.
- Treating a long-lived flag as free. Each one is a branch in a code path that every reader has to reason about.

## Checklist

- [ ] The flag has a named person as owner
- [ ] The flag has a metric that says whether it is working
- [ ] The flag has a removal condition that is a date or a named event
- [ ] The removal task was opened in the same change that added the flag
- [ ] A check fails when a flag passes its removal condition
- [ ] The change merged dark behind the flag rather than on a long-lived branch
- [ ] The default state, the rollout rule and who may flip the flag are recorded
- [ ] The flag and its dead branch were deleted when the behaviour became permanent
- [ ] The change records what was tested with the flag on and with it off
- [ ] The removal condition is machine-readable
