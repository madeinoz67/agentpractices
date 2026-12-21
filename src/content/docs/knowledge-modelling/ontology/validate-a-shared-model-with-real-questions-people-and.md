---
title: Validate a shared model with real questions, people and agents
description: Test a shared model with unseen business questions, run by someone who did not build it and by an agent that is not given the path.
id: BP-0121
domain: D.KNO.ONT
type: guideline
roles: [planner, reviewer]
stage: [plan, verify, operate]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10]
updated: 2026-11-30
reviewed: 2026-11-30
review_by: 2027-11-30
related: [BP-0031, BP-0006, BP-0059, BP-0058, BP-0112, BP-0113]
superseded_by: null
sources:
  - title: "Palantir Foundry — Ontology design: Validation"
    url: https://www.palantir.com/docs/foundry/ontology/ontology-design-validation/
    note: "The drill method behind rules 1 to 10: question sourcing, the least-familiar operator, excluded tooling, what to record, the symptom-to-cause table, the human-versus-agent comparison, and the question set as an ongoing evaluation suite"
  - title: "Palantir Foundry — Ontology design: Best practices"
    url: https://www.palantir.com/docs/foundry/ontology/ontology-best-practices/
    note: "Design guideline 8: validate against real business questions before treating the model as finished"
  - title: Grüninger & Fox — Methodology for the Design and Evaluation of Ontologies (IJCAI-95)
    url: https://www.eil.utoronto.ca/wp-content/uploads/enterprise-modelling/papers/gruninger-ijcai95.pdf
    note: "Competency questions as the acceptance test for a model, written before it is built"
---
Structural review tells you whether a model is internally coherent. It cannot tell you whether anyone can use it. That experience starts from an operational condition, not from a schema diagram: a shipment is late, an output falls, a payment is stuck, and the consumer must find a starting point, follow the right links and reach a decision.

The practice below tests the model the way it is used: unseen business questions, an operator who did not build the model, and an agent given the same question without the path. The question set persists as the model's regression suite.

## Rules

1. **MUST** write the questions the model must answer before calling the model finished, drawn from the organisation's operating rhythm — what leaders repeatedly ask, what teams need before deciding, which investigation depends on one experienced person, which report exists because the answer is otherwise hard to assemble — and not from what the model already contains.
2. **MUST** phrase each question as three steps: establish the situation, trace the contributing factors, assess the impact; and **MUST** keep every question the model cannot answer in the set, recording the failure as a result rather than replacing the question.
3. **MUST** run the drill with an operator who did not build the model and is the least familiar with it, using only general-purpose tools: exclude purpose-built applications and agent assistance that encode the correct starting point or path.
4. **MUST** record for each question whether the answer was correct, the time taken, the path taken, the terms searched, where the operator hesitated, and whether help was needed.
5. **MUST NOT** accept a correct answer reached by exporting data or building a manual join as a pass: record it as a relationship or concept the model is missing.
6. **MUST** diagnose each failure against its likely cause before changing the model: no starting point means unclear names, missing aliases or descriptions; different types chosen means duplicate or undifferentiated concepts; no path between concepts means a missing, misnamed or one-directional link; different reasonable paths giving different answers means an ambiguous level of detail, unit, date or identity.
7. **MUST** run the same questions through an agent that has model access but is not given the path, and compare the two result sets: person succeeds and agent fails means domain knowledge the model does not make explicit; both fail means missing data, links, semantics or logic.
8. **SHOULD** treat a single failure as an edge case and repeated confusion around the same type or relationship as systemic, and re-run the set with no human participant to separate a model problem from a knowledge problem.
9. **MUST** keep the question set as a regression suite: re-run it after every change to the model, and add unseen questions to test whether the improvement generalises.
10. **SHOULD** run a second, connected sequence that starts at an organisation-level question and drills to granular operational detail, so that a single path has to survive several hops and domains.

## When to apply

- Before a model is declared finished, published or handed to another team.
- After a material change to types, links, names, aliases or properties.
- When a consumer or an agent answers the wrong thing, or needs a manual export to answer at all.
- When an agent is about to be given the model as its only interface to a domain.

## Procedure

1. Collect questions from the operating rhythm, not from the model: leadership questions, cross-team decisions, investigations that depend on one person, reports that exist because the answer is hard to assemble.
2. Order each question as situation, cause, impact, and choose a starting point that a consumer would recognise.
3. Choose an operator who did not build the model and knows it least; give them general-purpose tools only.
4. Run the questions without coaching, and record the answer, the time, the path, the search terms, the hesitation and the help given.
5. Classify each failure with the symptom-to-cause table in rule 6 before changing anything.
6. Run the same questions through an agent with model access and no path, and compare.
7. Change the model for the failures that repeat; re-run the set, then add unseen questions.

## Examples

A logistics drill, written before the model was extended:

1. Which region has the highest volume of late deliveries this month?
2. Which distribution centre contributes most in that region?
3. Which orders account for the largest share?
4. Which shipments fulfil those orders?
5. Which route segments contribute most to the delay?
6. Which upcoming deliveries use the same routes?

If the operator reaches question 4 by exporting orders and shipments and joining them by hand, rule 5 records a missing relationship rather than a pass. If the operator searches "client" and finds nothing because the type is called `Customer` with no alias, rule 6 points at the alias, not at the operator.

## Anti-patterns

- Asking the builder whether the model can answer a question, then counting the answer as validation.
- Letting a purpose-built application or an agent supply the path, so a weak model passes.
- Replacing a question the model cannot answer, so the gap disappears from the record.
- Scoring only correctness, and ignoring time, path and hesitation.
- Treating a person's success as proof the agent will succeed, without running the agent.
- Running the set once and never again after the model changes.

## Checklist

- [ ] Questions come from the operating rhythm, not from the model
- [ ] Each question follows situation, cause, impact
- [ ] Unanswerable questions stay in the set as recorded failures
- [ ] The operator did not build the model and is the least familiar
- [ ] Only general-purpose tools are used
- [ ] Answer, time, path, search terms and help are recorded
- [ ] A manual export or join is recorded as a missing relationship
- [ ] Each failure is diagnosed before the model changes
- [ ] The same questions run through an agent without the path
- [ ] The set is re-run after changes, with unseen questions added
