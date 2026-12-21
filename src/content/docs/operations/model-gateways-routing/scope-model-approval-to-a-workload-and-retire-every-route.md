---
title: Scope model approval to a workload and retire every route to a withdrawn deployment
description: "Approve a model deployment for one workload at a time in a versioned record, move it through fixed lifecycle states with a named owner and evidence for each transition, invalidate the approval when what it rests on changes, and prove that a quarantined or retired deployment is unreachable through every alias, fallback, queued job and rollback."
id: BP-0184
domain: D.OPS.GW
type: guideline
roles: [orchestrator, reviewer]
stage: [verify, operate]
status: draft
version: 1.0.0
updated: 2026-12-21
reviewed: 2026-12-21
review_by: 2027-06-21
related: [BP-0046, BP-0050, BP-0065, BP-0180, BP-0039]
superseded_by: null
sources:
  - title: "Claude Platform docs — Model deprecations"
    url: https://platform.claude.com/docs/en/about-claude/model-deprecations
    note: "A provider's lifecycle (active, legacy, deprecated, retired): a deprecated model still answers, and only a retired one fails, so withdrawing a deployment before the provider retires it is your control, not theirs (rules 3 and 6)."
  - title: "Kubernetes docs — Deployments: rolling back and the clean-up policy"
    url: https://kubernetes.io/docs/concepts/workloads/controllers/deployment/
    note: "A rollback can target any retained revision (kubectl rollout undo --to-revision), and ten old revisions are kept by default, so rollback history keeps a withdrawn version one command away; behind rule 8."
  - title: OpenTelemetry GenAI semantic conventions
    url: https://github.com/open-telemetry/semantic-conventions-genai
    note: "gen_ai.response.model records the model that actually served a call, the signal rule 10 alerts on when it names a withdrawn revision."
  - title: "agentpractices.dev — BP-0046 Route agent model traffic through a governed gateway"
    url: https://agentpractices.dev/operations/model-gateways-routing/route-model-traffic-through-a-gateway/
    note: "Rules 13 to 16 apply eligibility at every retry, fallback and aggregator hop and check the reachable route set on config change; this practice supplies the approval state those checks read."
---

A model can pass the coding benchmark and still not be approved to summarise customer tickets, run on a different provider's hosting, or serve from another region. Approval that is recorded per model rather than per use leaks: once the model is "approved", it is used wherever someone points an alias at it. Withdrawal leaks the other way. Removing a deployment from its primary alias leaves it reachable through a nested fallback, a scheduled job that resolved its target last week, a cached route, or a rollback to the last configuration that worked.

These rules make approval a record with a scope, move that record through a fixed set of states, and treat withdrawal as finished only when every path to the deployment has been shown to stop. Qualification testing stays with [BP-0065](/operations/evaluation/benchmark-models-on-your-own-tasks/), canary rollout and rollback with [BP-0050](/operations/evaluation/detect-model-drift/), and hop-by-hop eligibility with [BP-0046](/operations/model-gateways-routing/route-model-traffic-through-a-gateway/) rules 13 to 16. This practice owns the record those checks read and the proof that a withdrawal took effect.

Terms used in the rules:

- **Deployment**: one model revision (a pinned snapshot ID, not an alias) served by one provider from one region.
- **Workload**: the role, data class and task class a request belongs to, as the gateway classifies it under BP-0046 rule 6.
- **Approval record**: the versioned record that says whether one deployment may serve one workload through one harness version.
- **Entry point**: anything that can turn a request into a call to a deployment: an alias or model group, a routing table, a learned router's candidate set, a fallback or retry chain at any depth, a queued or scheduled job, a cached route resolution, and a rollback or configuration restore.
- **Withdrawn**: a record in state `quarantined` or `retired`.

## Rules

### The approval record

1. **MUST** keep a versioned approval record for each combination of deployment, workload and harness version, listing the capabilities the workload requires (for example tool calling, a context length, structured output). A request may reach a deployment only when a record matches every one of those fields and is in state `limited` (within its traffic cap) or `approved`. A record for one workload approves no other. A deployment that appears in a provider catalog, a gateway configuration or a discovery scan has no record and gets no live traffic.
2. **MUST** store in each record: its state, the decision owner for its next transition, the evidence for its current state (for `limited` and `approved`, the [BP-0065](/operations/evaluation/benchmark-models-on-your-own-tasks/) result for that workload), the dependencies it rests on with their versions, the date of every transition, and a review date. Change the record only by appending a new version; never edit a past one.

