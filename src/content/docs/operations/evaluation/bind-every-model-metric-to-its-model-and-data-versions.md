---
title: Bind every model metric to its model and data versions
description: Compute metrics on one identified data version, apply the same evaluation to every submission, and report results by slice.
id: BP-0127
domain: D.OPS.EVL
type: guideline
roles: [reviewer, implementer, planner]
stage: [verify, operate]
status: draft
version: 1.0.1
rule_ids: [R1, R2, R3, R4, R5, R6, R7]
updated: 2026-11-30
reviewed: 2026-11-30
review_by: 2027-11-30
related: [BP-0065, BP-0006, BP-0050, BP-0059]
superseded_by: null
sources:
  - title: "Palantir Foundry — Model integration: objectives"
    url: https://www.palantir.com/docs/foundry/model-integration/objectives/
    note: A metric set references its model version and the exact dataset transaction it was computed on (rule 1)
  - title: "Palantir Foundry — Evaluate models: automatic evaluation"
    url: https://www.palantir.com/docs/foundry/evaluate-models/model-evaluation-automatic/
    note: Identical evaluation for every submission with well-maintained representative data and well-defined metrics (rule 2), and separate evaluation datasets (rule 6)
  - title: "Palantir Foundry — Model integration: evaluations"
    url: https://www.palantir.com/docs/foundry/model-integration/evaluations/
    note: An evaluation is committed only when the build succeeds (rule 4)
  - title: "Palantir Foundry — Model integration: evaluate and manage models tutorial"
    url: https://www.palantir.com/docs/foundry/model-integration/tutorial-evaluate-manage-models/
    note: Subsets that establish the bounds where the model should be used (rule 3)
  - title: "Palantir Foundry — Model Studio: navigation"
    url: https://www.palantir.com/docs/foundry/model-studio/navigation/
    note: Staleness shown on the model artefact when source data has updated (rule 7)
---

A reported score is often untraceable. Nobody knows which data produced it, whether the model changed, or whether two numbers are comparable at all. Submissions are evaluated on different samples, failed builds still publish numbers, and an aggregate hides the segments where the model should not be used.

Make every metric a measurement with an address: this model version, on this data version, computed this way, with slices that bound where it applies.

## Rules

1. **MUST** compute every metric against one identified dataset version, and record the model version and data version with the metric.
2. **MUST** evaluate every submission the same way: the same curated datasets, the same metric definitions, the same pipeline.
3. **MUST** report metrics by meaningful slice, not only as an aggregate, and state the segments where the model is unfit for use.
4. **MUST** produce evaluation evidence only from a successful build; a failed or aborted build produces no metric.
5. **MUST NOT** compare metrics computed on different data versions as if the difference measured the model.
6. **SHOULD** keep evaluation datasets separate from training data, with their own update cadence and permissions.
7. **SHOULD** surface staleness on the model artefact when its inputs have changed since it was trained.

## When to apply

- Any model, prompt or scoring rule is evaluated
- Two candidates are compared
- A metric will inform a release or a decision
- A model serves more than one population or segment

## Procedure

1. Pin the evaluation to one identified dataset version and record it with the metric.
2. Use the same curated datasets, metric definitions and pipeline for every submission.
3. Compute slices for the populations that matter, and state where the model is unfit.
4. Publish a metric only from a successful build; a failed build produces no number.
5. Never compare numbers computed on different data versions as if the difference measured the model.
6. Keep evaluation data separate from training data, with its own cadence and permissions.

## Examples

A metric set records the model version and the exact transaction of the dataset it was computed on. When a new candidate is submitted, its metric set is computed the same way, so the comparison is between models rather than between samples.

An aggregate score of 0.91 hides that recall is 0.62 for one region. The slice is reported with the aggregate, and the release note states that the model is approved for the other regions only.

## Anti-patterns

- A score with no data version.
- Comparing a model trained last month with one evaluated on this month's data.
- Publishing numbers from a build that failed.
- An aggregate with no slices.
- Evaluation data that doubles as training data.

## Checklist

- [ ] Every metric names its model version and data version
- [ ] All submissions are evaluated identically
- [ ] Metrics are reported by meaningful slice
- [ ] Only successful builds produce metrics
- [ ] Cross-version comparisons are not treated as model differences
- [ ] Evaluation data is separate from training data
