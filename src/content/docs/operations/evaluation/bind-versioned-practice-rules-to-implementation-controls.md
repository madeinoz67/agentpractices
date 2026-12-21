---
title: Bind versioned practice rules to implementation controls and verifiable evidence
description: "Map every in-scope practice obligation, cited by its permanent rule ID at the pinned version with its rule-text digest, to a named control with an owner, enforcement point, failure action and test; bind each verification result to the control revision and configuration it tested; and carry a pass to a new version only when the same rule ID still has the same digest."
id: BP-0181
domain: D.OPS.EVL
type: pattern
roles: [orchestrator, implementer, reviewer]
stage: [plan, build, verify, operate]
status: draft
version: 2.0.0
rule_ids: [R1, R2, R3, R4, R5, R6]
updated: 2026-12-21
reviewed: 2026-12-21
review_by: 2027-12-21
related: [BP-0084, BP-0040, BP-0161, BP-0077, BP-0046, BP-0021]
superseded_by: null
sources:
  - title: "agentpractices.dev — How agents use this site"
    url: https://agentpractices.dev/how-agents-use-this-site/
    note: "Practice versions, content_hash and the repository lock identify the exact governing text, and the rule reference section defines permanent rule IDs and the citation BP-NNNN.R<n>@x.y.z; the pin of rule 1 and the change trigger of rule 4."
  - title: "agentpractices.dev — rules.json schema (rules.schema.json)"
    url: https://agentpractices.dev/rules.schema.json
    note: "Defines each rule's permanent id, digest and normalisation, and the retired records with reason, successors and amendments; the lookup rule 4 resolves a mapped ID against."
  - title: "agentpractices CLI — the manifest and the lock (packages/cli/README.md)"
    url: https://github.com/madeinoz67/agentpractices/blob/main/packages/cli/README.md
    note: "The lock records each practice's parsed rules and content_hash, and the manifest's enforce bindings and waivers carry a rule, a check, an owner and an expiry; the concrete format behind rules 1, 2 and 5."
  - title: "agentpractices.dev — BP-0084 Detect agents drifting from the practices they follow"
    url: https://agentpractices.dev/operations/evaluation/detect-agents-drifting-from-practice/
    note: "Turns checkable MUSTs into trace checks and recommends deterministic controls for rules that drift; this practice records which control and test carry each rule."
  - title: "agentpractices.dev — BP-0046 Route model traffic through a gateway"
    url: https://agentpractices.dev/operations/model-gateways-routing/route-model-traffic-through-a-gateway/
    note: "The gateway model allow-list is the worked control in the examples, with a disallowed route as the negative test of rule 5."
  - title: "NIST OSCAL — Implementation layer (component definition and system security plan models)"
    url: https://pages.nist.gov/OSCAL/learn/concepts/layer/implementation
    note: "An established, machine-readable pattern for stating which component implements which control requirement; the precedent for rules 1 and 2."
  - title: "NIST OSCAL — Assessment results model"
    url: https://pages.nist.gov/OSCAL/learn/concepts/layer/assessment/assessment-results
    note: "Records observations with their evidence, findings per control objective and when results expire; the precedent for binding results to what was tested and when, in rule 3."
---

## Rules

### Map obligations to controls

1. **MUST** map each in-scope obligation to a practice ID, version, rule reference, applicable role and stage. Cite the rule by its permanent ID at the pinned version, `BP-NNNN.R<n>@x.y.z`, together with the practice's `content_hash` and the rule-text `digest` from `rules.json` or the vendored copy; for a source without permanent rule IDs, pin the section and a SHA-256 digest of the rule text. A position reference (`BP-NNNN rN`) alone does not identify a rule. **MUST** commit, with every lock change, a snapshot of the index entries the map relies on: each pinned practice's version and `content_hash`, each mapped rule's ID and digest, and every retirement record, with its amendments, that a mapping was remapped through, including records in other practices. Resolve against these snapshots, not against the live site, which serves only current versions.
2. **MUST** name, for each mapped obligation, the control owner, the enforcement point (a hook, a gateway policy, a CI check, a branch ruleset, a review step), the failure action and the verification method. State the failure action as one of: advise, observe, block or require approval, so a reviewer can tell a log line from a gate.

### Bind evidence to what was tested

3. **MUST** bind each verification result to the control revision, the tested configuration (by commit or digest), an evidence reference and the time it ran. **MUST** report an obligation as unverified when it has no result, or when its latest result was taken against a control revision or configuration that is no longer current.

