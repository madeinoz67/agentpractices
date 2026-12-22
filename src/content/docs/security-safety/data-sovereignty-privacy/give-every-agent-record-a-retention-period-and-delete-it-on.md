---
title: Give every agent record a retention period, and delete it on schedule
description: Assign every record kind agents produce a stated purpose, owner and retention period, enforce it with a scheduled cleanup that reports each run, keep the small governance record separate from raw content, and audit retention across every store.
id: BP-0189
domain: D.SEC.DAT
type: guideline
roles: [orchestrator, planner, implementer]
stage: [plan, operate]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8]
updated: 2026-12-22
reviewed: 2026-12-22
review_by: 2027-06-22
related: [BP-0067, BP-0039, BP-0033, BP-0040, BP-0051, BP-0032, BP-0060, BP-0137]
superseded_by: null
sources:
  - title: "GDPR Article 5 — Principles relating to processing of personal data"
    url: https://gdpr-info.eu/art-5-gdpr/
    note: Storage limitation — personal data is kept no longer than necessary for its purpose; the basis for the shortest-period default and the deletion duty in rules 1 and 2.
  - title: "GDPR Article 17 — Right to erasure"
    url: https://gdpr-info.eu/art-17-gdpr/
    note: The deletion duty behind rule 6 — erasure on request, including copies and backups, with the narrow exceptions that a recorded hold in rule 7 covers.
  - title: "NIST SP 800-53 Rev. 5 — Audit Record Retention (AU-11)"
    url: https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final
    note: Audit records are retained for a defined period consistent with the records retention policy and kept for after-the-fact investigation; grounds the separate governance record in rule 4 and the recorded floors and holds in rule 7.
  - title: "NIST SP 800-88 Rev. 1 — Guidelines for Media Sanitization"
    url: https://csrc.nist.gov/pubs/sp/800/88/r1/final
    note: Deletion and sanitization expectations across copies and backups, the basis for rule 6 covering backups, caches and indexes rather than the primary store alone.
---

## Rules

### Set a period for every record kind

1. **MUST** give every record kind agents produce — review requests and results, review records, evidence files, traces, logs, transcripts, tool outputs, metrics and benchmark sets — a stated purpose, an owner and a retention period, the shortest that serves the purpose, and record that table in the repository beside the data ([BP-0067](/security-safety/data-sovereignty-privacy/keep-agent-data-where-it-is-allowed/) rules 2 and 9).

### Enforce it on a schedule

2. **MUST** enforce each period with a scheduled cleanup that deletes expired records and reports each run; a record found without a retention class or a valid expiry, or expired and not deleted, is a defect and raises an alert.

### Keep only what the purpose allows

3. **MUST NOT** retain secrets at all ([BP-0033](/security-safety/least-privilege-secrets/keep-secrets-out-of-agent-context/) rules 2 and 5); redact or pseudonymise personal or restricted data before the record is written, not when it is read.

### Separate governance evidence from raw content

4. **MUST** keep the small governance record — decisions, approvals, signed digests or hashes of what was reviewed, and the audit trail — for the period its rule requires ([BP-0040](/operations/observability/keep-an-audit-trail/) rule 8), separate from the raw content it was derived from, so raw content can expire without losing the evidence ([BP-0039](/operations/observability/trace-agent-runs/) rule 5).
5. **SHOULD** prefer derived summaries and aggregates — counts, scores, rework metrics — over keeping raw transcripts or full prompts once the summary is verified, and drop the raw copy when its period ends.

### Delete on request, and hold what must stay

6. **MUST** be able to delete every record about a subject, task or repository from every store that holds one — primary store, backups, caches, indexes — record the deletion and its verification ([BP-0137](/security-safety/data-sovereignty-privacy/find-sensitive-data-by-scanning-and-prove-its-removal-by-re/) rule 4), and make backups follow a bounded expiry or carry a deletion tombstone applied on restore ([BP-0060](/operations/backup-recovery/back-up-and-recover-agent-systems/)).
7. **MUST** record any legal or contractual retention floor or hold that overrides deletion for a record class, keep those records in a marked hold that neither the scheduled cleanup nor a deletion request can delete from until released, and still delete everything else.

### Audit what is actually stored

8. **SHOULD** audit retention on a regular cadence — list stores, oldest record, expired-but-present count, last successful cleanup and any cleanup failures — and publish the result where the team already looks ([BP-0051](/operations/observability/observe-agent-workflows/) rule 5).

## When to apply

