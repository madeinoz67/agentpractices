---
title: Route production signal into agent work behind a verified, rate-limited gate
description: Give every signal source one intake, verify signatures, check rate and cost before waking an agent, and split the outcome into a fix pull request or options for a person.
id: BP-0154
domain: D.AGT.WF
type: pattern
roles: [orchestrator, implementer, reviewer]
stage: [build, operate]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9]
updated: 2026-12-04
reviewed: 2026-12-04
review_by: 2027-06-04
related: [BP-0123, BP-0069, BP-0151, BP-0059]
superseded_by: null
sources:
  - title: GitHub Docs — Validating webhook deliveries
    url: https://docs.github.com/en/webhooks/using-webhooks/validating-webhook-deliveries
    note: "The signature mechanism rule 2 requires: compute the HMAC over the raw body with the shared secret and compare before parsing the payload."
  - title: "Closing the Agentic Loop — Kent C. Dodds (AI Engineer Code Summit, 2026)"
    url: https://www.youtube.com/watch?v=Zo4hSRXD1Ww
    note: "The loop this pattern encodes: error and feedback signal enters a signature check and a deterministic rate check, an agent triages it, and the outcome is either a fix pull request or options for a person; behind rules 1, 3, 4 and 9."
---

Production produces signal all day: a stack trace from a user who left, a support message that says the export is broken, a job that has failed every night for a week. A person reads a fraction of it. The rest is noticed by nobody, or noticed after the users have gone, and the same report arrives again next month from someone else.

Pointing that signal at an agent looks like the obvious fix, and it introduces two failures of its own. Anyone who can reach the endpoint can make the agent spend money, so a burst of noise becomes an unbounded bill. And an agent that treats everything as a bug will change what the product does, quietly, because nobody classified the report as a product decision.

The pattern is a gate and a fork. The gate verifies the signal and bounds the cost before an agent is woken. The fork decides, per signal, whether this is a defect with an obvious fix, which becomes a pull request, or a change in what the product does, which becomes options for a person.

## Rules

1. **MUST** give every production signal source a defined path into the work queue: errors, user reports, failing jobs and package errors, each with a named intake.
2. **MUST** verify the signature of every inbound webhook and reject a payload that fails it, before anything else reads it.
3. **MUST** run a deterministic rate and cost check before an agent is woken, so a burst of signal cannot produce unbounded spend.
4. **MUST** have the agent classify the signal before it acts: a defect with an obvious fix becomes a pull request, and anything that changes what the product does becomes a set of options for a person.
5. **MUST** attach the evidence to the work item: the error and its stack, the version affected, the report that triggered it.
6. **MUST** deduplicate repeated signal into one work item, and record how many times each occurred.
7. **MUST** bound the agent's spend per signal and per window, and record the bound where the intake is configured.
8. **MUST** assign priority through the project's triage scheme rather than letting volume set it.
9. **MUST** record the outcome for every signal, including the ones that produced no work, so silence is visible rather than assumed.

## When to apply

Use it when a running product generates more signal than the people running it can read, and when an agent could act on that signal without a person in the loop for every report. It pays most when the signal is already structured, such as an error tracker or a feedback form, because the classifier has something to work from.

It is not a replacement for monitoring. The loop turns a signal into work; it does not tell you whether the system is healthy ([BP-0039](/operations/observability/trace-agent-runs/) covers the trace). Do not point it at a signal source where a wrong action is expensive and unverifiable, such as a payment alert that could trigger a refund; that path keeps a person at the decision, per [BP-0069](/agent-engineering/workflow/design-human-approvals-people-read/).

## Procedure

1. List the signal sources and give each one intake: a webhook, a form, a scheduled query over the tracker.
2. Put the signature check first in the handler, over the raw body, before any parsing.
3. Behind it, put the deterministic gate: a count of recent events and a spend counter, both readable without waking an agent.
4. Wake the agent with the evidence attached and a bounded budget for this signal.
5. Require the agent's first output to be a classification: defect, product decision, or nothing worth doing.
6. Route a defect to a pull request through the normal review path, and a product decision to a short set of options with a recommendation.
7. Record what happened to every signal, including the ones the gate dropped and the ones classified as no action.
8. Review the loop's own numbers on a cadence: how many signals, how many became work, how much was spent.

## Examples

The gate, before any agent runs:

```ts
// verify first, over the raw body, before parsing
const ok = timingSafeEqual(
  createHmac('sha256', secret).update(rawBody).digest(),
  Buffer.from(signature, 'hex'),
);
if (!ok) return new Response('bad signature', { status: 401 });

// then bound the cost deterministically
const recent = await countEvents({ source: 'sentry', windowMinutes: 10 });
if (recent > 20) return new Response('rate limited', { status: 429 });
const spent = await spendTodayUsd();
if (spent > BUDGET_USD) return new Response('budget exhausted', { status: 429 });
```

The fork, as the agent's first output:

```markdown
Classification: product decision

What happened: three users report that the export button is missing from the
shared workspace view.

Why this is not a bug fix: the button was removed deliberately in #4120. Putting
it back changes who can export shared data. That is a product call.

Options:
A. Restore for workspace owners only.
B. Restore for all members, with the export logged.
C. Leave it out and document the omission.

Recommendation: A.
```

An obvious defect skips the options and becomes a pull request with the stack trace and the affected version in the body.

## Anti-patterns

- Waking an agent straight from a webhook with no signature check, so anyone who finds the URL can spend your budget.
- A rate check that runs after the agent has started, which bounds nothing.
- An agent that fixes whatever it is sent, including changes to what the product does.
- Deduplicating by exact string, so the same error with a different user id opens a new item every time.
- Recording only the signals that produced work, so a loop that silently drops everything looks healthy.
- Letting the loudest source set priority, so the noisiest integration outranks the money-losing bug.
- No budget on the agent's own spend per signal, so one bad report can run for hours.

## Checklist

- [ ] Every signal source has a named intake
- [ ] The signature is checked over the raw body before parsing
- [ ] A deterministic rate and cost check runs before an agent wakes
- [ ] The agent classifies before it acts, and a product decision becomes options for a person
- [ ] The work item carries the error, the version and the report that triggered it
- [ ] Repeated signal is deduplicated and counted, not filed again
- [ ] Spend is bounded per signal and per window, and the bound is recorded
- [ ] Priority comes from the triage scheme, not from volume
- [ ] Every signal has a recorded outcome, including the ones that produced no work
