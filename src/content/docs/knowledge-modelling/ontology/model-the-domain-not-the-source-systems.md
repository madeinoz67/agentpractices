---
title: Model the domain, not the source systems
description: Define one type per real-world entity, merge source systems upstream, and keep only properties with business meaning.
id: BP-0112
domain: D.KNO.ONT
type: guideline
roles: [planner, implementer]
stage: [plan, build]
status: draft
version: 1.0.2
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8]
updated: 2026-11-30
reviewed: 2026-11-30
review_by: 2027-11-30
related: [BP-0031, BP-0024, BP-0004]
superseded_by: null
sources:
  - title: "Palantir Foundry — Ontology design: Best practices"
    url: https://www.palantir.com/docs/foundry/ontology/ontology-best-practices/
    note: "Model reality not systems, curate properties, collaborate across teams, the rule of three and composition over deep hierarchies: the source for rules 1, 3, 5, 6 and 7, with rule 8 derived from the same page's guidance that each type stays focused"
  - title: "Palantir Foundry — Ontology design: Anti-patterns"
    url: https://www.palantir.com/docs/foundry/ontology/ontology-anti-patterns/
    note: "System Silos, Department Silos, The Kitchen Sink and The God Object, with their causes, indicators and remedies: the source for rules 1, 3, 4 and the anti-patterns section"
  - title: "Palantir Foundry — Ontology design: Structural guidance"
    url: https://www.palantir.com/docs/foundry/ontology/ontology-structural-guidance/
    note: "Interfaces and shared shapes as the mechanism for composition in rule 7"
---
A shared model is read by people and by agents. When it copies the source systems instead of the domain, every consumer must already know how those systems relate, and an agent cannot discover the relationship at query time. The same real-world entity then appears once per system, each copy carries part of the truth, and every action, link and report is built again for each copy.

Put the domain knowledge in the model. One type per real-world entity, the sources merged upstream, properties curated to what a consumer needs, and shared characteristics expressed as a shape rather than a wider type.

## Rules

1. **MUST** define one type per real-world entity or event, not one per source system or department, and merge the sources upstream into one backing dataset.
2. **MUST** record a precedence rule for every field where merged sources can disagree, naming which source is authoritative and why.
3. **MUST** include only properties with business meaning; keep pipeline, ETL and audit columns in the backing dataset, not in the model.
4. **MUST** split a type that answers the question "what kind of this is it?" or whose properties are mostly null into distinct types, and model genuinely shared characteristics as an interface.
5. **MUST** involve a representative of every team the entity crosses before the type is fixed, because siloed teams are the leading cause of duplicate types.
6. **MUST** apply the rule of three: when the same concept has been built a third time, refactor to one shared definition rather than permitting a fourth.
7. **SHOULD** prefer composition of small types and shared properties over deep inheritance hierarchies, so a new capability is added by implementing a shape rather than by widening a type.
8. **SHOULD** keep each type focused enough that a domain expert can state its definition in one sentence.

## When to apply

- Designing a model that more than one source system feeds, or that more than one team will use.
- Onboarding an agent to a system of record, before it is given queries or write tools.
- When answering a question needs several sources joined by hand.
- When a type has grown wide, sparse or hard to describe.

## Procedure

1. List the real-world entities and events the work depends on, in the language the business uses.
2. For each entity, list every source that carries it, and the field that identifies it across sources.
3. Choose the key, then merge the sources in one pipeline and record the precedence rule for each field that can disagree.
4. Curate the properties: keep what a consumer must see, search or filter on; leave the rest in the backing dataset.
5. Split any type that represents several entities; extract the genuinely shared properties into an interface.
6. Review the result with one representative per source system, and record the decisions on the type.

## Examples

Three systems hold employee data: HR, badge access and project management. The model has one `Employee` type, backed by a merged dataset keyed on employee ID:

```
Employee            (one type, merged upstream)
  employeeId        primary key, present in all three sources
  jobTitle          precedence: HR is authoritative
  badgeStatus       precedence: badge system is authoritative
  currentProject    precedence: project system is authoritative
```

The alternative is three types — `HR System Employee`, `Badge System Employee`, `Project Management Employee` — and no way to answer "who has building access but no active project" without knowing the merge.

A CRM extract carries `_crm_extracted_at`, `_crm_batch_id` and `_crm_internal_record_id`. These stay in the backing dataset for debugging and are not properties of `Customer`.

## Anti-patterns

- One type per source system, so the same entity has three partial views.
- One type per department, so "customer" means something different in each application.
- Every source column exposed as a property, including ETL timestamps and internal IDs.
- A type that represents "anything valuable", with a `type` field and mostly-null properties.
- A fourth copy of a concept that was already built three times, because refactoring was deferred.

## Checklist

- [ ] One type per real-world entity, with sources merged upstream
- [ ] A precedence rule recorded for every field that can disagree
- [ ] Only business-meaningful properties exposed
- [ ] Types that mix entities split, with shared characteristics in an interface
- [ ] A representative of every team that owns a source has reviewed the type
- [ ] No concept exists for the third or fourth time
