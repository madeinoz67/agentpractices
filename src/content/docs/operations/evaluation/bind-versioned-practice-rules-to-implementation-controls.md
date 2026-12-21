---
title: Bind versioned practice rules to implementation controls and verifiable evidence
description: "Map every in-scope practice obligation, pinned to its version and rule, to a named control with an owner, enforcement point, failure action and test; bind each verification result to the control revision and configuration it tested; and flag the mapping for review when the pinned rule changes."
id: BP-0181
domain: D.OPS.EVL
type: pattern
roles: [orchestrator, implementer, reviewer]
stage: [plan, build, verify, operate]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5]
updated: 2026-12-21
reviewed: 2026-12-21
review_by: 2027-06-21
related: [BP-0084, BP-0040, BP-0161, BP-0077, BP-0046, BP-0021]
superseded_by: null
sources:
  - title: "agentpractices.dev — How agents use this site"
    url: https://agentpractices.dev/how-agents-use-this-site/
    note: "Practice versions, content_hash and the repository lock identify the exact governing text; the version-and-rule pin of rule 1 and the change trigger of rule 4."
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

A repository can pin a practice and still not follow it. The lock says BP-0046 2.0.0 governs model traffic; the gateway allow-list that enforces it was edited last week; the test that proved it rejects unapproved models ran against the old config. Nobody can say from the citation alone which control implements which rule, who owns it, whether a breach is blocked or only logged, or whether the evidence still describes the system that runs today. When the practice itself moves to a new version and its rules are renumbered, a "pass" recorded against "rule 3" can silently attach to a different obligation.

This pattern adds the missing link: a control map that ties each pinned obligation to the control that implements it and the test that proves it, and evidence records that name exactly what was tested. Change on either side, in the rule or in the control, makes the affected rows visibly unverified until someone looks again. [BP-0084](/operations/evaluation/detect-agents-drifting-from-practice/) measures whether agents follow the rules; this practice records which control and which test carry each rule, so that measurement has something stable to point at.

## Rules

### Map obligations to controls

1. **MUST** map each in-scope obligation to a practice ID, version, rule reference, applicable role and stage. Cite the rule as `BP-NNNN rN` at the pinned version together with the practice's `content_hash`; for a source that does not number its rules, pin the section and a SHA-256 digest of the rule text.
2. **MUST** name, for each mapped obligation, the control owner, the enforcement point (a hook, a gateway policy, a CI check, a branch ruleset, a review step), the failure action and the verification method. State the failure action as one of: advise, observe, block or require approval, so a reviewer can tell a log line from a gate.

### Bind evidence to what was tested

3. **MUST** bind each verification result to the control revision, the tested configuration (by commit or digest), an evidence reference and the time it ran. **MUST** report an obligation as unverified when it has no result, or when its latest result was taken against a control revision or configuration that is no longer current.

### Keep the map honest under change

4. **MUST** flag every affected mapping for review when a pinned rule changes, moves or is superseded, and when its control changes. **MUST NOT** carry a passing result to a new practice version by rule number alone: compare the rule text or its digest, and re-verify when it differs.

### Exceptions and negative tests

5. **SHOULD** record the owner, scope and expiry of every exception, and include at least one negative test per blocking control: an input that must be refused, such as a request for a model outside the gateway allow-list ([BP-0046](/operations/model-gateways-routing/route-model-traffic-through-a-gateway/)) rejected before inference. A control that has only been shown to let good traffic through has not been shown to enforce anything.

## When to apply

Apply it once a repository or platform pins practices (for example with an `agentpractices.lock.json`) and enforces some of them in code: hooks, gateway policy, CI checks or rulesets. It is most useful where several teams own the controls, where an auditor or reviewer must answer "how do we know this rule holds today?", and where practices are upgraded on a schedule.

It applies the same discipline that [BP-0077](/security-safety/ai-security-frameworks-threat-modelling/map-agent-risks-to-ai-security-frameworks/) applies to framework risks (an implemented control with evidence, not a clause) to the practices themselves. A single developer following a handful of advisory SHOULDs does not need a control map; a citation in the pull request is enough.

The cost is upkeep: every control change and practice upgrade touches the map. Generate what you can (rule text and hashes from the lock, control revisions from git) and keep the hand-written part to owner, enforcement point and failure action.

## Procedure

1. List the in-scope practices from the lock, and for each the rules that apply to your roles and stages.
2. For each rule, record the rule reference, version, `content_hash` and the rule-text digest from the vendored copy.
3. Name the control that implements it, its owner, where it enforces, what happens on failure, and the test that proves it, including a negative case for blocking controls.
4. Run the tests in CI and write one evidence record per run: rule reference, control revision, configuration digest, result, evidence link and time.
5. On every lock change, diff the rule-text digests; mark each mapping whose digest changed, whose rule moved or whose practice was superseded as `review`, and its evidence as unverified.
6. On every change to a control's files, mark its mappings' evidence as unverified until the tests run again on the new revision.
7. Report per obligation: verified, unverified, failing or excepted (with owner and expiry), and fail the check when a blocking control is unverified or an exception has expired.

## Examples

A control map entry, kept beside the lock:

```yaml
# controls/practice-map.yaml
- obligation: BP-0046 r6
  practice_version: 2.0.0
  content_hash: "sha256:5f1c…"
  rule_digest: "sha256:9a04…"        # SHA-256 of the normalised rule text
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
```

An evidence record, written by CI:

```json
{
  "obligation": "BP-0046 r6",
  "practice_version": "2.0.0",
  "control": "gw-model-allowlist",
  "control_revision": "3e91c0a",
  "config_digest": "sha256:c7d2…",
  "result": "pass",
  "evidence": "https://ci.example.com/runs/48213",
  "ran_at": "2026-12-20T03:14:00Z"
}
```

The report after the allow-list was edited and the practice upgraded:

```text
obligation    version  control              status        reason
BP-0046 r6    2.0.0    gw-model-allowlist   unverified    control revision 3e91c0a -> 8b0d4f2; re-run test
BP-0040 r4    1.3.0    audit-log-append     verified      2026-12-20, rev a17f…
BP-0084 r8    1.0.2 -> 1.1.0  citation-check  review      rule text digest changed; r8 now covers different text
BP-0021 r3    1.0.1    pre-push-hook        excepted      owner: platform-team, expires 2027-01-31
```

## Anti-patterns

- Citing a practice ID in the README as proof the repository follows it.
- Recording the control but not its failure action, so a dashboard that only logs looks like a gate.
- Carrying last quarter's "pass" forward after the control or its configuration changed.
- Re-pointing evidence from "rule 3" of the old version to "rule 3" of the new one without reading the new rule.
- Testing that the allow-list lets approved models through, and never testing that it refuses the rest.
- Exceptions with no owner or expiry, which become the permanent control.

## Checklist

- [ ] Each in-scope obligation is mapped by practice ID, version, rule reference (`BP-NNNN rN` with `content_hash`, or section and rule-text digest), role and stage
- [ ] Each mapping names the control owner, enforcement point, failure action (advise, observe, block, require approval) and verification method
- [ ] Each result is bound to control revision, tested configuration, evidence reference and time; missing or stale evidence is reported as unverified
- [ ] A changed, moved or superseded rule, or a changed control, flags its mappings for review; no pass carries over by rule number alone
- [ ] Exceptions have an owner, scope and expiry, and blocking controls have a negative test
