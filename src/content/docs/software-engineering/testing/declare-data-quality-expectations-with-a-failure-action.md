---
title: Declare data-quality expectations with a failure action
description: State each quality rule as a declarative constraint with a failure action, gate where trust begins, and never let warn-only stand as a control.
id: BP-0142
domain: D.SWE.TST
type: guideline
roles: [implementer, reviewer]
stage: [build, verify, operate]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5]
updated: 2026-12-01
reviewed: 2026-12-01
review_by: 2027-12-01
related: [BP-0132, BP-0038, BP-0114]
superseded_by: null
sources:
  - title: Databricks — Lakeflow pipelines concepts
    url: https://docs.databricks.com/ldp/concepts
    note: "An expectation is a SQL boolean constraint with a declared failure action: warn, drop or fail (rules 1 and 2)"
  - title: Databricks — How to use pipelines
    url: https://docs.databricks.com/ldp/concepts/how-to-use-pipelines
    note: Gates sit at the boundary where trust starts so downstream stages do not re-check (rule 4)
---

Data quality is checked outside the pipeline, after the data has been published, and a failing rule produces an alert rather than a stop. Downstream stages re-check because nobody knows where trust begins, and a rule that only warns is mistaken for a control.

An expectation is a constraint with a consequence. Writing it down, with the action it triggers, is what makes the gate real.

## Rules

1. **MUST** define each data-quality rule as a declarative constraint on the data, kept with the pipeline definition rather than in a separate checking job.
2. **MUST** state the failure action for each rule: fail the update, drop the offending record, or warn.
3. **MUST NOT** rely on a warn-only rule where downstream stages treat the data as trusted; **MUST** pair it with a gate or state the compensating control.
4. **MUST** place the gate at the boundary where trust begins, so later stages do not re-check the same rule.
5. **MUST** record each violation with the rule, the record and the action taken, so a repeated failure becomes a rule change rather than a habit.

## When to apply

- A pipeline publishes data another team trusts
- A quality rule is proposed
- A downstream stage re-checks the same condition
- A violation is discovered after publication

## Procedure

1. Express the rule as a declarative constraint kept with the pipeline definition.
2. State the action: fail the update, drop the record, or warn.
3. For a warn, pair it with a gate or name the compensating control.
4. Place the gate at the boundary where trust begins and remove downstream re-checks.
5. Record each violation with the rule, the record and the action taken.

## Examples

A silver table carries `order_id IS NOT NULL` and `amount >= 0`, both failing the update. The bronze-to-silver gate stops bad rows before any downstream table reads them.

A distribution check warns rather than fails, because a legitimate seasonal spike would trip it. The pipeline records the warning and a downstream report labels the period, so the warn is a known exception rather than an unstated risk.

## Anti-patterns

- A quality check that runs after publication.
- A warn-only rule presented as a gate.
- The same rule re-checked at three stages.
- A violation logged with no record of the offending data.

## Checklist

- [ ] Rules are declarative and kept with the pipeline
- [ ] Each rule names its failure action
- [ ] Warn-only rules are paired with a gate or an exception
- [ ] The gate sits where trust begins
- [ ] Violations are recorded with rule, record and action