Agent teams now collect a large pile of records: review requests and results, review records, evidence files, traces, logs, transcripts, tool outputs, benchmark sets and metrics. Without a retention policy the pile grows without limit, keeps sensitive material longer than its purpose needs, and makes deletion requests and audits depend on whoever remembers where copies live. The usual failures are traces or review records kept forever because nobody set a period; raw prompts kept when only a summary or a count was needed; a deletion request honoured in one store while another still holds the record; cleanup jobs that fail silently; and approval or audit evidence deleted with the raw content it was derived from, so a decision can no longer be proven.

[BP-0067](/security-safety/data-sovereignty-privacy/keep-agent-data-where-it-is-allowed/) maps the stores and requires a retention decision for each; [BP-0039](/operations/observability/trace-agent-runs/) requires trace content to be kept only for a defined retention period; [BP-0040](/operations/observability/keep-an-audit-trail/) owns the audit record and its retention. This practice owns the retention table itself, the scheduled cleanup that enforces it, the separation that lets raw content expire without losing the governance record, and the retention audit.

Apply it to every agent team or factory that writes records about its runs, reviews, evidence, evaluations or traces, especially where those records may contain personal, confidential or restricted data.

## Procedure

1. Inventory every record kind the team produces and every store that holds a copy: primary data stores, object storage, log and trace backends, caches, search and vector indexes, backups, and vendor-side stores. Use the store map from [BP-0067](/security-safety/data-sovereignty-privacy/keep-agent-data-where-it-is-allowed/) rule 1 as the starting point (R1).
2. For each kind write its purpose, its owner, the shortest retention period that serves that purpose, and whether it carries personal or restricted data. Default to denying the unclassified: a record that matches no class is a defect, not something kept indefinitely (R1, R2).
3. Commit the table to the repository beside the data it governs, for example `retention.yaml` in the service directory, and change it like code through review. The table is the one source of truth the cleanup reads (R1).
4. Stamp every record at write time with its class and expiry, and apply redaction or pseudonymisation before the write so secrets are never stored and personal data is minimised at the boundary. A hold is a separate flag on the record: it never replaces or extends the expiry, so releasing the hold returns the record to its normal schedule (R2, R3, R7).
5. Run a scheduled cleanup for each store. It deletes records whose expiry has passed, skips records under an active hold, writes a run report — records deleted per class, cutoff, failures, and unclassified, missing or invalid expiry, and expired-but-present defects — and exits non-zero on failure so the scheduler alerts (R2).
6. Before raw content expires, write the small governance record it supports: the decision, who approved it and when, a signed digest or hash of the reviewed content, and the matching audit trail entry. Keep that record in its own store with its own period, under the rule that governs the action ([BP-0040](/operations/observability/keep-an-audit-trail/) rule 8), not in the raw content's bucket (R4).
7. Once a derived summary or aggregate — counts, scores, rework metrics — is verified against the raw content, keep the summary and drop the raw transcripts and prompts when their period ends (R5).
8. Implement deletion for a subject, task or repository as one operation over every store in the inventory. First check active holds and exclude every held record from the deletion set: a deletion request deletes everything else and reports the held records as kept, never deletes them. Then delete from the primary store, caches and indexes, record a deletion tombstone against backups (or rely on a bounded backup expiry), and verify by re-scanning ([BP-0137](/security-safety/data-sovereignty-privacy/find-sensitive-data-by-scanning-and-prove-its-removal-by-re/) rule 4). Record the per-store deleted, held and failed counts with the request and its verification (R6, R7).
9. Register every legal or contractual floor or hold with the class and scope it covers, its authority, its review date and its release condition. The cleanup must refuse to delete held records and keep deleting everything else; release a hold only by a recorded act (R7).
10. Schedule the retention audit — for example weekly — and publish its result on the surface the team already reads: stores and classes, oldest record per class, expired-but-present count, last successful cleanup and time since it, cleanup failures. Alert when the last successful cleanup is older than its schedule allows (R2, R8).

## Examples

One retention table, committed beside the data. `default: deny` makes an unclassified record a defect; `holds` overrides the period for the named records only:

