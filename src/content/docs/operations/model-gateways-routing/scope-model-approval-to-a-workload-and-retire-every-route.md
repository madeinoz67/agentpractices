---
title: Scope model approval to a workload and retire every route to a withdrawn deployment
description: "Approve a model deployment for one workload at a time in a versioned record with review, expiry and retirement dates; move it through fixed lifecycle states with a named owner and evidence; block traffic when a recorded dependency changes until it is assessed; stop every new dispatch from the moment of withdrawal; and prove the withdrawn deployment is unreachable through every alias, fallback, queued job and rollback."
id: BP-0184
domain: D.OPS.GW
type: guideline
roles: [orchestrator, reviewer]
stage: [verify, operate]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13]
updated: 2026-12-21
reviewed: 2026-12-21
review_by: 2027-06-21
related: [BP-0046, BP-0050, BP-0065, BP-0180, BP-0039]
superseded_by: null
sources:
  - title: "Claude Platform docs — Model deprecations"
    url: https://platform.claude.com/docs/en/about-claude/model-deprecations
    note: "A provider's lifecycle (active, legacy, deprecated, retired): a deprecated model still answers, and only a retired one fails, so withdrawing a deployment before the provider retires it is your control, not theirs (rules 3, 5 and 7)."
  - title: "Kubernetes docs — Deployments: rolling back and the clean-up policy"
    url: https://kubernetes.io/docs/concepts/workloads/controllers/deployment/
    note: "A rollback can target any retained revision (kubectl rollout undo --to-revision), and ten old revisions are kept by default, so rollback history keeps a withdrawn version one command away; behind rule 11."
  - title: OpenTelemetry GenAI semantic conventions
    url: https://github.com/open-telemetry/semantic-conventions-genai
    note: "gen_ai.response.model records the model revision that actually served a call; rule 13 joins it with provider, region and approval identity, because the revision alone does not identify a deployment."
  - title: "agentpractices.dev — BP-0046 Route agent model traffic through a governed gateway"
    url: https://agentpractices.dev/operations/model-gateways-routing/route-model-traffic-through-a-gateway/
    note: "Rules 13 to 16 apply eligibility at every retry, fallback and aggregator hop and check the reachable route set on config change; this practice supplies the approval state those checks read."
---
## Rules

### Terms

- **Deployment**: one model revision (a pinned snapshot ID, not an alias) served by one provider from one region. The same revision from another provider or region is a different deployment.
- **Workload**: the role, data class and task class a request belongs to, as the gateway classifies it under [BP-0046](/operations/model-gateways-routing/route-model-traffic-through-a-gateway/) rule 6.
- **Approval record**: the versioned record that says whether one deployment may serve one workload through one harness version. Its **approval identity** is the record ID and version together with the deployment, workload and harness version it covers.
- **Recorded dependency**: anything listed in the record because it shapes the deployment's behaviour on the workload: system prompt hash, tool schemas and versions, retrieval index and configuration, skills and practices with versions, and gateway settings that change requests (effort, thinking, structured output). Price is not a recorded dependency.
- **Entry point**: anything that can turn a request into a call to a deployment: an alias or model group, a routing table, a learned router's candidate set, a fallback or retry chain at any depth, a queued or scheduled job, a cached route resolution, and a rollback or configuration restore.
- **Dispatch**: sending one model call to a deployment. A multi-step agent run is not one dispatch; each model call in it is a separate dispatch.
- **Eligible**: a record matches a request when its deployment, workload, harness version and required capabilities all match, it is in state `limited` (within its traffic cap) or `approved`, it has not passed its `valid_until` or `retire_at`, and every recorded dependency matches the version in use (rule 6).
- **Withdrawn**: a record in state `quarantined` or `retired`, or one past its `valid_until`.

### The approval record

1. **MUST** keep a versioned approval record, with a stable record ID, for each combination of deployment, workload and harness version, listing the capabilities the workload requires (for example tool calling, a context length, structured output). A request may be dispatched to a deployment only when an eligible record matches it. A record for one workload approves no other. A deployment that appears in a provider catalog, a gateway configuration or a discovery scan has no record and gets no live traffic.
2. **MUST** store in each record: its state, the decision owner for its next transition, the evidence for its current state (for `limited` and `approved`, the [BP-0065](/operations/evaluation/benchmark-models-on-your-own-tasks/) result for that workload), its recorded dependencies with their versions, the date of every transition, and the three dates in rule 3. Change the record only by appending a new version; never edit a past one.
3. **MUST** give each `limited` or `approved` record these dates, with `review_by` earlier than `valid_until`, and enforce them as stated:

   | Field | Required | When the date passes |
   | --- | --- | --- |
   | `review_by` | yes | The owner is notified, a reassessment is opened, and the record is reported as overdue until it is renewed. Traffic continues. |
   | `valid_until` | yes | The record stops being eligible: no new dispatch until the owner renews it by appending a version with a new `valid_until` and the reassessment evidence. The state does not change. |
   | `retire_at` | when known | The record moves to `retired`. Set it no later than the provider's retirement date for the model revision. |

