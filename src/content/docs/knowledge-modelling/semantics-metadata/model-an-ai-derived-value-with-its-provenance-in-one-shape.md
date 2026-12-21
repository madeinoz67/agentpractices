---
title: Model an AI-derived value with its provenance in one shape
description: Store a generated value with its source, method, confidence and time in one structure, with a main field for the value.
id: BP-0118
domain: D.KNO.SEM
type: pattern
roles: [implementer, reviewer]
stage: [build, operate]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5]
updated: 2026-11-30
reviewed: 2026-11-30
review_by: 2027-11-30
related: [BP-0031, BP-0025, BP-0107, BP-0029]
superseded_by: null
sources:
  - title: "Palantir Foundry — Ontology design: Structural guidance"
    url: https://www.palantir.com/docs/foundry/ontology/ontology-structural-guidance/
    note: "Structs for AI-first workflows: a primary value with its confidence, source and reasoning captured together rather than scattered across properties: rules 1 and 2"
  - title: "Palantir Foundry — Ontology: struct main fields"
    url: https://www.palantir.com/docs/foundry/object-link-types/struct-main-fields/
    note: "Main fields versus provenance and audit fields, with the address example behind rule 2"
  - title: "Palantir Foundry — Ontology: structs overview"
    url: https://www.palantir.com/docs/foundry/object-link-types/structs-overview/
    note: "Query semantics for an array of structs: each field condition is evaluated independently, which is the failure behind rule 3"
---
An agent writes an answer into a model, and the confidence, the source and the reasoning are dropped or scattered across unrelated fields. Later nobody can tell which values came from a machine, from which input, or how sure the machine was, so unreviewed output is indistinguishable from verified data.

The pattern is one structure per generated value: the value as the main field, and its provenance beside it. Consumers read the value without knowing the metadata exists, and reviewers can filter or exclude on what the machine said about its own answer.

## Rules

1. **MUST** store a generated value together with its provenance — source, model or method, confidence and time — in one structure, not as unrelated properties.
2. **MUST** designate the main field of that structure so a consumer can use the value simply without knowing the metadata fields exist.
3. **MUST NOT** assume field values in an array of such records belong to the same record: filters can match fields from different entries, so use the array for display and keep decision data in single-valued fields.
4. **MUST** keep any flattened or summarised view of the value non-destructive, and **MUST NOT** write the flattened form back to the model.
5. **SHOULD** keep machine-generated values below verified values until checked, and let consumers exclude unverified values from a query.

## When to apply

- When an agent or a model writes extracted, classified, summarised or inferred values into a shared model.
- When a generated value will be read by a person who must decide whether to trust it.
- When two agents can produce the same value from different inputs.
- When an approval step exists but the model cannot tell generated values from verified ones.

## Procedure

1. Define one structure per generated concept, with the value as the main field and the provenance fields beside it.
2. Record source, method or model, confidence and time on every write; leave a field empty rather than inventing a value.
3. Keep decision data in single-valued fields; use arrays of structures for display and for multiple candidates.
4. Draw any flattened view at read time and never write it back.
5. Attach a verification state and let consumers filter on it.

## Examples

```
Avoid                                   Prefer
Facility                                Facility
  addressStreet                           address (struct)
  addressCity                               street          main field
  addressState                              city            main field
  addressPostalCode                         postalCode      main field
  addressLastOccupied                       lastOccupied    ordering field
  addressDatasource                         datasource      provenance
  addressLlmConfidence                      llmConfidence   provenance
  addressLlmReasoning                       llmReasoning    provenance
  addressLastChecked                        lastChecked     provenance

(ten properties related only by     (one concept, one shape, value and
 a naming convention)                provenance together)
```

A consumer reads `address.street`. A reviewer filters on `llmConfidence` and `lastChecked`, or excludes values whose verification state is not `verified`.

## Anti-patterns

- Generated values with no confidence or source, indistinguishable from verified data.
- Provenance scattered into properties whose relationship depends on naming convention.
- Treating an array of candidate records as one record when filtering across it.
- Writing a "best value" back onto the source and losing the candidates and their confidence.
- A verification flag that exists but is never set.

## Checklist

- [ ] Each generated value carries source, method, confidence and time in one structure
- [ ] The value is the main field
- [ ] Decision data is single-valued, not read out of a struct array
- [ ] Flattened views are read-time and never written back
- [ ] Consumers can exclude unverified values
