---
title: Build the decision, not the dashboard
description: Turn a read-only idea into an operational surface that names the decision, shows only what it needs, and records what was decided.
id: BP-0122
domain: D.SWE.APP
type: guideline
roles: [planner, implementer]
stage: [plan, build]
status: draft
version: 1.2.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8]
updated: 2026-11-30
reviewed: 2026-11-30
review_by: 2027-11-30
related: [BP-0076, BP-0056, BP-0115, BP-0069]
superseded_by: null
sources:
  - title: Palantir Foundry — What is an operational application?
    url: https://www.palantir.com/docs/foundry/app-building/operational-apps/
    note: "Rules 1-7: start with the decision, surface only what it needs, simulate before commit, act in the same surface, record the decision, and the dashboard-versus-application distinction"
  - title: Palantir Foundry — Use case development (app building overview)
    url: https://www.palantir.com/docs/foundry/app-building/overview/
    note: The builder landscape and workflow tooling behind the choice of surface
---

Most application ideas begin as something read-only: a chart, a summary table, a report a team checks each week. That leaves the most valuable step to the user, who must interpret the information, decide what to do, and then act in another tool. The decision lives nowhere the organisation can see it, so nothing is audited and nothing is learned.

An operational surface closes that gap. It starts from a decision rather than a screen, shows only what the decision needs, lets the user test the consequences before committing, takes the write in the same place, and records the decision as data.

## Rules

1. **MUST** name the decision the application exists to support before designing any screen, and record it in the design.
2. **MUST** surface only the objects, properties and links that the decision needs, read live, with the context required to act.
3. **MUST** let the user test the consequences of a decision before committing, and compare the options.
4. **MUST** let the user act in the same surface through one governed, validated write, instead of sending them to another tool.
5. **MUST** record the decision as structured, queryable data: who decided, what was decided, why, and when.
6. **SHOULD** state whether a surface is an application or a dashboard.
7. **MUST NOT** describe a read-only screen as operational.
8. **MUST NOT** treat a dashboard with an action button as an operational application unless the decision and its record are modelled.

## When to apply

- A screen is proposed as a chart, table or report
- A user has to leave the tool to act on what they just read
- A decision has consequences worth auditing or learning from
- An agent is expected to act in the same surface as the person

## Procedure

1. Name the decision the surface exists to support, and write it down.
2. List the objects, properties and links that decision needs, and the context required to act on it.
3. Choose the one governed write that captures the decision, with its validation and side effects ([BP-0115](/knowledge-modelling/ontology/design-writes-as-named-business-operations-not-field-edits/)).
4. Add a way to test the consequences of a decision before it is committed.
5. Record who decided what, why and when, as structured data.
6. Ask someone who did not design the surface to make one real decision in it, and watch where they leave it.

## Examples

A logistics coordinator must recover a late shipment before a plant line stops.

A dashboard shows the shipment is late and the coordinator assembles the rest by hand: carrier spreadsheets, emails, the customer's penalty window, transit times from memory. The decision is made by phone and recorded nowhere.

An operational surface opens on the decision: the parts on board, the delivery window and penalty, the current carrier, and alternative carriers with capacity, cost and on-time history. The coordinator tests each option, compares the projected arrival and knock-on effects, commits the chosen carrier, and the decision is recorded and visible to the planning team.

## Anti-patterns

- A dashboard with an action button, where the decision and its record are not modelled.
- Showing the entire source table because filtering felt like a loss.
- Taking the write, but leaving the rationale nowhere.
- Sending the user to another tool to complete the task.

## Checklist

- [ ] The decision is named and recorded
- [ ] Only the information the decision needs is shown
- [ ] The consequence can be tested before commit
- [ ] The write happens in the same surface, through one governed operation
- [ ] The decision is recorded as structured data
- [ ] Read-only screens are not described as operational
- [ ] A dashboard with an action button is not called operational unless the decision and its record are modelled
