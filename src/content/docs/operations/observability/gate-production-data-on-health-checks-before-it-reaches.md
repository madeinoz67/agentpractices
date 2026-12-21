---
title: Gate production data on health checks before it reaches consumers
description: Check completion, duration and freshness for every production output, and fail the release rather than alert afterwards.
id: BP-0132
domain: D.OPS.OBS
type: guideline
roles: [implementer, reviewer]
stage: [verify, operate]
status: draft
version: 1.0.2
rule_ids: [R1, R2, R3, R4, R5]
updated: 2026-11-30
reviewed: 2026-11-30
review_by: 2027-11-30
related: [BP-0051, BP-0052, BP-0114, BP-0040]
superseded_by: null
sources:
  - title: "Palantir Foundry — Data integration: health checks"
    url: https://www.palantir.com/docs/foundry/data-integration/health-checks/
    note: Job-level, build-level and freshness checks, the three kinds in rule 1, with rule 4's schema and volume checks derived from the same page's validation role
  - title: "Palantir Foundry — Data integration: builds"
    url: https://www.palantir.com/docs/foundry/data-integration/builds/
    note: Health checks are jobs generated on a dataset, which is why they can gate rather than observe (rules 1 and 2)
  - title: "Palantir Foundry — Data integration: packages"
    url: https://www.palantir.com/docs/foundry/data-integration/datasets/
    note: Dataset versions are transactions, so an unusable output can be identified and held back (rule 2)
---

Data reaches consumers because the job exited zero, not because the output is good. A build can complete with the wrong shape, an unexpected volume, or a freshness that has quietly drifted. Consumers then decide on data nobody validated, and the first signal is a wrong number in a report.

Define what good means for each production output, and make a failed check stop the data rather than annotate it.

## Rules

1. **MUST** define, for every production output, a check that the job completed, a check that it completed within an expected duration, and a check on its freshness.
2. **MUST** fail the release or mark the output unusable when a check fails, instead of publishing and alerting afterwards.
3. **MUST** distinguish a job failure, a build failure and a staleness failure, and route each to a different action.
4. **SHOULD** check schema and volume expectations, not only completion.
5. **SHOULD** keep the check definitions with the pipeline definition, versioned alongside it.

## When to apply

- A dataset, table or model input feeds a decision or an external consumer
- A pipeline runs on a schedule
- A schema or source changes
- Freshness matters to the consumer

## Procedure

1. Define a completion check, a duration check and a freshness check for every production output.
2. Fail the release or mark the output unusable when a check fails.
3. Route job failure, build failure and staleness to different actions.
4. Add schema and volume expectations where they are cheap to test.
5. Keep the check definitions versioned with the pipeline.

## Examples

A nightly build finishes in two minutes instead of forty. The duration check fails, the dataset is held back, and the consumer keeps yesterday's version instead of publishing a partial load.

A source starts sending an empty column. The schema check fails before the downstream model scores it.

## Anti-patterns

- Alerting after the fact and publishing anyway.
- A single check that the job ran at all.
- Health checks kept in a wiki.
- Treating freshness as the consumer's problem.

## Checklist

- [ ] Completion, duration and freshness checks exist for every production output
- [ ] A failed check stops the output
- [ ] Failure types are routed differently
- [ ] Schema and volume expectations are checked
- [ ] Checks are versioned with the pipeline
