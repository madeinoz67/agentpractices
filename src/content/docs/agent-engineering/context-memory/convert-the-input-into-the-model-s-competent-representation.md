---
title: Convert the input into the model's competent representation
description: Decide whether the model can handle an input's form, and convert it in deterministic code before the model sees it.
id: BP-0158
domain: D.AGT.CTX
type: guideline
roles: [implementer, orchestrator]
stage: [build, operate]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7]
updated: 2026-12-08
reviewed: 2026-12-08
review_by: 2027-06-08
related: [BP-0064, BP-0027, BP-0127, BP-0006, BP-0059]
superseded_by: null
sources:
  - title: Agent Shapes — From Long-Horizon to Open-Ended (Yacine Mahdid, AI Engineer 2026)
    url: https://youtu.be/QMtY2ZVLyUY
    note: Gives the production-line telemetry case, where a raw pass of high-frequency sensor data to the model failed and a deterministic feature extraction before the model made the task work; behind rules 1, 2 and 5.
  - title: Bind every model metric to its model and data versions (BP-0127)
    url: https://agentpractices.dev/operations/evaluation/bind-every-model-metric-to-its-model-and-data-versions/
    note: Owns the rule that a metric is tied to a data version, which rule 4 applies to the transform that produced the representation.
---

A model's competence depends on the form of the input, not only on the question. A high-frequency sensor series, a wide numeric table, a scanned form, a raw binary format and a long log each put the model in a representation its training barely covered. The output then looks like a reasoning failure: a missed spike, a misread column, a number that is plausible and wrong.

It is usually a representation failure. Split the series into windows, extract features, normalise the units and pass a compact table, and the same model does the job. A production-line team reached a working system only after it moved the signal processing out of the prompt and into code, and let the model work on values that matched its training. The rules below make that move deliberate: decide competence first, convert in tested code, and keep the transform versioned and visible in the trace.

## Rules

1. **MUST** decide if the model is competent in the representation of an input before the input reaches the model. If it is not, convert the input in deterministic code.
2. **MUST** keep high-frequency and high-dimensional series out of the prompt. Segment the series, extract features and normalise the values in code, then pass the features with their derivation.
3. **MUST** keep the transform in version control with tests on known cases, so that a change to the transform is visible in review and in the trace.
4. **MUST** record the transform and its version with each decision that used its output.
5. **SHOULD** encode the expert reading of the data as features or rules. Do not write this reading as prose that the model must apply.
6. **SHOULD** measure the accuracy of the model with and without the conversion on a set of real cases before you rely on it.
7. **MUST** report a data-form failure as a representation defect, not as a model defect, until a test shows that the model fails on the converted form.

## When to apply

Use it for any input whose form is unlike the text the model was trained on: sensor and telemetry series, audio, images passed to a text model, large numeric tables, logs with thousands of lines, fixed-width records, and proprietary or binary formats. It applies to a single tool call and to a whole workflow.

Apply it when a model is blamed for missing something that a specialist tool would find easily, and when a prompt has grown to describe how to read a data format. Apply it before a specialised model or a larger model is proposed as the fix, because the cheaper fix is usually the representation.

It is not needed for prose, source code and ordinary documents, which the model reads natively. Do not use it to hide a modelling problem either: a transform that discards the signal the decision needs turns a visible failure into a silent one.

## Procedure

1. Name the representation and the decision it feeds: series to a fault verdict, a table to a price, an image to a defect class.
2. Test competence on a few real cases with the raw form. If the model misses what a person sees, stop tuning the prompt.
3. Write the transform in code. Segment, extract, normalise, and encode the expert reading as features or rules.
4. Test the transform on known cases, including the boundaries, and keep it in version control with the tests.
5. Pass the features with their derivation, so a reviewer can trace a value back to the source window.
6. Record the transform name and version on every decision that used it.
7. Measure accuracy with and without the conversion on the same real cases, and keep the comparison.
8. When a decision goes wrong, check the layer first: source data, transform, then model.

## Examples

A sensor window reduced to features in code, before the prompt:

```python
def features(window):
    return {
        "peak": max(window),
        "rms": math.sqrt(sum(x * x for x in window) / len(window)),
        "duration_s": len(window) / SAMPLE_HZ,
        "slope": (window[-1] - window[0]) / (len(window) / SAMPLE_HZ),
    }
```

The trace record that keeps the transform answerable:

```json
{
  "run_id": "r-0042",
  "transform": "sensor-features",
  "transform_version": "1.4.0",
  "input": "line-3/2026-12-08T03:10Z",
  "features": { "peak": 4.71, "rms": 1.02, "duration_s": 30.0, "slope": -0.08 }
}
```

The comparison that decides whether the conversion earned its place:

```text
raw series in the prompt:   fault caught 6/20, 1 invented
features in the prompt:     fault caught 17/20, 0 invented
```

## Anti-patterns

- Pasting a long series or a wide table into the prompt and asking the model to find the anomaly.
- Writing a page of instructions that explains how to read the format, instead of writing the parser.
- Converting without a version, so a later change cannot be tied to the decisions it affected.
- Letting the model compute a statistic that a library computes exactly.
- Replacing the model with a larger one when the real defect was the input form.
- Smoothing or aggregating away the signal the decision needs, then blaming the model.
- Reporting a failed decision as a model failure without checking the transform.

## Checklist

- [ ] The model's competence in the input's form is decided before the input reaches it
- [ ] Series are segmented and reduced to features in code, not pasted into the prompt
- [ ] The transform is in version control with tests on known cases
- [ ] The transform name and version are recorded with each decision
- [ ] The expert reading is encoded as features or rules, not as prose
- [ ] Accuracy with and without the conversion is measured on real cases
- [ ] A data-form failure is reported as a representation defect until a test says otherwise