### Lifecycle

4. **MUST** use only these states and transitions:

   | State | Live traffic | Enters from | Evidence to enter | Who decides |
   | --- | --- | --- | --- | --- |
   | `candidate` | none | new record | none | anyone may propose |
   | `qualified` | none | `candidate`, `quarantined` | BP-0065 gates passed for this workload | record owner |
   | `limited` | up to the stated cap | `qualified` | a canary plan with cap and rollback triggers ([BP-0050](/operations/evaluation/detect-model-drift/) rule 11) | record owner |
   | `approved` | full | `limited` | canary thresholds held for the stated period | record owner |
   | `quarantined` | none | `qualified`, `limited`, `approved` | a trigger in rule 5 or 6, or any operator's judgement | any operator or an automated alert |
   | `retired` | none, ever | any state | a decision to stop using it, or `retire_at` passing | record owner, or automatic at `retire_at` |

   Every new record starts at `candidate`, including records created for deployments already in use (procedure step 2). Tightening is open to anyone; loosening needs the owner. A `quarantined` record returns to traffic only through `qualified` and `limited` again. `retired` is terminal: the same deployment comes back only as a new record that starts at `candidate`.

5. **MUST** apply these effects when what an approval rests on changes:

   | Change | Effect on the record |
   | --- | --- |
   | Any field in the record's scope (model revision, provider, region, harness version, required capability, workload) | The record no longer matches; the changed combination needs its own record from `candidate` |
   | A drift threshold breached under BP-0050 rule 6, a failed regression case, or a provider notice of changed behaviour or terms | `quarantined` |
   | A provider deprecation with a retirement date | Stays in state; set `retire_at` no later than the provider's date and plan the migration (BP-0050 rule 10) |
   | A price change | Stays in state; opens an economic reassessment under BP-0065 rule 11 (and [BP-0180](/operations/model-gateways-routing/govern-adaptive-model-routing-by-verified-outcomes-and/) for a learned router), separate from capability testing |
   | A recorded dependency changes | Rule 6 |

6. **MUST** assess a change to a recorded dependency before it serves live traffic under the record. The dispatch check compares the dependency versions in use with those in the record; on any mismatch the record is not eligible, so dispatch under it stops. The owner then either appends a version that records the new dependency version with the assessment and its evidence, or, where continued eligibility cannot be established, moves the record to `quarantined` until it is requalified. Assess as part of the change, before it deploys, so the record and the change go live together.

### Withdrawal

7. **MUST** block every new dispatch under a withdrawn record from the moment the withdrawal is committed to the record store (a state change, or `valid_until` or `retire_at` passing). The dispatch check, including for retries and fallbacks under BP-0046 rule 14, reads current record state at dispatch time, not at enqueue time or route-resolution time. Any cache of record state must be invalidated or bypassed when a withdrawal is committed, so no dispatch after the commit reads an older state. When current state cannot be read, dispatch fails closed.
8. **MUST** keep an `in_flight` setting in each record, applied to every withdrawal of it (including `valid_until` or `retire_at` passing), that states how calls already dispatched before the commit are handled: `complete` (the default: the call finishes and its output is kept, tagged with the record version) or `cancel` (the call is aborted where the provider allows it, and any output not yet accepted is discarded). A withdrawal for a safety, security or data-handling reason sets `cancel` in the version it appends, whatever the record held before. Later calls in the same run are new dispatches and are blocked by rule 7.
9. **MUST** send queued, scheduled and retried work that named a withdrawn deployment to a deployment with an eligible record, or stop it. If none remains, the work stops and records the reason; it never falls through to a withdrawn or unrecorded deployment.
10. **MUST** remove a withdrawn deployment from every entry point for the record's scope (aliases, routing tables, learned routers' candidate sets, fallback chains, cached route resolutions and rollback targets) within a stated maximum time, and record when the clean-up finished. The clean-up window is for configuration and verification only; it never permits dispatch, which rule 7 already blocks.
11. **MUST NOT** let a rollback or configuration restore make a withdrawn deployment reachable. "Last good" in BP-0050 rule 12 means last good with a currently eligible record; a restore that would reintroduce a withdrawn deployment is rejected under BP-0046 rule 15.

