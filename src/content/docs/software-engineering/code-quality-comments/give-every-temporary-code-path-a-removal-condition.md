---
title: Give every temporary code path a removal condition
description: Mark every legacy branch, compatibility shim and fallback with a concrete removal condition, fail a check when it passes, and delete the path and its marker together.
id: BP-0155
domain: D.SWE.QLT
type: guideline
roles: [implementer, reviewer]
stage: [build, verify]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7]
updated: 2026-12-04
reviewed: 2026-12-04
review_by: 2027-06-04
related: [BP-0147, BP-0054, BP-0105]
superseded_by: null
sources:
  - title: kody-hq/kody — REVIEW.md
    url: https://github.com/kody-hq/kody/blob/main/REVIEW.md
    note: "Names the rule directly: a reviewer must flag a legacy, compatibility or fallback path without a `Remove when:` line; behind rules 1 and 2."
  - title: Martin Fowler — Feature Toggles (aka Feature Flags)
    url: https://martinfowler.com/articles/feature-toggles.html
    note: "The same principle at the flag level: a removal task opened when the mechanism is created, expiry dates, and a test that fails when it outlives them; generalised here to any temporary path, behind rules 2 and 4."
---

Almost nothing is written as permanent. A shim is added because a client still sends the old field. A fallback exists because one provider had an outage. A branch is kept because a migration has not finished. Each is written as temporary, in a hurry, with the intention of removing it once the reason is gone.

Then the reason goes and the path stays. Nobody remembers which of the four fallbacks still matters, so nobody deletes any of them, and a reader cannot tell a path that is load-bearing from one that is dead weight. Agents make it worse in both directions: they copy the nearest pattern, so a temporary path becomes the template, and they will not remove something they cannot prove is unused.

The fix is small and mostly mechanical: a temporary path carries the condition under which it dies, the condition is checkable, and the check is what makes the deletion happen.

## Rules

1. **MUST** mark every temporary path, meaning a legacy branch, a compatibility shim, a fallback or a migration shim, with a removal condition at the point it is written.
2. **MUST** make the removal condition concrete: a named event or a date after which the path is deleted.
3. **MUST** reference the removal condition from one place an agent or reviewer can read without grepping, such as the change that added it or a catalogue of temporary paths.
4. **MUST** fail a check when a removal condition has passed, rather than relying on a reader to notice it.
5. **MUST** delete the path and its marker in the same change, so a removed shim leaves nothing behind.
6. **MUST NOT** mark a path temporary without a condition; "temporary" and "for now" with no condition are a comment, not a condition.
7. **SHOULD** derive the list of temporary paths from the markers and review it on a cadence.

## When to apply

Use it for anything written to serve a condition that will stop being true: a client on an old contract, a migration in progress, a provider that is expected to recover, a dependency awaiting an upstream fix.

It pays most in a codebase agents change, because the markers are the only thing that tells an agent a path may be removable, and the check is the only thing that makes removal happen rather than becoming somebody's intention.

Do not apply it to a deliberate, permanent choice, such as a public API that will be supported indefinitely. That is not a temporary path, and marking it temporary is worse than leaving it alone: it invites a future agent to delete something that is load-bearing.

## Procedure

1. When you write the path, write the condition with it, in a fixed marker form so it can be found by a search.
2. Make the condition an event or a date, not a mood. "When the v1 clients are gone" is checkable only if something can count v1 clients; if nothing can, use a date and a review.
3. Open the removal task, or add the row to the catalogue, in the same change.
4. Add the check that lists or fails on expired conditions.
5. On removal, delete the path and the marker in the same change, and close the task or drop the row.
6. Review the list on the cadence, and either extend a condition deliberately or remove the path.

## Examples

A compatibility shim with a condition a reader can act on:

```ts
// Remove when: no client sends `displayName` (tracked in #4412).
// Until then, map the old field onto the new one.
export function normaliseUser(raw: RawUser): User {
  return { name: raw.name ?? raw.displayName };
}
```

A checker that surfaces expired conditions:

```sh
# fail when a Remove-when date has passed
grep -rn "Remove when: [0-9]\{4\}-[0-9]\{2\}-[0-9]\{2\}" src \
  | awk -F'Remove when: ' '{print $2, $1}' \
  | while read -r date loc; do
      [ "$date" \< "$(date +%F)" ] && echo "expired: $loc ($date)"
    done
```

An event condition that can be counted, paired with the check that counts it:

```ts
// Remove when: `GET /v1/users` has served no request for 30 days (see dashboards/v1-users).
```

A reviewer's version of the same rule: when a change adds a fallback with no condition, the review comment is not "please explain", it is "add the `Remove when:` line".

## Anti-patterns

- A comment that says `// legacy` or `// for now` and nothing else.
- A condition of "when we have time", which is never true.
- A date that passed two years ago and no check that noticed.
- Removing the shim but leaving the marker, so the next reader thinks a path exists.
- Marking a permanent API or a stable choice as temporary.
- Deleting a path on the strength of a marker alone, without confirming the condition was actually met.

## Checklist

- [ ] Every temporary path carries a removal condition where it is written
- [ ] Each condition is a named event or a date, not an intention
- [ ] The condition is reachable without grepping, from the change or a catalogue
- [ ] A check fails when a condition has passed
- [ ] The path and its marker are deleted in the same change
- [ ] No path is marked temporary without a condition
- [ ] The list of temporary paths is derived and reviewed on a cadence