```yaml
# author: Stephen Eaton
# retention.yaml — one class per record kind the team produces.
# A record that matches no class is a defect (R2); it is not kept by default.
default: deny
classes:
  - name: review-requests
    purpose: route a change to a reviewer
    owner: orchestrator
    period: 30d
  - name: review-results
    purpose: show findings on a change
    owner: reviewer
    period: 90d
    content: redacted
  - name: review-records
    purpose: prove what was reviewed, by whom, and what was approved
    owner: orchestrator
    period: 400d
    derived_from: [review-requests, review-results, transcripts]
    content: governance       # decisions, approvals, signed digests; no raw content (R4)
  - name: evidence-files
    purpose: reproduce a review finding
    owner: reviewer
    period: 90d
  - name: traces
    purpose: debug and cost runs
    owner: platform
    period: 30d
    content: redacted         # prompts and tool outputs excluded by default (BP-0039)
  - name: logs
    purpose: diagnose incidents
    owner: platform
    period: 14d
    content: redacted
  - name: transcripts
    purpose: audit sample of agent runs, and rework measurement
    owner: platform
    period: 14d
    after_summary: verified   # drop once the count metrics are verified (R5)
  - name: tool-outputs
    purpose: trace evidence for failed runs
    owner: platform
    period: 7d
  - name: metrics
    purpose: cost, latency and rework trends
    owner: orchestrator
    period: 400d
  - name: benchmark-sets
    purpose: evaluate model or prompt changes
    owner: evaluator
    period: 180d

holds:
  - class: transcripts
    scope: "case-2026-114"     # subject, task or repository this hold covers
    authority: "counsel memo 2026-12-01"
    raised: 2026-12-01
    review_by: 2027-03-01
    release: pending           # release only by a recorded act (R7)
```

The cleanup's run report. A run with failures exits non-zero and alerts; expired-but-present records that were not deleted are counted as defects:

```text
retention cleanup — 2026-12-22T03:00Z — store: agent-records
class               expired  deleted  held  failed  oldest remaining
transcripts              44       41     3       0  2026-12-09 (13d)
tool-outputs            118      118     0       0  2026-12-15 (7d)
traces                   96       96     0       0  2026-11-22 (30d)
review-requests          12       12     0       0  2026-12-01 (21d)
review-records            0        0     0       0  2026-01-04 (352d)
defects: 0 unclassified, 0 expired-but-present
result: ok — 267 deleted, 0 failed
held (not deleted): transcripts case-2026-114 — 3 records
```

An unclassified record is a defect with an alert, not a quiet default:

```json
{
  "defect": "no-retention-class",
  "store": "agent-records",
  "key": "runs/7f3a/raw-prompt.txt",
  "written_at": "2026-12-21T10:14:03Z",
  "alert": "retention-defect",
  "owner": "platform"
}
```

A subject-deletion record covers every store that held a copy, with its verification (R6):

```json
{
  "request": "delete-subject",
  "subject": "task:repo=madeinoz67/agentpractices#366",
  "recorded_at": "2026-12-22T04:10Z",
  "stores": [
    { "store": "primary-db", "deleted": 12, "held": 2, "verified_by": "rescan: 0 matches outside the hold; 2 held records remain" },
    { "store": "vector-index", "deleted": 6, "held": 0, "verified_by": "rescan: 0 matches" },
    { "store": "cache", "deleted": 2, "held": 0, "verified_by": "keys expired" },
    { "store": "backup-2026-12-20", "deleted": 0, "held": 0, "tombstone": "backups/2026-12-20.toml", "applies": "restore" }
  ]
}
```

Stamp a record at write time, plan the purge by expiry, and apply holds separately so releasing one returns the record to its schedule. The plan reports every defect — a missing class, or a missing or invalid expiry — rather than skipping it, and only the store's confirmed deletions are reported as deleted:

