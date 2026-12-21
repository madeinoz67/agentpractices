---
title: Run the human as an asynchronous inbox, not a blocking prompt
description: Ask only result-changing questions with a few choices, answer them through a durable inbox with a timeout, and deliver mid-turn notes and side questions without changing the build.
id: BP-0170
domain: D.AGT.WF
type: pattern
roles: [orchestrator, implementer]
stage: [build, operate]
status: adopted
version: 1.0.1
rule_ids: [R1, R2, R3, R4, R5, R6, R7]
updated: 2026-12-14
reviewed: 2026-12-14
review_by: 2027-06-14
related: [BP-0069, BP-0168, BP-0021]
superseded_by: null
sources:
  - title: "Craft Anything — crates/engine/src/tools/interaction_tools.rs (core_person_ask, core_action_approve)"
    url: https://github.com/storytold/craft-anything/blob/main/crates/engine/src/tools/interaction_tools.rs
    note: "Questions and approvals go through the inbox as cards; the wait is thirty minutes; an unanswered question continues with the best judgement and a stated assumption; an unanswered approval is not acted on; decide-yourself returns the \"I decided:\" instruction; the tool accepts up to six choices; behind rules 1, 2, 4 and 5."
  - title: "Craft Anything — crates/ai/src/rebuild/brief.rs"
    url: https://github.com/storytold/craft-anything/blob/main/crates/ai/src/rebuild/brief.rs
    note: "The brief asks for 2–4 short choices, says never to ask about technical details the agent can decide, and requires asking before leaving out part of the request; behind rules 2 and 3."
  - title: "Craft Anything — crates/ai/src/rebuild/notes.rs"
    url: https://github.com/storytold/craft-anything/blob/main/crates/ai/src/rebuild/notes.rs
    note: "Mid-turn notes wait in inbox/notes/ and are claimed by renaming the file, the one moment ownership changes; behind rule 6."
  - title: "Craft Anything — crates/ai/src/cli_agents/adapters.rs (notes_hook_settings)"
    url: https://github.com/storytold/craft-anything/blob/main/crates/ai/src/cli_agents/adapters.rs
    note: "The Claude Code PostToolUse hook that hands waiting notes to the model after every tool call; behind rule 6."
  - title: "Craft Anything — crates/ai/src/rebuild/question.rs"
    url: https://github.com/storytold/craft-anything/blob/main/crates/ai/src/rebuild/question.rs
    note: "Side questions are answered from a forked session with Read, Glob and Grep only and no tool server, or from a read-only engine; behind rule 7."
---

A blocking terminal prompt assumes someone is watching. An unattended run waits at the prompt while nothing else progresses, and a person who steps away stops the work. Free-text questions cost more than the choice is worth. A question that hides a scope cut lets work disappear silently. Steering that arrives only after the turn is too late to change it, and a side question can change the build it was meant to explain.

The channel is an inbox. Questions and approvals become durable cards the person answers from their own surface, with a bounded wait and a declared default. Questions carry a few short choices. Mid-turn notes arrive at the next tool call, claimed atomically so a note can still be taken back before then. Side questions run in a read-only copy of the session, so asking cannot alter the build. Decide-yourself mode replaces the card with an audit line: the next message opens with what was chosen and why.

## Rules

1. **MUST** carry every question and approval through a durable inbox the person answers from their own surface, not a terminal prompt that must be watched, and bound the wait with a declared timeout.
2. **MUST** ask only where the answer changes the result, and offer 2–4 short choices so a one-word answer is enough.
3. **MUST** ask before leaving out requested scope, with the smaller option as one of the choices; never drop scope silently.
4. **MUST** treat an unanswered question at its timeout as no answer: continue with the best judgement and state the assumption in the output, and do not act on an unanswered approval.
5. **MUST** in decide-yourself mode, skip the card and open the next message with "I decided:", the question, the choice and the reason, so the decision is auditable and easy to reverse.
6. **SHOULD** deliver mid-turn notes at the next tool call through a hook that claims each note by an atomic rename, so steering reaches the model without waiting for the turn to end and an unclaimed note can still be taken back.
7. **SHOULD** answer side questions from a forked, read-only copy of the session, with read and search tools only and no write tool, so a question cannot change the build.

