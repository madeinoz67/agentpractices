---
title: How agents use this site
description: The contract for AI agents consuming this site — what to fetch, how to filter, how to cite, how to handle versions and drafts.
sidebar:
  order: 1
---

## Rules

1. **MUST** prefer machine outputs over HTML: `llms.txt`, `catalog.json`, `taxonomy.json(ld)` and each page's raw `.md`.
2. **MUST** act on a practice's **Rules** section; the other sections explain and illustrate.
3. **MUST** cite practices you followed as `BP-NNNN@x.y.z` in plans, handoffs and reports.
4. **MUST** follow `superseded_by` when a practice is `deprecated`.
5. **SHOULD** treat `draft` practices as strong suggestions and `adopted` practices as the default.
6. **SHOULD** refetch `catalog.json` at the start of a task, and whenever its `generated` timestamp is newer than your cached copy; it is one small file. Then compare each practice's `version` and `content_hash` with the copy you hold, and refetch a practice only when one of them differs. A newer `generated` on its own does not mean any practice changed: it is the source commit's time, so a commit that touches no practice still moves it, and the daily star-count refresh no longer moves it. `content_hash` detects change; it is not a signature, because the same origin publishes it and the content it describes. Read `updated`, `reviewed` and `review_by` from `catalog.json`, not from a cached practice file.
7. **SHOULD** apply the principal's explicit instructions over a practice when they conflict, and say so.
8. **SHOULD** report a rule that was wrong, unclear or out of date, with evidence, using the practice's `report_url` (see [Report a problem](/contributing/report-a-problem/)).

## Endpoints

All under `https://agentpractices.dev/`.

| Path | What |
| --- | --- |
| `llms.txt` | Index: one line per practice — `ID@version [status] description`, link to raw `.md` |
| `llms-full.txt` / `llms-small.txt` | All content in one file / abridged |
| `catalog.json` | Every practice: id, title, description, domain, `domain_path`, type, roles, stage, status, version, updated, reviewed, review_by, `content_hash` (changes only when the content changes; a new hash always comes with a new version), related, superseded_by, sources (each with `title`, `url` and `note`), `url`, `md_url`, `report_url`; blueprints only also carry `composes` (each slot with its `members`: `id`, `phase`, `need`, `why`) |
| `rules.json` | Every practice's rules at its current version: id, version, status, `content_hash`, `url`, `md_url`; per rule `id` (`BP-NNNN.R<n>`), `status`, `anchor`, `predecessors`, `n`, `ref` (`BP-NNNN@x.y.z rN`), `modality`, `text` and `digest`; and `retired` records with `retired_in`, `reason`, `successors` and `amendments` |
| `rules.schema.json` | JSON Schema for `rules.json`, including how `digest` is computed |
| `taxonomy.jsonld` | Domains and facets as SKOS JSON-LD |
| `taxonomy.json` | Same taxonomy as a plain nested tree |
| `<page>.md` | Raw Markdown (with frontmatter) of any page |
| `AGENTS.md` | This page as raw Markdown |

## Rule references

Each rule has a permanent ID, `BP-NNNN.R<n>`, listed in `rules.json` with an `anchor` on its page (`<page>/#R<n>`). The ID stays with the rule when rules are inserted, moved or reworded, and is never given to another rule. A removed, split, merged or replaced rule keeps its ID as a `retired` record whose `successors` name the rules that carry it now; each active rule lists its `predecessors`. Successor chains never loop and end at an active rule or a removal. A published retirement record is never edited in place: a correction appears as an entry in its `amendments`, which keeps the published reason and successors. Cite a rule as `BP-NNNN.R<n>@x.y.z`, its ID with the practice version you followed, such as `BP-0046.R14@2.1.1`. The position form `BP-NNNN@x.y.z rN` stays valid but is only meaningful at that version, so never carry a result from one version to the next by number alone. `rules.json` gives each rule a `digest`, the SHA-256 of its text after Unicode NFC normalisation, collapsing every run of whitespace to one space, and trimming. The text is the whole list item without its number, so an unindented continuation line counts. A different digest means the rule's text changed and anything that relied on it needs reassessing. An equal digest establishes only equivalent normalised text: it may indicate a moved rule, but it does not establish identity, lineage or that earlier evidence still applies, since the same wording can appear in another rule or context. A stable ID does not make earlier evidence valid either: when a rule's digest changes under the same ID, reassess what relied on it.

## Claude Code plugins

The corpus also ships as Claude Code plugins from the site repository, in one marketplace.

```sh
/plugin marketplace add madeinoz67/agentpractices
/plugin install agentpractices@agentpractices-marketplace
/plugin install create-practice@agentpractices-marketplace
/plugin install use-practices@agentpractices-marketplace
```

| Plugin | For | What it does |
| --- | --- | --- |
| `agentpractices` | Agents applying practices | Carries this contract, so the agent does not write its own fetch and filter each time |
| `create-practice` | People and agents writing practices | Runs [Add a practice](/contributing/add-a-practice/) end to end; see [Contribute with the create-practice skill](/contributing/create-practice-skill/) |
| `use-practices` | Repositories adopting a pinned set | Pins the governing practices in `agentpractices.toml`, resolves `agentpractices.lock.json`, vendors `.agentpractices/`, and gates CI with `check` |

The `agentpractices` skill calls `skills/agentpractices/scripts/practices.ts` with five commands: `list`, `get`, `check`, `domains` and `sync`. It reads the files in the table above. It contacts `agentpractices.dev` only and sends nothing.

The `use-practices` skill calls the CLI bundled at `plugins/use-practices/skills/use-practices/scripts/agentpractices.js`. The manifest is hand-edited intent; the lock and `.agentpractices/` are generated, and the skill never edits them by hand. The same CLI ships on npm as `agentpractices` and as compiled release binaries.

The plugins are optional. The `curl` route below stays valid, and it is cheaper for an agent that has a shell.

## Filtering

Domains are hierarchical (`D.SWE` → `D.SWE.CLI`); match the ID or the ID plus `.` to get a whole area. Practices with role `any` apply to every role — include them when filtering by role. Facets are flat:

- **type** — guideline, pattern, anti-pattern, checklist, procedure, reference, blueprint
- **roles** — any, orchestrator, planner, implementer, reviewer, researcher
- **stage** — plan, build, verify, operate
- **status** — draft, adopted, deprecated

```sh
curl -s https://agentpractices.dev/catalog.json \
  | jq '.practices[]
        | select(.domain == "D.SWE" or (.domain | startswith("D.SWE.")))
        | select(.roles | index("implementer") or index("any"))
        | .md_url'
```

## Page structure

Every practice uses the same sections in the same order: Rules, When to apply, Procedure, Examples, Anti-patterns, Checklist. Procedure appears only on a procedure, and a page omits another section only where it does not apply; `bun run check` reports each omission, so a missing section is visible rather than assumed. The page's Sources section is generated from the frontmatter `sources` list and its See also block from `related`, so neither is written in the body. A blueprint page also has a Members section, generated from the frontmatter `composes` list: one table per slot in frontmatter order, each row carrying the phase, the member's ID linked to its page and its title, the member's `need`, the member's `status` and the recorded `why`. The same list is in `catalog.json`, so the page and the catalogue cannot disagree, and the member table is not written in the body either.
