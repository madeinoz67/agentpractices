---
title: Separate whether a principal may act from how the interaction proceeds
description: Authorize the caller separately from the content policy on the request and response, fail closed on error, and shadow a new policy before enforcing it.
id: BP-0141
domain: D.SEC.PRV
type: guideline
roles: [implementer, reviewer, planner]
stage: [build, verify, operate]
status: draft
version: 2.0.0
rule_ids: [R1, R2, R3, R4, R5]
updated: 2026-12-01
reviewed: 2026-12-01
review_by: 2027-12-01
related: [BP-0130, BP-0032, BP-0069, BP-0120]
superseded_by: null
sources:
  - title: Databricks — Service policies
    url: https://docs.databricks.com/aws/en/data-governance/unity-catalog/service-policies
    note: Grants decide whether a principal may call a service while service policies govern how the interaction proceeds, on request and response content; a broken policy blocks rather than allows; Log mode tries a guardrail before enforcement; ASK pauses for user approval before a destructive MCP tool runs (rules 1-5)
  - title: Databricks — Agent concepts
    url: https://docs.databricks.com/aws/en/agents/concepts
    note: A gateway that applies rate limits, guardrails and usage tracking to the requests that pass through it (rule 2)
---

Authorization answers whether a caller may use a service. It says nothing about what the request may contain or what the response may return, so anything passes once the caller is allowed to call. A misconfigured content rule fails open, a new rule ships straight to enforce, and a destructive tool call is left to the model to approve.

Two boundaries, not one: who may act, and what the interaction is allowed to do.

## Rules

1. **MUST** separate the authorization decision (may this principal call the service) from the content policy (what requests and responses are allowed).
2. **MUST** evaluate the content policy against the request, the response and the caller, not against the caller alone.
3. **MUST** fail closed when an attached policy is misconfigured or errors.
4. **SHOULD** run a new content policy in log-only mode before enforcing it, and record what it would have decided.
5. **MUST** require a person to approve a destructive tool call that the policy allows, rather than letting the model be the only gate.

## When to apply

- A service is exposed to agents or to another team
- A tool can cause an effect on an external system
- A guardrail is being added or changed
- A destructive action can be triggered by a model

## Procedure

1. Write the authorization decision separately from the content policy.
2. Make the policy read the request, the response and the caller.
3. Make a missing, broken or erroring policy deny.
4. Run the new policy in log-only mode against real traffic and read what it would have decided.
5. Require a person to approve a destructive call that the policy permits.

## Examples

A model endpoint is open to a project. The grant says which principals may call it; the service policy inspects prompts and completions and blocks a category of request regardless of who sent it.

A new policy ships in log-only mode for a week. Its decisions are reviewed against real traffic, and only then does it begin to block.

## Anti-patterns

- Assuming the grant covers the content.
- A policy that allows on error.
- Shipping a new policy straight into enforcement.
- An approval cache that reuses a decision for an hour on an identical call.
- Leaving a destructive tool call to the model's own judgement.

## Checklist

- [ ] Authorization and content policy are separate
- [ ] The policy reads request, response and caller
- [ ] A broken policy denies
- [ ] A new policy is shadowed before it enforces
- [ ] Destructive calls need a person's approval
