---
title: Treat a wrapper or adapter change as a production change
description: "Change the code that loads and calls a model as carefully as the model itself: stable contract, branch test, pinned environment."
id: BP-0129
domain: D.SWE.REL
type: guideline
roles: [implementer, reviewer]
stage: [verify, operate]
status: draft
version: 1.0.2
rule_ids: [R1, R2, R3, R4, R5, R6]
updated: 2026-11-30
reviewed: 2026-11-30
review_by: 2027-11-30
related: [BP-0038, BP-0072, BP-0059, BP-0119]
superseded_by: null
sources:
  - title: "Palantir Foundry — Model integration: upgrade a model adapter"
    url: https://www.palantir.com/docs/foundry/integrate-models/upgrade-model-adapter/
    note: A wrapper change can break the inference environment; keep the contract stable and test on a branch (rules 1-3)
  - title: "Palantir Foundry — Model integration: transform model input"
    url: https://www.palantir.com/docs/foundry/integrate-models/transform-model-input/
    note: The sidecar runs the exact library versions used to train, and distributed inference must not split multi-row models (rules 4 and 5)
  - title: "Palantir Foundry — Model integration: experiments overview"
    url: https://www.palantir.com/docs/foundry/integrate-models/experiments-overview/
    note: The three telemetry error-handling modes, and which is the default (rule 6)
---

The model weights are frozen, so a change to the code that loads and calls the model feels harmless. It is not. The wrapper defines the inference environment, the module and class that is loaded, the argument handling and the failure policy. A wrapper edit can break every caller without touching a single weight.

Put the wrapper under the same change control as the model, and pin the environment so inference runs what training produced.

## Rules

1. **MUST** treat a change to the loading or inference wrapper as a production inference change even when the model weights are untouched.
2. **MUST** keep the module and class name stable, and **MUST** verify a new wrapper against the existing model artefacts.
3. **MUST** test a wrapper change on a branch against real artefacts before promotion.
4. **MUST** run inference in the environment used to produce the model, through pinned dependencies or an isolated sidecar.
5. **MUST NOT** partition inference for a model whose prediction depends on more than one row, such as a time-series model.
6. **SHOULD** state explicitly whether a telemetry-write failure may fail the job, rather than inheriting the default.

## When to apply

- The code that loads, initialises or calls a model changes
- Dependencies or the runtime image change
- A model is served in a batch or distributed job
- Telemetry or logging is added around inference

## Procedure

1. Classify the change as a production inference change, even with unchanged weights.
2. Keep the module and class name stable, and verify the new wrapper against the existing artefacts.
3. Test on a branch against real artefacts, not against a toy model.
4. Run inference in the environment used to produce the model: pinned dependencies or an isolated sidecar.
5. Do not partition inference for a model whose prediction depends on more than one row.
6. State whether a telemetry-write failure may fail the job, rather than inheriting the default.

## Examples

An adapter is edited to add logging. The class name changes as a side effect of a refactor, and every deployment fails to load the model. The weights were never touched; the change was still a production change.

A time-series model is moved to distributed inference for speed. Predictions collapse because each partition sees only its own rows. The rule keeps that model on a single partition.

## Anti-patterns

- Calling a wrapper edit a no-op because the weights did not change.
- Renaming the module or class during a cleanup.
- Testing the wrapper against a toy input.
- Re-solving the environment at inference time.
- Partitioning a model whose prediction depends on row context.
- Letting non-engineers edit prompts through a product interface outside review, because the prompt is production inference behaviour.

## Checklist

- [ ] Wrapper changes are treated as production changes
- [ ] The module and class contract is stable
- [ ] Changes are tested on a branch against real artefacts
- [ ] Inference runs in the training environment
- [ ] Multi-row models are not partitioned
- [ ] The telemetry failure policy is stated