## When to apply

Use it for any agent that runs unattended, is steered while it works, or presents choices to a person who may not be watching at that moment: a build or migration loop with a UI, a long research run, a coding agent a person watches and interrupts. It is the channel machinery around the decision policy in [BP-0069](/agent-engineering/workflow/design-human-approvals-people-read/), which owns which decisions need a person and how approvals are authenticated, scoped and defaulted. The handoff note ([BP-0168](/agent-engineering/context-memory/write-a-turn-handoff-note-at-every-turn-boundary/)) and the hook discipline ([BP-0021](/agent-engineering/tool-use/use-hooks-for-deterministic-control/)) are the neighbours it relies on.

It is not needed when the person is present and the tool call is the conversation, and it is not a licence to ask more: a channel that is cheap to use is also easy to overuse. The trade-off is durable state and a surface to answer from. A bounded wait still holds the agent's call, so the notes path is what reaches a working turn; questions are for decisions that can wait.

## Procedure

1. Choose the inbox: a durable store the run writes, and a surface the person answers from. Files, a queue or a database all work if a claim is atomic.
2. Post a question as a card with the question, context and 2–4 short choices; return the answer as data, with the chosen option and any typed text.
3. Bound the wait with a declared timeout. On timeout, continue with the best judgement and state the assumption; for an approval, do not act.
4. Ask before cutting scope, and offer the smaller version as one of the choices.
5. In decide-yourself mode, skip the card and prefix the next message with "I decided:" and the reason.
6. Deliver mid-turn notes through a hook at the next tool call, and let the claim be an atomic rename so a note is either still waiting or already read.
7. Answer side questions from a forked or read-only session with search tools only and no write tool.

## Examples

A question card with choices rather than a free-text prompt:

```json
{
  "kind": "question",
  "question": "The header animation needs a decision: keep it or replace it?",
  "choices": ["Keep the animation", "Replace with a static logo", "Match the site's style"],
  "allow_text": true,
  "timeout_s": 1800
}
```

Decide-yourself mode, as the audit line it produces:

```text
I decided: the header animation — replaced it with a static logo, because the source frames are not
available and a placeholder animation would misrepresent the original.
```

A note claimed by rename, so its ownership changes exactly once:

```text
inbox/notes/42.json        a note waiting for the builder
inbox/notes/42.read.json   the same note, claimed at the next tool call
```

_Worked example: Craft Anything._ `core_person_ask` and `core_action_approve` in `crates/engine/src/tools/interaction_tools.rs` post cards through the inbox and wait thirty minutes (`WAIT`). An unanswered question returns "No answer came. Continue with your best judgement and state the assumption you made"; an unanswered approval is `NoAnswer` and the action does not run. The tool accepts up to six choices, while the brief in `crates/ai/src/rebuild/brief.rs` asks for 2–4, says never to ask about technical details the agent can decide, and requires asking before leaving out part of the request. Decide-yourself mode returns an instruction to open the next message with "I decided:" and the reason. Notes in `crates/ai/src/rebuild/notes.rs` wait in `inbox/notes/` and are claimed by renaming to `<id>.read.json`, delivered by the Claude Code `PostToolUse` hook in `crates/ai/src/cli_agents/adapters.rs`. Side questions in `crates/ai/src/rebuild/question.rs` use a forked session with Read, Glob and Grep and no tool server.

## Anti-patterns

- A blocking terminal prompt in a run nobody is watching.
- A free-text question where two or three choices would do.
- Dropping a feature because it did not fit, with no question and no record.
- Letting an unanswered approval become a yes by default.
- A side question that can write to the project, so asking changes the answer.
- Delivering steering only after the turn, when the work it was meant to change is done.

## Checklist

- [ ] Questions and approvals go through a durable inbox, not a watched prompt
- [ ] Every question has 2–4 short choices and asks only what changes the result
- [ ] Leaving out requested scope is asked about first, never silent
- [ ] A timed-out question continues with a stated assumption; a timed-out approval does not act
- [ ] Decide-yourself mode opens the next message with "I decided:" and the reason
- [ ] Mid-turn notes are claimed by an atomic rename at the next tool call
- [ ] Side questions run read-only and cannot change the build