### Keep the map honest under change

4. **MUST** resolve every mapped rule ID against the new snapshot whenever a pinned version changes, and keep a passing result only when the practice is not superseded, the same ID is still active and its digest is unchanged; a control change is handled by rule 3. Otherwise **MUST** mark the mapping `review` and its evidence unverified: when the digest under the ID changed; when the ID was retired (remap to each successor for a split, to the one successor for a replacement or merge, and close the mapping only after review for a removal); when a retirement record the mapping was remapped through has more amendments than the mapping recorded; and when the practice was superseded. On every remap, **MUST** record in `remapped_from` the retired ID, the version of the practice that retired it and the number of amendments its record had, and compare later amendments against that practice's own record, never against the mapping's version. **MUST** treat an ID that is neither active nor retired, or a version or record that cannot be resolved, as a failure, not as unchanged. A mapping leaves `review` only through a recorded decision (reviewer, time, and confirm, remap or close), and its evidence stays unverified until a test runs against the resolved version. **MUST NOT** carry a passing result by rule number, by rule ID alone, or by a digest match alone.

### Exceptions and negative tests

5. **SHOULD** record the owner, scope and expiry of every exception, and include at least one negative test per blocking control: an input that must be refused, such as a request for a model outside the gateway allow-list ([BP-0046](/operations/model-gateways-routing/route-model-traffic-through-a-gateway/)) rejected before inference. A control that has only been shown to let good traffic through has not been shown to enforce anything.

### Gate on the result

6. **MUST** give each obligation exactly one status, taking the first that applies: `excepted` when an exception names an owner, covers this obligation and control in its scope and has not expired; `review` while its mapping is in review; `failing` when its latest result for the current control revision and configuration failed; `unverified` when it has no such result; otherwise `verified`. **MUST** fail the aggregate check when any blocking obligation (failure action `block` or `require approval`) is `review`, `failing` or `unverified`, when any exception covering a blocking obligation has expired, and when any mapping cannot be resolved (rule 4). Obligations whose failure action is `advise` or `observe` are reported, and fail the check only when their mapping cannot be resolved. A mapping closed by a recorded decision is no longer an obligation and is not reported.

## When to apply

A repository can pin a practice and still not follow it. The lock says BP-0046 2.1.1 governs model traffic; the gateway allow-list that enforces it was edited last week; the test that proved it rejects unapproved models ran against the old config. Nobody can say from the citation alone which control implements which rule, who owns it, whether a breach is blocked or only logged, or whether the evidence still describes the system that runs today. And when the practice moves to a new version, a "pass" recorded against "rule 3" can silently attach to a different obligation, because rule numbers are positions.

This pattern adds the missing link: a control map that ties each obligation, by its permanent rule ID, to the control that implements it and the test that proves it, and evidence records that name exactly what was tested. Change on either side, in the rule or in the control, makes the affected rows visibly unverified until someone looks again. [BP-0084](/operations/evaluation/detect-agents-drifting-from-practice/) measures whether agents follow the rules; this practice records which control and which test carry each rule, so that measurement has something stable to point at.

Apply it once a repository or platform pins practices (for example with an `agentpractices.lock.json`) and enforces some of them in code: hooks, gateway policy, CI checks or rulesets. It is most useful where several teams own the controls, where an auditor or reviewer must answer "how do we know this rule holds today?", and where practices are upgraded on a schedule.

It applies the same discipline that [BP-0077](/security-safety/ai-security-frameworks-threat-modelling/map-agent-risks-to-ai-security-frameworks/) applies to framework risks (an implemented control with evidence, not a clause) to the practices themselves. A single developer following a handful of advisory SHOULDs does not need a control map; a citation in the pull request is enough.

The cost is upkeep: every control change and practice upgrade touches the map. Generate what you can (rule IDs, text digests and lineage from `rules.json`, hashes from the lock, control revisions from git) and keep the hand-written part to owner, enforcement point and failure action.

## Procedure