### Proof

12. **MUST** verify every withdrawal by enumerating the reachable route set from each entry point (the BP-0046 rule 15 check) and confirming that the withdrawn deployment is absent for the record's scope. **SHOULD** also, in a test environment with the production configuration, force each failure path in isolation (primary error, each fallback trigger, context overflow, rate limit), submit a queued job that names the withdrawn deployment, and attempt a rollback to it; each must stop or land on a deployment with an eligible record. Record the results against the record version.
13. **MUST** record the full approval identity on every served call: the record ID and version, the model revision that served it (`gen_ai.response.model`), the serving provider and region (as the gateway records them under BP-0046 rule 16), the workload and the harness version. **MUST** raise an incident when a served call's identity matches a withdrawn record, or matches no record, judged on the full identity. A match on model revision alone is not a finding, because the same revision may be approved from another provider, region or workload.

## When to apply

A model can pass the coding benchmark and still not be approved to summarise customer tickets, run on a different provider's hosting, or serve from another region. Approval recorded per model rather than per use leaks: once the model is "approved", it is used wherever someone points an alias at it. Withdrawal leaks the other way. Removing a deployment from its primary alias leaves it reachable through a nested fallback, a scheduled job that resolved its target last week, a cached route, or a rollback to the last configuration that worked.

These rules make approval a record with a scope and an expiry, move it through a fixed set of states, stop traffic at the moment of withdrawal, and treat withdrawal as finished only when every path has been shown to stop. Qualification testing stays with [BP-0065](/operations/evaluation/benchmark-models-on-your-own-tasks/), canary rollout and rollback with [BP-0050](/operations/evaluation/detect-model-drift/), and hop-by-hop eligibility with [BP-0046](/operations/model-gateways-routing/route-model-traffic-through-a-gateway/) rules 13 to 16. This practice owns the record those checks read and the proof that a withdrawal took effect.

Apply it wherever more than one workload shares a gateway, or wherever a model is withdrawn while other work still runs: a model failing drift checks, a provider deprecation, a data-residency change, or a harness upgrade that changes tool behaviour. A single workload on a single pinned deployment, with no fallbacks or queued work, needs only rules 1 to 4 and 7.

The cost is bookkeeping and change friction. One record per deployment, workload and harness version multiplies quickly, and rule 6 makes every prompt or tool-schema change update the record before it ships. Keep the workload classes coarse (BP-0046 rule 6 already defines them), automate the dependency comparison in the deploy pipeline, and keep retired records rather than deleting them; the history is what proves rule 12 was met.

## Procedure

1. List the workloads the gateway serves and, for each, the capabilities it requires and the dependencies that shape behaviour.
2. For each deployment in use, create one record per workload and harness version at `candidate`. Run the dispatch check in report-only mode (log what it would block, block nothing) while you qualify and canary the records; switch it to enforcing once the deployments you depend on have `limited` or `approved` records. Report-only mode is a one-time migration step, not an operating mode.
3. Make the gateway's dispatch check (BP-0046 rule 14) read record state, dates and dependency versions at dispatch time, and fail closed when the record store cannot be read.
4. Wire the rule 3 and 5 triggers: `review_by` opens a reassessment; `valid_until` and `retire_at` are enforced by the dispatch check; drift alerts and regression failures quarantine; deprecation notices set `retire_at`; price changes open a cost reassessment.
5. Wire rule 6 into the deploy pipeline: a change to a recorded dependency carries the record version that assesses it, or the deploy blocks.
6. To withdraw: commit the state change, setting `in_flight` to `cancel` if rule 8 requires it. Dispatch stops at the commit. Then drain or redirect queued work, purge cached resolutions, remove the deployment from aliases, fallback chains and rollback targets, and run the reachable-route check.
7. Prove it: run the rule 12 checks, record the results and the time clean-up finished, and keep the rule 13 incident rule running.

## Examples

An approval record, version 4:

