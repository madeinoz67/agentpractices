---
title: Find sensitive data by scanning, and prove its removal by re-scanning
description: Scan at the data boundary, state whether a scan was exhaustive, and verify deletion by re-scanning rather than trusting the delete call.
id: BP-0137
domain: D.SEC.DAT
type: guideline
roles: [implementer, reviewer]
stage: [build, verify, operate]
status: draft
version: 1.0.1
rule_ids: [R1, R2, R3, R4, R5, R6]
updated: 2026-11-30
reviewed: 2026-11-30
review_by: 2027-11-30
related: [BP-0067, BP-0120, BP-0040]
superseded_by: null
sources:
  - title: "Palantir Foundry — Sensitive Data Scanner: create a scan"
    url: https://www.palantir.com/docs/foundry/sensitive-data-scanner/create-a-sensitive-data-scan/
    note: Scan at the data boundary (rule 1), test with actions disabled (rule 2), and exhaustive versus sampled scanning (rule 3)
  - title: "Palantir Foundry — Sensitive Data Scanner: match actions"
    url: https://www.palantir.com/docs/foundry/sensitive-data-scanner/create-match-actions/
    note: Obfuscation actions are not reversible, which is why irreversibility is marked in advance (rule 5)
  - title: "Palantir Foundry — Sensitive Data Scanner: media set scanning"
    url: https://www.palantir.com/docs/foundry/sensitive-data-scanner/media-set-scanning/
    note: Re-scan after deletion to verify the match is gone (rule 4)
  - title: Palantir Foundry — Data Lifetime FAQ
    url: https://www.palantir.com/docs/foundry/data-lifetime/FAQ/
    note: Marked for deletion is not deleted; a real purge window applies (rule 6)
---

Sensitive data is assumed to be where its owner put it. A copy made six months ago, an export, a derived table nobody remembers: none of them is scanned. When data is deleted, the delete call is trusted as proof. A scan that sampled the data is reported as if it were exhaustive, so its silence is read as absence.

Make discovery evidence-based, and make deletion something you verify rather than assert.

## Rules

1. **MUST** scan at the data boundary where data enters, rather than assuming where sensitive data sits, and **MUST** rescan on a schedule.
2. **MUST** run detection with its automated actions disabled until its precision is proven, then enable the actions.
3. **MUST** state whether a scan was exhaustive or sampled; only an exhaustive scan supports a claim that the data is absent.
4. **MUST** verify a deletion by re-scanning and confirming the match is gone, not by trusting the delete call.
5. **MUST** mark any irreversible automated action as irreversible, in the interface and the documentation, before it can run.
6. **MUST** publish the real purge window and **MUST NOT** treat a record marked for deletion as deleted.

## When to apply

- Data enters from a new source
- A new dataset or export is created
- A deletion is claimed for personal or sensitive data
- A policy requires periodic discovery

## Procedure

1. Scan at the boundary where data enters, and rescan on a schedule.
2. Run detection with its automated actions disabled until the precision of the match is known.
3. Record whether each scan was exhaustive or sampled, and treat a sampled result as a lead, not as proof of absence.
4. After a deletion, re-scan and confirm the match is gone.
5. Mark any irreversible action as irreversible before it runs.
6. Publish the real purge window, and do not treat a record marked for deletion as deleted.

## Examples

A new supplier feed is scanned at ingestion. The scan finds a national identifier in a free-text field, and the match action applies a marking to the dataset rather than deleting the field.

A deletion is reported by the delete call. A re-scan still matches in a derived copy that nobody had listed, so the deletion is not complete until that copy is handled.

## Anti-patterns

- Scanning only the datasets someone remembered.
- Enabling automated actions before the match is tuned.
- Reporting a sampled scan as proof that data is absent.
- Trusting the delete call as evidence of deletion.
- Calling an irreversible action reversible.

## Checklist

- [ ] Scans run at the data boundary on a schedule
- [ ] Automated actions are disabled until precision is known
- [ ] Each scan is labelled exhaustive or sampled
- [ ] Deletion is verified by re-scanning
- [ ] Irreversible actions are marked as such
- [ ] The real purge window is published
