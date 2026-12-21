---
title: Bind every production trace to its observed outcome
description: Record an observed outcome for each production run, keyed by run ID, so the improvement loop has a label and not only a story.
id: BP-0157
domain: D.OPS.OBS
type: guideline
roles: [orchestrator, reviewer, implementer]
stage: [operate, verify]
status: draft
version: 1.2.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12]
updated: 2026-12-21
reviewed: 2026-12-21
review_by: 2027-06-21
related: [BP-0039, BP-0051, BP-0103, BP-0083, BP-0006, BP-0040, BP-0067, BP-0127, BP-0180]
superseded_by: null
sources:
  - title: Agent Shapes — From Long-Horizon to Open-Ended (Yacine Mahdid, AI Engineer 2026)
    url: https://youtu.be/QMtY2ZVLyUY
    note: Describes the outer improvement loop of collecting traces, reading them and fixing the harness, and names the attachment of the outcome as the hardest part; behind rules 1 to 4.
  - title: Continued Training with Entropy Preserving RL (Applied Compute)
    url: https://www.appliedcompute.com/research/continued-training-with-entropy-preserving-rl
    note: Shows that a run can improve its score and end at a worse checkpoint, which is why an unlabelled trace is not enough evidence to change the system; behind rule 4.
  - title: Trace agent runs end to end (BP-0039)
    url: https://agentpractices.dev/operations/observability/trace-agent-runs/
    note: Owns the content of a trace, including the run-level final status; that status is the agent's own report, which is the gap rules 2 and 5 close.

  - title: "GDPR — Article 5: principles relating to processing of personal data"
    url: https://gdpr-info.eu/art-5-gdpr/
    note: Purpose limitation, storage limitation and data minimisation (Art. 5(1)(b), (c) and (e)); an outcome permitted for operations is not thereby permitted for tuning; behind rules 8 and 10.
  - title: "GDPR — Article 6: lawfulness of processing"
    url: https://gdpr-info.eu/art-6-gdpr/
    note: "Further processing for a purpose beyond the collection purpose must pass the compatibility test of Art. 6(4), except where it rests on consent or on qualifying Union or Member State law; under Recital 50 compatible further processing can keep the original legal basis; behind rule 9."
  - title: "GDPR — Article 7: conditions for consent"
    url: https://gdpr-info.eu/art-7-gdpr/
    note: "Withdrawal of consent (Art. 7(3)): the data subject may withdraw at any time, and withdrawal does not affect the lawfulness of processing already carried out; behind rule 11."
  - title: "GDPR — Article 21: right to object"
    url: https://gdpr-info.eu/art-21-gdpr/
    note: "A distinct right from a withdrawal under Art. 7(3): where processing rests on legitimate interests, the data subject may object, and the processing must stop unless compelling grounds apply; behind rule 11."
---

## Rules

1. **MUST** define the outcome that decides if a run was good, before trace collection starts. Name the person or the system that records it.
2. **MUST** key each outcome to the run ID. Write the run ID on the record that the outcome joins to, and store the outcome in a ledger that the trace can join, so each run has a label after the fact. When more than one store holds a candidate key (a bead ID, a session ID, a run ID), state which store is canonical and which system writes the run ID there.
3. **MUST** state the delay of the outcome. Mark a run that is inside the delay window as pending. Do not count a pending run as a success.
4. **MUST NOT** change the harness, the prompts or the models on the strength of traces that have no outcome. Such a trace is a record, not evidence.
5. **MUST** use an outcome that the agent does not write. Examples are an operator decision, a downstream system state, or a later correction.
6. **SHOULD** attach the outcome to the case as well as to the run, so that several attempts at one task do not increase the success count.
7. **SHOULD** record why the outcome definition changed, and relabel history only with a stated reason.

### Decide reuse

8. **MUST** decide whether each labelled outcome may be reused for learning or tuning, and record that decision on the outcome record: purpose, tenant scope, provenance and retention, under [BP-0136](/security-safety/data-sovereignty-privacy/record-the-purpose-when-an-action-is-sensitive/) rules 1 to 3.
9. **MUST NOT** reuse an outcome for learning or tuning when the record does not permit it. An unknown permission means operational use only.
10. **MUST** export only the fields the permitted purpose needs, and record with each dataset version the policy revisions that used it, as [BP-0127](/operations/evaluation/bind-every-model-metric-to-its-model-and-data-versions/) rule 1 does for a metric. Keep personal data out of the export, as [BP-0067](/security-safety/data-sovereignty-privacy/keep-agent-data-where-it-is-allowed/) rule 8 requires.
11. **MUST** exclude an outcome from tuning after its permission is withdrawn, and reassess each dataset, metric and policy revision that used it under rule 7.
12. **MUST** test the decision with two verified outcomes where one permits learning and one does not: both stay in operational reporting, and only the permitted one enters the tuning dataset.

