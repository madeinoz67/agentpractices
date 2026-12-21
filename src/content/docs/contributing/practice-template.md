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
type: guideline        # guideline | pattern | anti-pattern | checklist | procedure | reference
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

