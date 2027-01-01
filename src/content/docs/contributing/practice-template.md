---
title: Practice template
description: Copy-paste template for a new practice page.
sidebar:
  order: 5
---

Copy everything in the block below into a new file.

````md
---
title: Imperative title of the practice
description: One sentence; appears in llms.txt and catalog.json.
id: BP-NNNN
domain: D.XXX.YYY
type: guideline        # guideline | pattern | anti-pattern | checklist | procedure | reference | blueprint
roles: [any]           # any | orchestrator | planner | implementer | reviewer | researcher
stage: [build]         # plan | build | verify | operate
status: draft          # draft | adopted | deprecated
version: 1.0.0
rule_ids: [R1, R2, R3]  # one permanent ID per rule, in rule order; never reuse a number
updated: YYYY-MM-DD
reviewed: YYYY-MM-DD   # last checked against sources and current practice; on or after updated
review_by: YYYY-MM-DD  # next review due; at most 12 months after reviewed (3 months for fast-moving topics)
related: []
superseded_by: null
sources:
  - title: Source title
    url: https://example.org
    note: Why this source matters to the rules above
---

## Rules

1. **MUST** …
2. **SHOULD** …
3. **MAY** …

## When to apply

## Procedure

## Examples

## Anti-patterns

## Checklist

- [ ] …
````

Each source needs a `note`: one line that says what that source contributes to the rules above. `bun run check` rejects a source with an empty note or a `TODO` note.

The page renders its **Sources** section from the frontmatter `sources` list, and its **See also** block from `related`. Do not write either one in the body.

## Blueprint pages

A blueprint (`type: blueprint`) assembles other practices into one working system and states only the rules that hold between them. It adds a `composes` list to the frontmatter:

```yaml
type: blueprint
composes:
  - slot: check
    members:
      - { id: BP-0161, phase: 1, need: required, why: "The controller decides done, not the agent" }
  - slot: review
    members:
      - { id: BP-0194, phase: 4, need: optional, why: "Shows whether the reviewer can be trusted" }
```

- **Rules** on a blueprint cover only the seams — ordering, hand-offs, who decides what between members. Never restate a member's own rule (rule 12 above); link the member instead.
- Members cite a bare `BP-NNNN` ID, never a version. Selecting a blueprint locks the blueprint page only: a repository that adopts the blueprint adds each member to its manifest itself, and the lock pins the members the manifest selects. Installing the members automatically is the `select.blueprints` follow-up.
- The page renders its **Members** section from this list, one table per slot in frontmatter order, each row carrying the phase, the member's ID linked to its page and its title, the member's `need`, the member's `status` and the recorded `why`. Do not write a member table in the body; it would duplicate this list and drift from it. A member ID that is not in the corpus is not rendered, and `bun run check` reports it as `E_COMPOSES_MEMBER`.
- `slot` names are local to the blueprint; they are not a facet. `phase` (a positive integer) gives the build order across slots, and `why` records the reason each member is there, so a later review can retire it.
- A practice may belong to more than one blueprint. A blueprint cannot list another blueprint as a member.
- `bun run check` rejects: an unknown member ID; a member listed twice; a deprecated member; a blueprint as a member; `composes` on a practice that is not a blueprint (an empty list included); a blueprint with no `composes`; a slot with no name or no members; two slots with the same name in one blueprint; a `phase` that is not a positive integer; a `need` that is not `required` or `optional`; and an empty `why`. It also rejects `status: adopted` while a required member is still `status: draft` — a misspelt `need` is an error, so it cannot slip past that rule.
- The stale warning: `bun run check` warns when a member was updated after the blueprint's `reviewed` date (re-review the blueprint against the member's changes). It fires on any member update, not only a major version bump, and it misses a change made on the review date itself.

## Rule IDs

`rule_ids` gives each rule a permanent ID, cited in full as `BP-NNNN.R<n>` and linked as `<page>/#R<n>`. List one ID per rule in the order the rules appear; a new page uses `R1` to `Rn`. `bun run check` fails when the count does not match (`E_RULE_IDS`).

When you change rules later:

- **Reword or move a rule:** keep its ID and move the ID to the rule's new place in the list.
- **Add a rule:** give it the next number above every ID the practice has ever used, active or retired.
- **Remove, split, merge or replace a rule:** take its ID out of `rule_ids` and add it to `retired_rules`, then bump the major version.

```yaml
retired_rules:
  - id: R3
    retired_in: 2.0.0        # the first version without the rule
    reason: split            # split | merged | replaced | removed
    successors: [R17, R18]   # local IDs, or BP-NNNN.R<n> in another practice; [] when removed
```

A split needs two or more distinct successors, a replacement exactly one, and a merge one successor shared by two or more retired rules. A successor may itself be retired, but every chain must end at an active rule or a removal: `bun run check` rejects a cycle, across practices too (`E_RULE_LINEAGE_CYCLE`).

Never delete or reuse an ID, and never edit a published retirement record in place. To correct one, change its reason or successors in a new version and append an amendment that keeps the published values:

```yaml
    amendments:
      - in: 2.0.1            # a version after the one that published the record
        note: R17 was a typo; R19 carries the obligation
        previous: { reason: split, successors: [R17, R18] }
```

The version guard compares with the published `rules.json` and fails when a published ID disappears, a retired ID comes back, a new ID is not numbered above every published one, a rule is retired without a major version, unchanged rule text appears under a different ID than it was published with, an ID points at different text at the same version, or a published retirement record or amendment changes without a new amendment.