## When to apply

A trace records what the agent did. The run status in it records what the agent said about it. Neither says whether the work was good. A support reply that the customer accepted, a change that was merged and kept, a quote that the buyer signed, and a ticket that came back the same week are all outcomes, and none of them appears in the trace.

The gap matters because an improvement loop needs labels. Collect a thousand traces and read them, and every conclusion rests on the agent's own account of success, which is exactly the account that fails when the agent is wrong or has found a shortcut. The fix is small and unglamorous: define the outcome before collection starts, store it against the run ID, and refuse to improve from traces that have no outcome. Late outcomes make this harder, not optional. A run that is still inside its feedback window is pending, and a pending run counted as a success quietly teaches the loop the wrong lesson.

An outcome, once joined, is still only an operational record. It was collected to say whether the run was good, under the terms that let the work happen, and the right to run it is not the right to learn from it. In a multi-tenant router two runs with equally complete outcomes can differ in which of them may teach the router. The handoff from the operational ledger to a learning dataset is a new purpose, and it needs a recorded decision.

Use it wherever an agent's output has a consumer who later judges it: a reply a person sends or edits, a change that is merged, reverted or reopened, a quote a buyer accepts, a report that leads to a decision, a record that a downstream system validates. It applies to a single agent and to a workflow, and it matters most when the work is long enough that nobody remembers the individual runs by the time the outcome arrives.

Apply it when traces already exist but the team cannot say which of them were good, which is the usual state after a few months of collection. Apply it before any loop that is meant to improve the harness from its own production data.

It is not needed for a scratch run that nobody acts on, or for an evaluation with its own checks, which already produces an outcome. Do not attach a guessed outcome to satisfy the rules. A wrong label is worse than a pending one, because it survives review.

Rules 8 to 12 apply wherever labelled outcomes leave the operational store for learning or tuning: a learning router ([BP-0180](/operations/model-gateways-routing/govern-adaptive-model-routing-by-verified-outcomes-and/) rule 4), an evaluation set, or a prompt, model or harness change made under rule 4. Outcomes used only for operational reporting do not need a reuse decision beyond rule 8's default.

## Procedure

1. Write the outcome definition in one paragraph: what counts as good, what counts as bad, and who decides. Include the case-level outcome and the run-level one.
2. Set the delay: how long after a run the outcome is usually known, and the date after which a pending run is treated as unknown rather than open.
3. Add the run ID to the record where the outcome appears, or add the outcome to a ledger keyed by run ID. One of the two systems must carry the other's key. Name the canonical store and the system that writes the run ID; a pipeline with a work-item ledger, an orchestration store and a code host has three candidate keys and no join until one is chosen.
4. Build the join and the report that uses it. A report that lists runs without outcomes is the first thing to read each week.
5. Change the improvement loop to read only labelled runs. Unlabelled runs stay available for debugging and are excluded from decisions.
6. Record the outcome definition and its version. When the definition changes, say why and mark the history that was relabelled.
7. Check the label against a sample by hand. A ledger that is mostly wrong is a measurement defect, not a data set.
8. Set the reuse decision on each outcome record before any export: purpose, tenant scope, provenance and retention. When a tenant or contract grants no permission, record `operational_only`.
9. Export a tuning dataset from permitted outcomes only, with the minimal fields, and stamp it with a dataset version. Record the policy revisions that consumed that version.
10. On withdrawal, remove the outcome from the tuning dataset, then reassess the metrics and policy revisions that used its version, as step 6 does for a relabelled outcome.

## Examples

An outcome ledger as one line per run, with the outcome arriving later:

```jsonl
{"run_id":"r-0042","case_id":"quote-881","state":"pending","window_days":14}
{"run_id":"r-0042","case_id":"quote-881","state":"accepted","outcome":"buyer signed","recorded_by":"crm","recorded_at":"2026-12-19T02:11:00Z"}
{"run_id":"r-0091","case_id":"quote-902","state":"rejected","outcome":"price corrected by engineer","recorded_by":"operator","recorded_at":"2026-12-15T23:40:00Z"}
```

The join that produces the labelled set used for improvement:

```sql
SELECT t.run_id, t.prompt_version, o.outcome
FROM traces t
JOIN outcomes o USING (run_id)
WHERE o.state IN ('accepted', 'rejected', 'reworked');
```