### Lifecycle

3. **MUST** use only these states and transitions:

   | State | Live traffic | Enters from | Evidence to enter | Who decides |
   | --- | --- | --- | --- | --- |
   | `candidate` | none | (new) | none | anyone may propose |
   | `qualified` | none | `candidate`, `quarantined` | BP-0065 gates passed for this workload | record owner |
   | `limited` | up to the stated cap | `qualified` | a canary plan with cap and rollback triggers (BP-0050 rule 11) | record owner |
   | `approved` | full | `limited` | canary thresholds held for the stated period | record owner |
   | `quarantined` | none | `qualified`, `limited`, `approved` | a trigger in rule 4, or any operator's judgement | any operator or an automated alert |
   | `retired` | none, ever | any state | a decision to stop using it, or the provider's retirement date | record owner |

   Tightening is open to anyone; loosening needs the owner. A `quarantined` record returns to traffic only through `qualified` and `limited` again. `retired` is terminal: the same deployment comes back only as a new record that starts at `candidate`.

4. **MUST** react to changes in what an approval rests on as follows:

   | Change | Effect on the record |
   | --- | --- |
   | Any field in the record's scope (model revision, provider, region, harness version, required capability, workload) | The record no longer matches; the changed combination needs its own record from `candidate` |
   | A drift threshold breached under BP-0050 rule 6, a failed regression case, or a provider notice of changed behaviour or terms | `quarantined` |
   | A provider deprecation with a retirement date | Stays in state; set its own retirement date no later than the provider's and plan the migration (BP-0050 rule 10) |
   | A price change | Stays in state; opens an economic reassessment under BP-0065 rule 11 (and [BP-0180](/operations/model-gateways-routing/govern-adaptive-model-routing-by-verified-outcomes-and/) for a learned router), separate from capability testing |

   A change the table does not name **MUST** be classified by the record owner before the next transition of that record, and the classification added to the table.

### Withdrawal

5. **MUST** remove a withdrawn deployment from every entry point for the withdrawn record's scope, and **MUST** check the record's state at dispatch time, not at enqueue time or route-resolution time. Under BP-0046 rule 14, a dispatch that names a withdrawn deployment is blocked.
6. **MUST** send queued, scheduled and retried work that named a withdrawn deployment to a deployment with a matching `approved` or `limited` record, or stop it. If no such deployment remains, the work stops and records the reason; it never falls through to a withdrawn or unrecorded deployment.
7. **MUST** state the maximum time from a withdrawal decision to the moment no entry point can reach the deployment (bounded by cache lifetimes and the dispatch check), and record when the withdrawal took effect.
8. **MUST NOT** let a rollback or configuration restore make a withdrawn deployment reachable. "Last good" in BP-0050 rule 12 means last good with a currently matching `approved` record; a restore that would reintroduce a withdrawn deployment is rejected under BP-0046 rule 15.

### Proof

9. **MUST** verify every withdrawal by enumerating the reachable route set from each entry point (the BP-0046 rule 15 check) and confirming that the withdrawn deployment is absent. **SHOULD** also, in a test environment with the production configuration, force each failure path in isolation (primary error, each fallback trigger, context overflow, rate limit), submit a queued job that names the withdrawn deployment, and attempt a rollback to it; each must stop or land on a deployment with a matching record. Record the results against the record version.
10. **MUST** alert when the model that served a call (`gen_ai.response.model`, recorded under BP-0050 rule 2) matches a withdrawn deployment for that call's workload, and treat each alert as an incident.

## When to apply

Apply it wherever more than one workload shares a gateway, or wherever a model is withdrawn while other work still runs: a model failing drift checks, a provider deprecation, a data-residency change, or a harness upgrade that changes tool behaviour. A single workload on a single pinned deployment, with no fallbacks or queued work, needs only rules 1 to 3.

The cost is bookkeeping: one record per deployment, workload and harness version multiplies quickly. Keep the workload classes coarse (BP-0046 rule 6 already defines them) and let records for retired combinations stay retired rather than deleting them; the history is what proves rule 9 was met.

## Procedure

