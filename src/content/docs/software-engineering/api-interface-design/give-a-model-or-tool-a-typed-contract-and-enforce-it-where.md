---
title: Give a model or tool a typed contract and enforce it where the data lands
description: Declare a machine-readable input and output schema with no untyped fields, and enforce it on every path, not only the interactive one.
id: BP-0128
domain: D.SWE.API
type: guideline
roles: [implementer, reviewer]
stage: [build, verify, operate]
status: draft
version: 1.0.1
rule_ids: [R1, R2, R3, R4, R5, R6]
updated: 2026-11-30
reviewed: 2026-11-30
review_by: 2027-11-30
related: [BP-0111, BP-0071, BP-0059, BP-0031]
superseded_by: null
sources:
  - title: "Palantir Foundry — Model integration: adapter overview"
    url: https://www.palantir.com/docs/foundry/integrate-models/model-adapter-overview/
    note: A required, machine-readable API description that other applications consume (rule 1)
  - title: "Palantir Foundry — Model integration: adapter API"
    url: https://www.palantir.com/docs/foundry/integrate-models/model-adapter-api/
    note: No Any type, typed collections, name-bound arguments and feature selection (rules 2 and 4)
  - title: "Palantir Foundry — Model integration: adapter reference"
    url: https://www.palantir.com/docs/foundry/integrate-models/model-adapter-reference/
    note: "Parameter types enforced on every call while column types are advisory on the batch path: the asymmetry behind rule 3"
  - title: "Palantir Foundry — Model integration: built-in evaluations"
    url: https://www.palantir.com/docs/foundry/integrate-models/evaluations-builtin/
    note: Evaluation fails when no output or more than one output contains the prediction column (rule 5)
---

A model or tool is wrapped in a schema that nobody enforces. Parameter types look checked because the interactive path throws on a bad argument, while the batch path silently accepts missing columns and wrong types. Collections degrade to any, the output field is guessed by name, and the consumer has no machine-readable contract to read.

Make the contract real on every path, and make an ambiguous result an error rather than a guess.

## Rules

1. **MUST** declare the input and output schema in machine-readable form — names, types, required fields — and let consumers and tool definitions read it.
2. **MUST NOT** leave a parameter or a collection untyped; **MUST** forbid any or unknown element types in a schema that becomes a tool.
3. **MUST** enforce the declared types on every path where data lands, not only on the interactive path; a check that applies to one path is documentation, not enforcement.
4. **MUST** bind arguments by name, and **MUST** select only the declared input fields immediately before the call.
5. **MUST** fail on an ambiguous output: exactly one declared output field, and a missing or duplicated one is an error, never a guess.
6. **SHOULD** pin the consumed version explicitly instead of resolving to latest, unless retraining is routine and governed.

## When to apply

- A model or tool is exposed to other systems or to an agent
- The same call is made interactively and in batch
- The output is consumed automatically
- More than one vendor or implementation sits behind a common interface

## Procedure

1. Declare inputs and outputs in machine-readable form: names, types, required fields.
2. Remove untyped parameters and untyped collections; every element type is named.
3. Find every path where data lands, interactive, batch or streaming, and enforce the same types on each.
4. Bind arguments by name and pass only the declared input fields.
5. Require exactly one output field for the result, and fail when it is absent or duplicated.
6. Pin the consumed version explicitly unless retraining is routine and governed.

## Examples

A scoring adapter declares a float amount and a list of string features. The live path rejects a string amount. The batch path, left to column names, silently accepts a missing amount column and scores with a default, producing confident predictions from absent data. Enforcement on the batch path turns that into a failed job instead of a wrong number.

An evaluator looks for the prediction column. If two output frames carry it, the evaluation fails rather than picking one.

## Anti-patterns

- A schema that exists only in documentation.
- Untyped list and dict parameters with no element types.
- Type checks on the interactive path only.
- Choosing the output column by position or by first match.
- Resolving the model to latest because pinning felt inflexible.

## Checklist

- [ ] The input and output schema is machine-readable
- [ ] No untyped parameter or collection remains
- [ ] Types are enforced on every data path
- [ ] Arguments are bound by name and only declared fields are passed
- [ ] An ambiguous output fails rather than being guessed
- [ ] The consumed version is pinned