A weekly headline that refuses to hide the unlabelled runs:

```text
runs 1204 | accepted 61% | rejected 14% | reworked 9% | pending 12% | unknown 4%
```

The improvement backlog reads the first three percentages. The last two are a measurement problem, not a success rate.

Three stores with one canonical key. The orchestrator writes the run ID when the run starts; every record that must join carries it:

```text
work-item ledger   holds the bead and its bead ID, and records run_id: r-0042
orchestration      holds the run and its messages, and writes the run ID   ← canonical
code host          holds the merge state that becomes the outcome; the commit or pull request carries Run-Id: r-0042
outcome ledger     {"run_id":"r-0042","state":"accepted", ...}
```

Two verified outcomes from two tenants, one line each; only the first may teach the router:

```jsonl
{"run_id":"r-0210","tenant":"t-a","state":"accepted","reuse":{"purpose":"router_tuning","tenant_scope":"t-a","provenance":"contract-c-14","retention_days":90,"state":"permitted"}}
{"run_id":"r-0211","tenant":"t-b","state":"accepted","reuse":{"purpose":"operational_reporting","tenant_scope":"t-b","provenance":"contract-c-15","retention_days":30,"state":"operational_only","reason":"no reuse permission for tuning on record"}}
{"dataset":"router-tuning@7","consumer_tenant":"t-a","outcomes":["r-0210"],"fields":["task_class","route","outcome"],"policy_revisions":["routing-policy@12"]}
{"withdrawn":"r-0210","at":"2027-02-03","excluded_from":["router-tuning@7"],"reassess":["routing-policy@12"]}
```

Both runs appear in the weekly operational report. The join that builds the tuning set checks the whole decision and takes the consumer tenant as a parameter:

```sql
SELECT t.run_id, t.task_class, t.route, o.outcome
FROM traces t
JOIN outcomes o USING (run_id)
WHERE o.state IN ('accepted', 'rejected', 'reworked')
  AND o.reuse_state = 'permitted'
  AND o.reuse_purpose = 'router_tuning'
  AND o.reuse_tenant_scope = t.tenant
  AND t.tenant = :consumer_tenant
  AND o.recorded_at + o.reuse_retention_days * INTERVAL '1 day' > now()
  AND NOT EXISTS (SELECT 1 FROM withdrawn w WHERE w.run_id = o.run_id);
```

Each condition maps to a decision field: the permission, the permitted purpose, the tenant scope on the origin, the consumer tenant, the retention, then the withdrawal ledger. One build of the set serves one consumer tenant. Two tenants with separate permissions never share a tuning set. A shared dataset needs a scope that names the other tenant explicitly.

## Anti-patterns

- Using the agent's own "done" status as the outcome.
- Counting finished runs as successes because the outcome has not arrived yet.
- Recording outcomes only in a chat thread, where the join cannot reach them.
- Letting the same agent that did the work also record whether the work was good.
- Changing a prompt because a handful of traces looked good, with no outcomes attached.
- Relabelling history silently when the definition changes, so old numbers look better than they were.
- A run ID that lives only in one store, so the outcome cannot be joined to the run without an undocumented convention.
- Treating a pending run as bad, which punishes slow feedback rather than bad work.
- Treating a verified outcome as learning evidence because its join is complete.
- Copying the whole trace into a tuning dataset because the export already had it.
- Dropping a withdrawn outcome from the next dataset and leaving the policy revisions trained on it unexamined.
- Writing the rule against unpermitted reuse as "do not export" and never running the test of rule 12.

## Checklist

- [ ] The outcome definition exists, and a person or system is named to record it
- [ ] Each outcome is keyed to the run ID, in a ledger the trace can join
- [ ] The feedback delay is stated, and pending runs are not counted as successes
- [ ] No harness, prompt or model change is justified by unlabelled traces
- [ ] The outcome is recorded by someone other than the agent that did the work
- [ ] Outcomes attach to the case as well as the run
- [ ] Changes to the definition are recorded, and relabelled history is marked
- [ ] When several stores exist, the canonical store and the writer of the run ID are named
- [ ] Each outcome record carries its reuse decision: purpose, tenant scope, provenance and retention
- [ ] No outcome with unknown or missing reuse permission enters a learning or tuning dataset
- [ ] Tuning exports carry only the minimal fields, and each dataset version records the policy revisions that used it
- [ ] A withdrawn outcome is excluded and every dataset, metric and policy revision that used it is reassessed
- [ ] A test shows two verified outcomes staying in operational reporting while only the permitted one enters the tuning dataset
