---
title: Never grant inference rights through the model
description: Authorize callers against the upstream service, deny egress by default, and keep configuration separate from credentials.
id: BP-0130
domain: D.SEC.PRV
type: guideline
roles: [implementer, reviewer]
stage: [build, verify, operate]
status: draft
version: 2.0.0
rule_ids: [R1, R2, R3, R4, R5, R6]
updated: 2026-11-30
reviewed: 2026-11-30
review_by: 2027-11-30
related: [BP-0032, BP-0033, BP-0005, BP-0063]
superseded_by: null
sources:
  - title: "Palantir Foundry — Model integration: external model connection"
    url: https://www.palantir.com/docs/foundry/integrate-models/external-model-connection/
    note: Users with access to the model can infer through it regardless of their upstream access — the credential-brokering anti-pattern behind rule 1 — and non-secret configuration is readable (rule 3)
  - title: "Palantir Foundry — Model integration: import Hugging Face models"
    url: https://www.palantir.com/docs/foundry/integrate-models/import-huggingface-models/
    note: User-written code is denied public internet by default and needs a named egress policy (rule 2)
  - title: "Palantir Foundry — Model integration: evaluations FAQ"
    url: https://www.palantir.com/docs/foundry/integrate-models/evaluations-faq/
    note: Evaluation writes are confined to the model's own project (rule 4)
---

A wrapper that holds a third-party credential lets anyone who can see the wrapper call the upstream service, whatever their own access to that service is. Egress is often open by default. Configuration that is not secret is readable by anyone who can read the model, and text that reaches an upstream prompt is treated as trusted.

Separate access to the wrapper from access to the service, and treat everything leaving the boundary as a decision that needs a policy.

## Rules

1. **MUST NOT** let access to a wrapper confer a third party's entitlement: when the wrapper fronts another service, authorize the caller against that service. Where the model artefact is itself the governed resource, a grant on that artefact is the correct control, not a bypass.
2. **MUST** deny egress by default and name each allowed destination in a policy.
3. **MUST** combine egress control with data authorization, because network controls alone do not stop an authorized principal from exporting what it may read.
4. **MUST** separate non-secret connection configuration from credentials, and treat the configuration as readable.
5. **MUST** scope evaluation and write-back to the same trust boundary as the code that produces them.
6. **MUST** validate model input as untrusted data, including any text field forwarded to an upstream model.

## When to apply

- A model or tool calls a third-party or paid service
- The service credential is held by the wrapper
- Code that calls the internet is deployed for the first time
- Model input can carry text from an untrusted source

## Procedure

1. Authorize the caller against the upstream service, not against the wrapper that fronts it.
2. Deny egress by default, and allow each destination in a named policy.
3. Split non-secret configuration from credentials, and treat the configuration as readable.
4. Confine evaluation and write-back to the trust boundary of the code that produces them.
5. Validate model input as untrusted data, including any field forwarded into an upstream prompt.

## Examples

A wrapper holds an API key for a hosted model. In the underlying product, anyone with read access to the wrapper can run inference on the paid service without any entitlement of their own. Outside that product that is privilege laundering, not a feature.

A model downloads weights from a public host. Egress is closed until a policy names that host, and the policy is reviewed like any other access grant.

## Anti-patterns

- Treating access to the model as access to the service.
- Open egress with an allowlist added after the fact.
- Credentials stored beside readable configuration.
- Prompt text forwarded without validation because it came from a database.

## Checklist

- [ ] Callers are authorized against the upstream service
- [ ] Egress is denied by default with named policies
- [ ] Configuration and credentials are separated
- [ ] Evaluation and write-back stay inside their trust boundary
- [ ] Model input is validated as untrusted data
