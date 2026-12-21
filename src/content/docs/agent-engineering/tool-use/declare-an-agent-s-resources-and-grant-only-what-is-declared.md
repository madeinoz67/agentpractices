---
title: Declare an agent's resources and grant only what is declared
description: Declare every model, tool and store an agent depends on in one manifest, grant only what it names, and fail the deploy closed when a grant cannot be applied.
id: BP-0139
domain: D.AGT.TOOL
type: guideline
roles: [implementer, planner, reviewer]
stage: [plan, build, operate]
status: draft
version: 2.0.0
rule_ids: [R1, R2, R3, R4, R5]
updated: 2026-12-01
reviewed: 2026-12-01
review_by: 2027-12-01
related: [BP-0062, BP-0032, BP-0125]
superseded_by: null
sources:
  - title: Databricks — Deploy an agent
    url: https://docs.databricks.com/aws/en/agents/deploy
    note: Access is granted only to resources the manifest declares, transitive dependencies are granted by the operator, and a failed grant stops the deploy before code upload (rules 2-4)
  - title: Databricks — Agent concepts
    url: https://docs.databricks.com/aws/en/agents/concepts
    note: The declarative manifest as the source of truth for the resources an agent depends on (rules 1 and 5)
---

An agent is deployed with whatever access its service identity happens to have. Its tools reach tables, functions and other services the deployment never named, so nobody can answer what the agent can touch. When a required grant is missing, the deployment half-succeeds and leaves a broken version serving.

A manifest answers the question before deployment: what the agent depends on, what it may reach, and what happens when the grant cannot be made.

## Rules

1. **MUST** declare every model, tool, memory store and external resource the agent depends on in one machine-readable manifest, kept in version control.
2. **MUST** grant the agent access to the resources the manifest declares, plus the dependencies those resources require, and **MUST NOT** grant anything else.
3. **MUST** record each dependency granted beyond the declaration in the same authority record, so the reachable set is never wider than what has been reviewed.
4. **MUST** fail the deployment closed when a required grant cannot be applied, and leave the previous version serving.
5. **MUST** review the manifest as the authority record whenever the agent's capabilities change.

## When to apply

- An agent is deployed with its own service identity
- A tool reaches resources beyond the ones it names
- A capability is added, removed or re-scoped
- A deployment can fail after it has started

## Procedure

1. Write the manifest: models, tools, memory stores and external resources, one line each.
2. Grant the identity access to the declared resources, and add each transitive dependency your tools need.
3. Make the deployment read the manifest and stop before upload if a grant cannot be applied.
4. Keep the previous version serving when the deployment stops.
5. Review the manifest when the agent's capabilities change, and treat it as the authority record.

## Examples

An agent declares a model endpoint and two tools. One tool calls a Unity Catalog function, which reads a table the manifest never names. The deployment grants the endpoint and the function, not the table, so the operator grants the table explicitly and records why.

A deploy finds the function grant missing. It stops before uploading the new code, the previous version keeps serving, and the failed grant is reported with the resource name.

## Anti-patterns

- An agent running with its identity's whole permission set.
- Trusting a tool's dependencies to be covered by the tool's own grant.
- A deployment that uploads first and fails on grants afterwards.
- A manifest edited without review because it was only a config file.

## Checklist

- [ ] Every model, tool, store and external resource is declared
- [ ] Grants cover declared resources only
- [ ] Transitive dependencies are granted explicitly
- [ ] A failed grant stops the deployment and leaves the last good version serving
- [ ] The manifest is reviewed when capabilities change
