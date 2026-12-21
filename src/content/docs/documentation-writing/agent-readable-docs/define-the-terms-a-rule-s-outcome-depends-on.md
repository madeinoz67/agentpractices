---
title: Define the terms a rule's outcome depends on
description: Give every term whose definition changes a rule's outcome a checkable definition with its exclusions, next to the rule.
id: BP-0175
domain: D.DOC.AGR
type: guideline
roles: [planner, reviewer, implementer]
stage: [plan, verify]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5]
updated: 2026-12-14
reviewed: 2026-12-14
review_by: 2027-06-14
related: [BP-0007, BP-0058, BP-0161]
superseded_by: null
sources:
  - title: "agentpractices — BP-0161 rule 3, before 1.1.0 (issue #312)"
    url: https://github.com/madeinoz67/agentpractices/issues/312
    note: "A review found that rule 3 made an open unknown block done without defining an unknown, and the source held three different things the rule could have meant; the incident behind every rule here."
  - title: "Craft Anything — crates/engine/src/workspace.rs (CheckResult::good)"
    url: https://github.com/storytold/craft-anything/blob/main/crates/engine/src/workspace.rs
    note: "The check a definition has to answer: what the predicate actually tests is what the term must name."
---

A rule says its outcome turns on a noun it never defines. An open unknown blocks done. A stale record must be re-read. A large result is paged. The reader cannot tell what counts, so the rule is applied to everything or to nothing, and a reviewer cannot say whether it was followed. The noun is doing the work of the rule, and it is the one part of the rule nobody wrote.

A definition is not a restatement. It is the test that decides membership, with the nearest neighbours named and excluded, placed where the rule is so the reader meets it at the decision. The incident that produced this practice is exactly that shape: a rule made "an open unknown" block acceptance, while the source held a failed measurement, an open question and an inferred claim — only one of which the rule meant.

## Rules

1. **MUST** define, in the same rule or the same page, every term whose definition changes whether the rule is followed.
2. **MUST** state what the term excludes as well as what it includes, naming the nearest things it is confused with.
3. **MUST** make the definition checkable: give the test that decides membership, not a synonym.
4. **SHOULD** give one example inside the term and one just outside it.
5. **SHOULD** keep the definition next to the rule, and link the owning practice when another page owns the term.

## When to apply

Use it whenever a rule commands, gates or classifies and its outcome turns on a noun: practices, policies, gate criteria, review checklists, specs an agent will implement. It matters most when the noun is ordinary English — unknown, large, stale, sensitive, irreversible — because ordinary words carry no test.

It is not needed for a term with an established definition the field shares and the reader knows, such as a schema type or a named standard; there, cite the source instead of redefining. The trade-off is length. A definition costs a few lines and pays every time the rule is applied; a term defined by a synonym costs nothing and decides nothing.

## Procedure

1. Read the rule and list every noun whose membership changes whether the rule applies.
2. For each noun, write the test a reader checks to decide yes or no.
3. Write the exclusions: the nearest things it is confused with, and why they are out.
4. Add one example inside the term and one just outside it.
5. Put the definition beside the rule. If another page owns the term, link it and state only how this rule applies it.

## Examples

The incident, before and after:

```text
before:  treat an open unknown as blocking

after:   an unknown is a measurement the check was required to make and could not
         (the reference was missing, the tool was unavailable, or the subject could
         not be captured), recorded on that check's result. An open question in the
         register is not one unless a check depends on its answer and cannot make the
         measurement; an inferred claim is a confidence class, not one.
```

A second term, defined by test rather than by size words:

```text
"large result" — a result whose tool returns over_limit, not a result that took a
long time to produce. A slow single-value answer is not large; a 50,000-row answer
that the tool returned in full is not large either, because nothing refused it.
```

_Worked example: the incident._ BP-0161 rule 3 made an open unknown block acceptance. A review asked what qualified as an unknown. The source had three separate things: a failed measurement recorded on a check result (which the acceptance predicate tests), an open question in the investigation register (which is passed to the agent as feedback and does not enter the predicate), and an inferred claim (a confidence class on evidence). Version 1.1.0 defines the term in rule 3, excludes the other two in rule 4, and adds both failure modes to the anti-patterns.

## Anti-patterns

- Defining by synonym — "an unknown is an unverified gap" — which has no test and decides nothing.
- A glossary at the bottom of a long page while the rule sits at the top, so the reader meets the rule before the definition.
- Defining by inclusion only, leaving the nearest neighbour untested so the same case is classified both ways.
- Assuming the field's meaning because the word looks familiar; "stale" and "sensitive" are ordinary words until a test is written.

## Checklist

- [ ] Every term whose definition changes the outcome is defined
- [ ] The definition gives a membership test, not a synonym
- [ ] The nearest things the term is confused with are named and excluded
- [ ] There is one example inside the term and one just outside it
- [ ] The definition sits beside the rule, or links the page that owns the term
