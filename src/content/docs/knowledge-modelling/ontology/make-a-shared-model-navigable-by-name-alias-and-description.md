---
title: Make a shared model navigable by name, alias and description
description: Name and describe every type, property and link so that a consumer or an agent can find it, and keep aliases and a lifecycle status.
id: BP-0113
domain: D.KNO.ONT
type: guideline
roles: [planner, implementer, reviewer]
stage: [plan, build, operate]
status: draft
version: 1.1.1
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9]
updated: 2026-11-30
reviewed: 2026-11-30
review_by: 2027-11-30
related: [BP-0024, BP-0004, BP-0007, BP-0031]
superseded_by: null
sources:
  - title: "Palantir Foundry — Ontology design: Structural guidance"
    url: https://www.palantir.com/docs/foundry/ontology/ontology-structural-guidance/
    note: "Naming conventions for types, properties and links, and the argument that names are optimized for human readability and agent navigability: rules 1 to 3"
  - title: "Palantir Foundry — Ontology design: Anti-patterns"
    url: https://www.palantir.com/docs/foundry/ontology/ontology-anti-patterns/
    note: "The Misnomer: vague names, their indicators and the remedy of specific, self-documenting names: rules 1, 2 and 4"
  - title: "Palantir Foundry — Ontology: create an object type"
    url: https://www.palantir.com/docs/foundry/object-link-types/create-object-type/
    note: "Aliases as additional search terms that find a type, the mechanism behind rule 5"
  - title: "Palantir Foundry — Ontology: statuses"
    url: https://www.palantir.com/docs/foundry/object-link-types/metadata-statuses/
    note: "Lifecycle status values, and the reason, deadline and replacement a deprecated element must carry: rules 6 and 7"
---
A model can be structurally correct and still be unusable. A consumer cannot find the type they need, cannot tell what a property means, or cannot follow a link whose name describes a join rather than a relationship. An agent has no domain memory to fill the gap: an ambiguous name forces a guess, and a missing alias hides the concept from the word the agent actually uses.

Names and descriptions are the cheapest design decision to get right and the most expensive to change once consumers depend on them. The rules below make the model explain itself, to a person who did not build it and to an agent that has only the model.

## Rules

1. **MUST** name types as singular concrete nouns a domain expert would recognise, and **MUST NOT** use generic names such as `Item`, `Record`, `Data` or `Asset` when a specific entity is meant.
2. **MUST** qualify an ambiguous property name with what it measures: `monetaryValue`, `quantityOnHand`, `riskScore`; never `value`, `type`, `status` or `date` alone.
3. **MUST** name a link for the relationship from each direction (`department` from the employee, `employees` from the department), not for the join that implements it.
4. **MUST** give every type, property and link a description that states its meaning and its valid values, and **MUST** keep the description current when the element changes.
5. **MUST** record the synonyms, acronyms and legacy names consumers actually use as aliases, so an element is discoverable by the word the consumer knows.
6. **MUST** mark each element with a lifecycle status.
7. **MUST** give a deprecated element the reason, a deletion deadline and the replacement.
8. **MUST** hide or demote plumbing that exists only for internal machinery, rather than exposing it to every consumer alongside business data.
9. **SHOULD** test names with someone who did not build the model, by asking them to find a concept using only the interface, and treat their search terms as alias candidates.

## When to apply

- Any model with consumers who did not build it, including agents.
- Before a model is published, exported or handed to another team.
- When a consumer reports that they cannot find a concept, or when two consumers use different types for the same thing.
- When a type, property or link is renamed, deprecated or hidden.

## Procedure

1. List each type, its properties and its links, and for each write the definition in one sentence as a domain expert would state it.
2. Rename anything generic or unqualified, following the local convention for dates, identifiers and statuses.
3. Name each link from both directions; if one direction has no natural name, the relationship is probably not meaningful.
4. Add a description with the meaning and the valid values, and the scope note where a definition alone leaves doubt.
5. Collect the words consumers use from tickets, questions and search logs, and add them as aliases.
6. Set the lifecycle status, and for anything deprecated record the reason, deadline and replacement.
7. Ask someone who did not build the model to find a concept using only the names and descriptions; add the words they used as aliases.

## Examples

| Before | After |
| --- | --- |
| Type `Item` | Type `Product`, `Sales Order Line Item`, `Warehouse Inventory Record` |
| Property `value` | Property `monetaryValue`, `quantityOnHand`, `riskScore` |
| Property `dtLastInspMod` | Property `lastInspectionDate` |
| Link `Item → Related Item` | Link `Product → Purchasing Customer`, `Employee → Supervisor` |

A property described only as "status" is ambiguous; "Order status. One of draft, submitted, approved, cancelled." is usable by a consumer and by an agent.

## Anti-patterns

- Names carried over from source-system column names without translation.
- A lifecycle status that exists but is never set, so every experimental type looks production-ready.
- Deprecating an element without a replacement, leaving consumers to guess.
- Exposing internal bookkeeping next to business data, because hiding it was never considered.
- Assuming context makes a name obvious, when the consumer arrives with none.

## Checklist

- [ ] Types are singular concrete nouns a domain expert recognises
- [ ] Ambiguous properties are qualified by what they measure
- [ ] Links are named for the relationship in each direction
- [ ] Every element has a description with its meaning and valid values
- [ ] Consumer synonyms are recorded as aliases
- [ ] Every element has a lifecycle status, and deprecated elements name their replacement
- [ ] Internal plumbing is hidden or demoted