```yaml
record_id: apr-0142
version: 4
deployment:
  model_revision: claude-sonnet-x-20261001
  provider: aws-bedrock
  region: ap-southeast-2
workload: { role: triage, data_class: customer-pii, task_class: ticket-summary }
harness: agent-harness 3.2.0
required_capabilities: [tool_calling, structured_output, context_200k]
dependencies:
  system_prompt: sha256:9b1e…
  tool_schema: triage-tools@1.4.0
  retrieval_index: kb-2026-12-01
state: quarantined
in_flight: complete
owner: platform-ml
evidence: drift-alert DRIFT-2291 (format validity 97.1% < 99% threshold)
review_by: 2027-03-24
valid_until: 2027-04-24
retire_at: 2027-09-30   # provider retirement 2027-10-15
transitions:
  - { to: candidate, on: 2026-10-01, by: platform-ml }
  - { to: qualified, on: 2026-10-08, by: platform-ml, evidence: bench-2026-10-07 }
  - { to: limited, on: 2026-10-10, by: platform-ml, evidence: canary-plan-77 }
  - { to: approved, on: 2026-10-24, by: platform-ml, evidence: canary-77-report }
  - { to: quarantined, on: 2026-12-19T09:02Z, by: drift-monitor, evidence: DRIFT-2291 }
```

Record `apr-0157`, the same model revision from the same provider and region for the `code-review` workload, is unaffected: it has its own evidence and its own state.

A withdrawal verification report:

```text
withdrawal: apr-0142 v4 -> quarantined          committed 2026-12-19 09:02:11Z
in-flight handling: complete (3 calls finished, outputs tagged apr-0142 v4)
dispatches under apr-0142 after commit: 0                                   PASS
reachable-route check (entry points: 3 aliases, 2 routing tables, 4 fallback chains)
  apr-0142 scope reachable from: none                                       PASS
forced paths (staging, production config 2026-12-19.2)
  primary 503                    -> apr-0188 claude-sonnet-y (approved)      PASS
  fallback 1 rate limit          -> apr-0188 claude-sonnet-y (approved)      PASS
  context overflow               -> stopped: no eligible record             PASS
  queued job job-8812 (named apr-0142)   -> redirected to apr-0188          PASS
  rollback to config 2026-12-12.1        -> rejected by route check         PASS
clean-up finished: 2026-12-19 09:07Z (stated maximum 15 min)
served-call incident rule: armed (full identity)
```

A served-call record that rule 13 evaluates:

```json
{
  "run_id": "run_41af…",
  "approval": { "record_id": "apr-0157", "version": 2 },
  "gen_ai.response.model": "claude-sonnet-x-20261001",
  "provider": "aws-bedrock",
  "region": "ap-southeast-2",
  "workload": "code-review/internal/pr-review",
  "harness": "agent-harness 3.2.0"
}
```

Same model revision as the quarantined `apr-0142`, but a different, approved record: no incident.

## Anti-patterns

- Approving "the model" once and letting any workload route to it.
- Treating a deployment that appears in the provider's catalog or the gateway config as approved.
- Shipping a prompt or tool-schema change and leaving the approval that was tested on the old one active.
- Letting `review_by` pass with no consequence, or having no `valid_until`.
- Treating the clean-up window as a grace period in which the withdrawn deployment may still serve.
- Caching record state with a TTL and calling the withdrawal effective at commit.
- Removing the primary alias and calling the deployment retired while a fallback chain still names it.
- Checking eligibility when a job is enqueued, so a job queued before the withdrawal still runs on the withdrawn deployment.
- Rolling back to "the last config that worked" without checking whether it reintroduces a withdrawn deployment.
- Alerting on model revision alone, so withdrawing one deployment pages for every other deployment of the same revision.
- Retesting capability on every price change, or never reassessing cost because capability did not change.
- Letting a quarantined record go straight back to `approved` without passing qualification and canary again.

## Checklist

- [ ] Each deployment, workload and harness version has its own versioned record with a record ID, required capabilities and recorded dependencies
- [ ] Every `limited` or `approved` record has `review_by` and `valid_until`, and `retire_at` when known, each enforced as rule 3 states
- [ ] Every record starts at `candidate`; records use only the six states and the listed transitions; tightening is open, loosening needs the owner; `retired` is terminal
- [ ] Each trigger in rule 5 has its stated effect
- [ ] A changed recorded dependency blocks dispatch under the record until it is assessed or the record is quarantined
- [ ] Dispatch under a withdrawn record stops at the commit; record state is read at dispatch time and the check fails closed
- [ ] Each record has an `in_flight` setting, and safety, security or data-handling withdrawals use `cancel`
- [ ] Queued, scheduled and retried work naming a withdrawn deployment is redirected to an eligible record or stopped
- [ ] Clean-up has a stated maximum time, the finish time is recorded, and the window never permits dispatch
- [ ] Rollbacks and restores that reintroduce a withdrawn deployment are rejected
- [ ] Every withdrawal has a reachable-route check on record, and forced failure paths where a test environment exists
- [ ] Every served call records its full approval identity; incidents fire on a withdrawn or missing record, never on model revision alone