1. List the workloads the gateway serves and, for each, the capabilities it requires.
2. For each deployment in use, create one record per workload and harness version, at the state its existing evidence supports. A deployment in use with no evidence starts at `quarantined`, not `approved`.
3. Make the gateway's dispatch check (BP-0046 rule 14) read record state, and fail closed when the record store cannot be read.
4. Wire the rule 4 triggers: drift alerts and regression failures move records to `quarantined`; deprecation notices set retirement dates; price changes open a reassessment ticket.
5. To withdraw: change the record state, run the reachable-route check, drain or redirect queued work, purge cached resolutions, and remove the deployment from rollback targets.
6. Prove it: run the rule 9 checks, record the results and the time the withdrawal took effect, and keep the rule 10 alert running.

## Examples

An approval record, version 4:

```yaml
record: support-triage/claude-sonnet-x-20261001/bedrock/ap-southeast-2/harness-3.2
version: 4
deployment:
  model_revision: claude-sonnet-x-20261001
  provider: aws-bedrock
  region: ap-southeast-2
workload: { role: triage, data_class: customer-pii, task_class: ticket-summary }
harness: agent-harness 3.2.0
required_capabilities: [tool_calling, structured_output, context_200k]
state: quarantined
owner: platform-ml
evidence: drift-alert DRIFT-2291 (format validity 97.1% < 99% threshold)
dependencies: { tool_schema: triage-tools@1.4.0, prompt: sha256:9b1e… }
transitions:
  - { to: qualified, on: 2026-10-08, by: platform-ml, evidence: bench-2026-10-07 }
  - { to: limited, on: 2026-10-10, by: platform-ml, evidence: canary-plan-77 }
  - { to: approved, on: 2026-10-24, by: platform-ml, evidence: canary-77-report }
  - { to: quarantined, on: 2026-12-19, by: drift-monitor, evidence: DRIFT-2291 }
review_by: 2027-04-24
```

The same deployment's record for the `code-review` workload is unaffected: it has its own evidence and its own state.

A withdrawal verification report:

```text
withdrawal: support-triage/claude-sonnet-x-20261001/... -> quarantined   decided 2026-12-19 09:02
reachable-route check (entry points: 3 aliases, 2 routing tables, 4 fallback chains)
  withdrawn deployment reachable from: none                                  PASS
forced paths (staging, production config 2026-12-19.2)
  primary 503                    -> claude-sonnet-y-20261115 (approved)       PASS
  fallback 1 rate limit          -> claude-sonnet-y-20261115 (approved)       PASS
  context overflow               -> stopped: no approved deployment           PASS
  queued job job-8812 (named withdrawn)  -> redirected                        PASS
  rollback to config 2026-12-12.1        -> rejected by route check           PASS
effective: 2026-12-19 09:07 (stated maximum 15 min)
response-model alert: armed
```

## Anti-patterns

- Approving "the model" once and letting any workload route to it.
- Treating a deployment that appears in the provider's catalog or the gateway config as approved.
- Removing the primary alias and calling the deployment retired while a fallback chain still names it.
- Checking eligibility when a job is enqueued, so a job queued before the withdrawal still runs on the withdrawn deployment.
- Rolling back to "the last config that worked" without checking whether it reintroduces a withdrawn deployment.
- Retesting capability on every price change, or never reassessing cost because capability did not change.
- Letting a quarantined record go straight back to `approved` without passing qualification and canary again.

## Checklist

- [ ] Each deployment, workload and harness version has its own versioned approval record with required capabilities
- [ ] Live traffic reaches only deployments with a matching `limited` (within cap) or `approved` record
- [ ] Records use only the six states and the listed transitions; tightening is open, loosening needs the owner; `retired` is terminal
- [ ] Each trigger in rule 4 has its stated effect; unlisted changes are classified before the next transition
- [ ] The dispatch check reads record state at dispatch time and fails closed
- [ ] Queued, scheduled and retried work naming a withdrawn deployment is redirected to an approved one or stopped
- [ ] The maximum time for a withdrawal to take effect is stated and the actual time recorded
- [ ] Rollbacks and restores that reintroduce a withdrawn deployment are rejected
- [ ] Every withdrawal has a reachable-route check on record, and forced failure paths where a test environment exists
- [ ] A served call on a withdrawn deployment raises an alert and an incident