```ts
// author: Stephen Eaton
type RetentionClass = { name: string; days: number };

type StoredRecord = {
  id: string;
  subject?: string;
  retentionClass?: string;
  expiresAt?: string; // kept when hold is set, so a released hold is eligible again
  hold?: boolean;
};

export function stamp(cls: RetentionClass | undefined, now = new Date()) {
  if (!cls) throw new Error('retention: record has no retention class'); // R2 defect
  return {
    retentionClass: cls.name,
    expiresAt: new Date(now.getTime() + cls.days * 86_400_000).toISOString(),
  };
}

export function planPurge(records: StoredRecord[], now = new Date()) {
  const deleteCandidates: string[] = [];
  const held: string[] = [];
  const defects: Array<{ id: string; defect: string }> = [];

  for (const r of records) {
    if (!r.retentionClass) {
      defects.push({ id: r.id, defect: 'no retention class' });
      continue;
    }
    const expires = r.expiresAt ? new Date(r.expiresAt) : null;
    if (!expires || Number.isNaN(expires.getTime())) {
      defects.push({ id: r.id, defect: 'missing or invalid expiresAt' });
      continue;
    }
    if (r.hold) held.push(r.id); // R7: never a deletion candidate while held
    else if (expires <= now) deleteCandidates.push(r.id);
  }
  return { deleteCandidates, held, defects };
}

export function planSubjectDeletion(records: StoredRecord[], subject: string) {
  const matching = records.filter((r) => r.subject === subject);
  return {
    deleteCandidates: matching.filter((r) => !r.hold).map((r) => r.id),
    held: matching.filter((r) => r.hold).map((r) => r.id), // R7: a deletion request keeps held records
  };
}

// The store performs the delete and returns the ids it confirms deleted.
export async function runPurge(
  store: { delete(ids: string[]): Promise<string[]> },
  records: StoredRecord[],
  now = new Date(),
) {
  const plan = planPurge(records, now);
  const deleted = await store.delete(plan.deleteCandidates);
  return {
    deleted,
    held: plan.held,
    defects: plan.defects,
    expiredButPresent: plan.deleteCandidates.filter((id) => !deleted.includes(id)), // R2 defect
  };
}
```

## Anti-patterns

- **Traces or review records kept forever because nobody set a period.** The store's default is not a policy; a class with a stated purpose, owner and period is (R1).
- **One global "keep 90 days".** Review records and approvals that must outlive the raw content get deleted with it, or raw prompts that should expire in days are kept for months (R1, R4).
- **A cleanup that fails silently.** A job whose failure goes nowhere leaves expired records in place while the dashboard says it runs; the run must report and alert on failure (R2, R8).
- **Keeping an unclassified record because it is easier.** A record with no retention class is a defect that raises an alert, not something to leave in place (R2).
- **Redacting personal data at read time.** The full value is still stored, still copied into backups, and still there for a deletion request to chase; redact or pseudonymise before the write (R3).
- **Secrets in logs or transcripts "for debugging".** Secrets are not retained at all; rotate any secret that reached a log or transcript ([BP-0033](/security-safety/least-privilege-secrets/keep-secrets-out-of-agent-context/) rule 6) (R3).
- **Approval and audit evidence deleted with the raw content it came from.** A signed digest of what was reviewed plus the approval record is small, separate and provable after the raw content expires (R4).
- **Keeping the full transcript when a count would do.** Counts, scores and rework metrics answer most questions; keep the raw copy only while its purpose and period need it (R5).
- **Honouring a deletion request in one store only.** The database row is gone while the vector index, cache, log backend or backup still holds it. Deletion is a cross-store operation with verification, and backups carry a tombstone or a bounded expiry (R6).
- **A hold applied to the whole store.** A legal hold on one case freezes the whole retention schedule and everything else grows; hold only the named records and keep deleting the rest (R7).
- **Deleting held records because a deletion request asked for them.** A hold overrides both the scheduled cleanup and a deletion request; exclude held records from the deletion set and report them as kept (R6, R7).
- **A retention audit that lives in a script nobody reads.** Publish oldest record, expired-but-present and last successful cleanup where the team already looks, and alert on stale cleanup (R8).

## Checklist

- [ ] Every record kind agents produce has a stated purpose, owner and shortest serving retention period, in a table committed beside the data (R1)
- [ ] A scheduled cleanup enforces each period, reports each run, alerts on failure, and flags a record with no class, a missing or invalid expiry, or expired-but-not-deleted as a defect (R2)
- [ ] No secrets retained; personal and restricted data redacted or pseudonymised before writing (R3)
- [ ] The small governance record — decisions, approvals, signed digests or hashes, audit trail — is kept separately for its required period so raw content can expire (R4)
- [ ] Derived summaries and aggregates are preferred over raw transcripts and prompts once verified; the raw copy is dropped at the end of its period (R5)
- [ ] Deletion for a subject, task or repository covers every store — primary, backups, caches, indexes — is verified by re-scan, and is recorded; backups expire within a bounded period or carry a deletion tombstone (R6)
- [ ] Every legal or contractual retention floor or hold is recorded with its class, scope and authority; held records keep their expiry and are in a marked hold that neither the scheduled cleanup nor a deletion request can delete from until released, and everything else is still deleted (R7)
- [ ] A regular retention audit reports stores, oldest record, expired-but-present count, last successful cleanup and cleanup failures on the surface the team reads (R8)