1. List the in-scope practices from the lock, and for each the rules that apply to your roles and stages.
2. For each rule, record its ID as `BP-NNNN.R<n>@x.y.z`, the practice's `content_hash` and the rule's `digest`, from `rules.json` at the time you lock (or the vendored copy and the same normalisation). Commit the snapshot of those entries, and of every retirement record the map traverses, beside the lock in the same commit, for example as `controls/rules-snapshot.json` with the source commit of the index it came from.
3. Name the control that implements it, its owner, where it enforces, what happens on failure, and the test that proves it, including a negative case for blocking controls.
4. Run the tests in CI and write one evidence record per run: rule ID and version, control revision, configuration digest, result, evidence link and time.
5. On every lock change, resolve each mapped ID in the new snapshot, with the previous snapshot as the old side, and set its state from this table. Apply every row that matches; the strictest outcome wins (fail, then `review`, then keep). Then update the mapping's version:

   | Found at the new version | Mapping | Evidence |
   | --- | --- | --- |
   | Same ID active, same digest, practice not superseded | keep | keep |
   | Same ID active, digest changed | `review` | unverified |
   | ID retired, reason `split` | `review`; one mapping per successor, each with a `remapped_from` entry | unverified |
   | ID retired, reason `replaced` or `merged` | `review`; remap to the successor, with a `remapped_from` entry | unverified |
   | ID retired, reason `removed` | `review`; close after review | unverified |
   | A record in `remapped_from` now has more amendments than the entry recorded, read from the retiring practice's own record | `review`; remap to the amended successors | unverified |
   | Practice superseded | `review` | unverified |
   | ID neither active nor retired, or a version or record missing from the snapshot | fail the check | unverified |

   Follow successors until an active rule or a removal; a successor may itself be retired, and may belong to another practice with its own version history. `rules.json` guarantees the chain has no cycle. A `remapped_from` entry records `{ id, retired_by_version, amendments }`, such as `{ id: BP-0001.R3, retired_by_version: 2.0.0, amendments: 0 }`, so a later amendment is found by its count in BP-0001's record whatever version the successor's practice has reached.
6. On every change to a control's files, mark its mappings' evidence as unverified until the tests run again on the new revision.
7. Clear a `review` only with a recorded decision: reviewer, time, and one of confirm (the obligation continues under this ID), remap (to named IDs) or close (the obligation is gone). The evidence stays unverified until the test runs against the resolved version.
8. Report each obligation's status by rule 6 and set the check result from this table:

   | Status | `block` or `require approval` | `advise` or `observe` |
   | --- | --- | --- |
   | `verified` | pass | pass |
   | `failing` | fail | report |
   | `unverified` | fail | report |
   | `review` | fail | report |
   | `excepted`, exception valid | pass | pass |
   | exception expired | fail | report |
   | mapping cannot be resolved | fail | fail |

9. To migrate an older map that cites `BP-NNNN rN`, compute that rule's digest from the vendored copy at its pinned version, with the normalisation in `rules.schema.json`, and look for it among the active rules of the same practice in `rules.json`. A single match is only a candidate: cite it with the mapping in `review` and its evidence unverified, and confirm continuity under step 7 by reading the pinned historical text, its heading and scope, and any lineage. No match or several matches stay in `review` with no candidate.

## Examples

A control map entry, kept beside the lock:

```yaml
# controls/practice-map.yaml
- obligation: BP-0046.R6@2.1.1
  content_hash: "sha256:5f1c…"
  rule_digest: "sha256:9a04…"        # digest of BP-0046.R6 in rules.json at 2.1.1
  roles: [orchestrator, implementer]
  stage: [build, operate]
  control:
    id: gw-model-allowlist
    owner: platform-team
    enforcement_point: gateway policy infra/gateway/allowlist.yaml
    failure_action: block
    verification: test/gateway/allowlist.test.ts
    negative_test: "request for model-x (not allow-listed) returns 403 before any upstream call"
  exception: null
- obligation: BP-0102.R9@2.0.0          # remapped after BP-0102.R3 was split
  rule_digest: "sha256:41be…"
  state: review
  remapped_from:
    - { id: BP-0102.R3, retired_by_version: 2.0.0, amendments: 0 }
  control: { id: secrets-scan, owner: security-team, failure_action: block, verification: ci:gitleaks }
```

The snapshot committed with the lock, so the old side of the next upgrade resolves without the live site:

