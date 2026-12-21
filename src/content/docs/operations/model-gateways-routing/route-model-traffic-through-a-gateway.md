---
title: Route agent model traffic through a governed gateway
description: Put a model gateway (team-wide, like LiteLLM; or local per developer, like Claude Code Router) between agents and providers to centralise keys, budgets, routing, fallbacks and logs — and treat the gateway itself as a high-value, pinned, access-controlled component.
id: BP-0046
domain: D.OPS.GW
type: guideline
roles: [orchestrator, implementer]
stage: [plan, build, operate]
status: adopted
version: 2.1.1
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16]
updated: 2026-12-21
reviewed: 2026-12-21
review_by: 2027-12-21
related: [BP-0041, BP-0032, BP-0033, BP-0039, BP-0044, BP-0067, BP-0169, BP-0182, BP-0049]
sources:
  - title: LiteLLM AI Gateway docs
    url: https://docs.litellm.ai/docs/simple_proxy/
    note: The self-hosted central gateway the team option assumes, with per-key budgets, spend tracking and model allow-lists
  - title: Claude Code Router
    url: https://github.com/musistudio/claude-code-router
    note: The local per-developer router option, sending a coding agent's requests to other providers or models per task type
  - title: LiteLLM proxy reliability — retries and fallbacks
    url: https://docs.litellm.ai/docs/proxy/reliability
    note: Ordinary and context-window fallbacks can move a request to a different model group, so each reachable hop needs its own eligibility check
---
## Rules

### Choosing

1. **SHOULD** use a central gateway when more than one person, agent or application calls models, or when you need per-key budgets, spend tracking, logs in one place or guardrails.
2. **SHOULD** choose the gateway by scope:

   | Need | Gateway type | Example |
   | --- | --- | --- |
   | Team or organisation: shared keys, budgets, routing, guardrails, MCP access | Central gateway (self-hosted or managed) | LiteLLM proxy |
   | One developer: send a coding agent's requests to other providers or models per task type | Local router on the developer's machine | Claude Code Router |

### Keys and access

3. **MUST** keep real provider keys only in the gateway, and give each agent, team or app its own gateway-issued key (virtual key) with allowed models, rate limits and a hard budget, so a runaway job or leaked key stops at its cap.
4. **MUST** protect the gateway's admin interface and master key (SSO, network restriction, no default keys), and store its credentials in a secret manager ([BP-0033](/security-safety/least-privilege-secrets/keep-secrets-out-of-agent-context/)).
5. **MUST** treat the gateway as a high-value component: it sees every prompt and response. Run it on trusted infrastructure, pin its version, review its configuration and plugins, and patch it promptly ([BP-0044](/security-safety/supply-chain/vet-and-pin-agent-dependencies/)).

### Routing

6. **MUST** route data only to providers and regions approved for it. Classify which agents and data may use which providers, and enforce it in the gateway's model allow-lists, not by convention.
7. **MUST** evaluate a model before routing real work to it, especially when substituting a different provider behind an agent built for another model; check tool-calling, long-context and output quality on your tasks ([BP-0006](/operations/evaluation/evaluate-agent-output/)).
8. **SHOULD** configure fallbacks and retries in the gateway for provider outages, with fallbacks to models that passed the same evaluation.
9. **SHOULD** respect provider and tool terms when routing (for example whether a client may be used with other providers).

### Observability

10. **SHOULD** log usage per key (tokens, cost, latency, errors) at the gateway and send traces to your tracing system with the agent's run ID ([BP-0039](/operations/observability/trace-agent-runs/)).
11. **MUST** follow [BP-0039](/operations/observability/trace-agent-runs/) on content logging at the gateway: prompts and responses are not logged in full by default, and content is captured only where it is needed, opted in and redacted.
12. **MUST** keep the gateway's price table current: record source and date for each model price, refresh it on a schedule, and reconcile computed spend against provider invoices monthly ([BP-0047](/operations/model-gateways-routing/route-by-time-of-day-pricing/) rules 12–17).

### Every reachable hop

13. **MUST** treat every deployment a request can reach as a route under rules 6 and 7: each retry target, ordinary fallback, context-window or content-policy fallback, and the upstream host an aggregator selects must meet the original request's data class, provider and region approval, retention and capability limits, and reserve spend like the first attempt, charged to the originating task ([BP-0169](/operations/cost-performance/reserve-the-worst-case-spend-before-each-model-request/), [BP-0182](/operations/cost-performance/keep-delegated-agents-within-one-cumulative-spending-limit/) rule 3). A model-level evaluation does not show where an aggregator sends a request; an aggregator that cannot be pinned to approved upstream providers and regions is not eligible for data restricted to them.
14. **MUST** verify the actual destination against the original request's restrictions and remaining budget before every dispatch, including retries and fallbacks. If eligibility cannot be established, the gateway **MUST** block that destination. When no eligible destination remains, it refuses the request rather than relax a restriction, and records the reason.
15. **MUST** check the whole reachable route set, from each entry model through every fallback chain, whenever the gateway configuration changes, and reject a change that lets a request class reach a route it is not approved for.
16. **MUST** record each failover with the original and replacement deployment (provider, model, region), the trigger (outage, rate limit, context overflow, policy) and the run ID, without prompt or response content (rule 11). Provider failover is not escalation after a failed task; escalation follows [BP-0049](/agent-engineering/workflow/match-model-and-effort-to-the-role/) rule 7.

## When to apply

Teams running several agents or applications against models; developers routing a coding agent to multiple providers.

## Examples

Central: agents call `https://llm-gw.internal/v1` with their own virtual key; the gateway holds provider keys, enforces `worker-*` keys to small models with a monthly budget, falls back from a primary to a secondary provider on errors, and masks personal data before it leaves.

Fallback test: simulate a provider outage and then a context overflow for a request restricted to Australian regions. An evaluated overseas deployment receives zero requests, an approved Australian alternative runs within budget, and with no eligible route the gateway refuses and logs why. Repeat through an aggregator whose upstream host is unknown: the gateway refuses.

Local: Claude Code runs with `ANTHROPIC_BASE_URL` pointing at a local Claude Code Router, which sends background tasks to a cheaper model and long-context tasks to a long-context model, using keys read from the developer's environment.

## Anti-patterns

- Provider master keys copied into every agent's environment.
- A gateway on the default master key, open on the network.
- Silently swapping an agent to an unevaluated model "because it is cheaper".
- Routing confidential data to a provider not approved for it.
- A context-window fallback that sends region-restricted data to an overseas long-context model because only the primary route was checked.
- Trusting an aggregator's model name to say where the request is processed.

## Checklist

- [ ] Gateway type fits scope (central vs local)
- [ ] Provider keys only in the gateway; virtual keys per agent with budgets
- [ ] Admin access protected; gateway pinned, reviewed, patched
- [ ] Data-to-provider rules enforced; substitute models evaluated
- [ ] Fallbacks evaluated; usage and traces logged; content redacted
- [ ] Every dispatch, including retries and fallbacks, verified against the original request's restrictions and remaining budget; unverifiable destinations blocked; reachable routes checked on config change