```json
{
  "source": { "index": "https://agentpractices.dev/rules.json", "generated": "2026-12-21T07:56:00Z" },
  "practices": {
    "BP-0046": { "version": "2.1.1", "content_hash": "sha256:5f1c…", "rules": { "R6": "sha256:9a04…" } },
    "BP-0102": { "version": "2.0.0", "content_hash": "sha256:77a0…", "rules": { "R9": "sha256:41be…", "R10": "sha256:c3d9…" },
                 "retired": { "R3": { "retired_in": "2.0.0", "reason": "split", "successors": ["BP-0102.R9", "BP-0102.R10"], "amendments": [] } } }
  }
}
```

An evidence record, written by CI:

```json
{
  "obligation": "BP-0046.R6@2.1.1",
  "rule_digest": "sha256:9a04…",
  "control": "gw-model-allowlist",
  "control_revision": "3e91c0a",
  "config_digest": "sha256:c7d2…",
  "result": "pass",
  "evidence": "https://ci.example.com/runs/48213",
  "ran_at": "2026-12-20T03:14:00Z"
}
```

The report after the allow-list was edited and the lock upgraded:

```text
obligation   version         control             action    status      reason
BP-0046.R6   2.1.1           gw-model-allowlist  block     unverified  control revision 3e91c0a -> 8b0d4f2; re-run test
BP-0040.R4   1.3.0           audit-log-append    block     verified    same ID, same digest; 2026-12-20, rev a17f…
BP-0084.R8   1.0.2 -> 1.1.0  citation-check      observe   review      same ID, digest changed; read the new text
BP-0102.R9   1.4.0 -> 2.0.0  secrets-scan        block     review      remapped from R3 (split into R9 and R10)
BP-0102.R10  1.4.0 -> 2.0.0  secrets-scan        block     review      remapped from R3 (split into R9 and R10)
BP-0021.R3   1.0.1           pre-push-hook       block     excepted    owner: platform-team, scope pre-push-hook, expires 2027-01-31
check: FAIL  blocking obligations not verified: BP-0046.R6 (unverified), BP-0102.R9 (review), BP-0102.R10 (review)
```

The BP-0084 row is why the ID alone is not enough: R8 is the same obligation by identity, but its text changed, so the old pass no longer proves it. It does not fail the check because its control only observes.

After the allow-list test re-runs and the negative case sees a request for model-x reach the upstream provider, the evidence is current and the result is a failure, so the status is `failing` and the check still fails:

```text
BP-0046.R6   2.1.1           gw-model-allowlist  block     failing     negative test: model-x reached upstream (run 48230, rev 8b0d4f2)
check: FAIL  blocking obligations not verified: BP-0046.R6 (failing), BP-0102.R9 (review), BP-0102.R10 (review)
```

## Anti-patterns

- Citing a practice ID in the README as proof the repository follows it.
- Recording the control but not its failure action, so a dashboard that only logs looks like a gate.
- Carrying last quarter's "pass" forward after the control or its configuration changed.
- Re-pointing evidence from "rule 3" of the old version to "rule 3" of the new one without reading the new rule.
- Keeping a pass because the rule ID still exists, without comparing its digest.
- Dropping a mapping whose rule ID disappeared, instead of failing and finding out why.
- Treating a unique digest match as proof that an old `rN` citation and a current ID are the same obligation.
- Resolving last year's citations against today's live site instead of the snapshot committed with the lock.
- A gate that fails only on missing evidence, so a current, failing test of a blocking control passes.
- Testing that the allow-list lets approved models through, and never testing that it refuses the rest.
- Exceptions with no owner or expiry, which become the permanent control.

## Checklist

- [ ] Each in-scope obligation is mapped by rule ID at the pinned version (`BP-NNNN.R<n>@x.y.z` with `content_hash` and rule digest, or section and rule-text digest), role and stage
- [ ] A snapshot of the index entries and traversed retirement records is committed with every lock change
- [ ] Each mapping names the control owner, enforcement point, failure action (advise, observe, block, require approval) and verification method
- [ ] Each result is bound to control revision, tested configuration, evidence reference and time; missing or stale evidence is reported as unverified
- [ ] On a version change, each mapped ID is resolved against the snapshot; a pass is kept only for the same active ID with the same digest; retired IDs are remapped under review with `remapped_from` (ID, retiring version, amendment count); an unresolvable ID fails
- [ ] A review clears only with a recorded decision; a migrated `rN` citation stays in review until continuity is confirmed
- [ ] Exceptions have an owner, scope and expiry, and blocking controls have a negative test
- [ ] The check fails on any blocking obligation that is failing, unverified or in review, on an expired exception and on an unresolvable mapping; advisory and observe-only failures are reported
