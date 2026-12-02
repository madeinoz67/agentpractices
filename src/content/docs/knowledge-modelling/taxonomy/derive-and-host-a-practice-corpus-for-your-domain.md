---
title: Derive and host a practice corpus for your domain
description: How an organisation or project derives a governed practice corpus for its domain, extends the taxonomy with stable IDs and mappings, and keeps it aligned with the public corpus.
id: BP-0144
domain: D.KNO.TAX
type: guideline
roles: [orchestrator, planner, implementer]
stage: [plan, build, operate]
status: draft
version: 1.1.0
updated: 2026-12-02
reviewed: 2026-12-02
review_by: 2027-06-02
related: [BP-0004, BP-0014, BP-0015]
superseded_by: null
sources:
  - title: W3C SKOS Reference
    url: https://www.w3.org/TR/skos-reference/
    note: Concept IDs are permanent, deprecation keeps a replacement pointer, and exactMatch and broadMatch record how a local concept relates to the concept it derives from; rules 3, 7 and 8 depend on this.
  - title: ANSI/NISO Z39.19 — Guidelines for the Construction, Format, and Management of Monolingual Controlled Vocabularies
    url: https://www.niso.org/publications/ansiniso-z3919-2005-r2010
    note: Thesaurus extension rules cover scope notes, choosing the most specific concept, splitting siblings on one principle and where polyhierarchy is allowed; rules 5 and 6 depend on this.
  - title: Semantic Versioning 2.0.0
    url: https://semver.org/
    note: Independently versioned artefacts are pinned and cited by version, and a content change takes a bump; rules 1, 9 and 13 depend on this.
  - title: GitHub Docs — Syncing a fork
    url: https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/working-with-forks/syncing-a-fork
    note: The supported way to keep a derived copy in step with the repository it came from; rule 13 depends on this.
  - title: Documenting Architecture Decisions — Michael Nygard
    url: https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions
    note: A decision that changes a shared structure is recorded with its context and consequence; rule 6 uses this for the record kept when a top-level domain is added.
  - title: Agent Best Practices — Add a practice
    url: https://agentpractices.dev/contributing/add-a-practice/
    note: The corpus's ownership rule states that one practice owns an obligation and another states the local application in its own words and links to the owner; rule 9 depends on this.
  - title: Agent Best Practices — How agents use this site
    url: https://agentpractices.dev/how-agents-use-this-site/
    note: The consumption contract for a corpus is to fetch the machine outputs rather than HTML, cite BP-NNNN@x.y.z and follow superseded_by; rules 9, 10 and 13 depend on this.
  - title: AGENTS.md — a simple, open format for guiding coding agents
    url: https://agents.md/
    note: The project instruction file is where an agent learns which practices and commands bind its repository; rule 11 depends on this.
---

A team that adopts the public corpus unchanged leaves the rules that matter most to it in wiki pages and onboarding notes, where no agent loads them. A team that edits the public corpus, or pastes its rules into local documents, gets something worse: two copies that diverge on the next upstream release, with no record of which one an agent followed.

A local corpus fixes both. The organisation or project hosts a governed copy derived from a pinned upstream release, extends the taxonomy with the concepts its domain actually uses, and writes local rules as specialisations that cite the upstream practice they build on. The taxonomy usually has to change because a domain's concepts are not the generic ones: an OT site classifies agent work by IEC 62443 zone and safety instrumented function; a health project by clinical workflow and consent. Filing those under an existing concept loses the distinction, and forcing the fit produces the catch-all bucket that [BP-0004](/knowledge-modelling/taxonomy/apply-a-taxonomy/) warns about. The rules below make the copy comparable with upstream (stable IDs, recorded mappings, no redefinition of a shared concept) and usable by agents: the same machine outputs, wired into each project's instruction file, gated on every change, and with a route back upstream for rules that generalise.

## Rules

1. **MUST** derive the local corpus from an upstream release pinned to a tag or commit.
2. **MUST** record the upstream repository and the pin in the local repository.
3. **MUST NOT** change the upstream corpus to carry organisation-specific rules; every local rule lives in the local repository.
4. **MUST** keep every upstream concept ID and practice ID unchanged in the local copy, including IDs upstream has retired.
5. **MUST** give every local concept and practice an ID from a namespace reserved for the local corpus, so no local ID can equal an upstream ID.
6. **MUST** place each new local concept under the most specific existing upstream parent whose definition and scope note cover it.
7. **MUST** record the definitions and scope notes compared before adding a top-level domain, and add one only when none of them covers the subject.
8. **MUST NOT** widen or narrow the definition of an upstream concept for local use; record a local child concept that carries the local meaning instead.
9. **MUST** record, for each local concept and practice, the upstream concept it derives from or specialises, using a mapping property (`skos:exactMatch`, `skos:broadMatch` or the local format's equivalent).
10. **MUST** state each local rule in the local practice's own words and cite the upstream practice it specialises as `BP-NNNN@x.y.z`; never copy an upstream rule verbatim.
11. **MUST** publish the local corpus in agent-readable form — the same machine outputs the upstream corpus publishes (`llms.txt`, `catalog.json`, `taxonomy.json`) — so an agent can discover and fetch a practice without browsing the repository.
12. **MUST** point each project's agent instruction file (`AGENTS.md`, `CLAUDE.md` or equivalent) at the local corpus and the practices that bind that project.
13. **MUST** run the corpus's own verification gate — taxonomy check, link check, version bump, prompt-injection and hidden-content scan — on every change to the local corpus.
14. **SHOULD** pull each upstream release on a stated cadence and record, per adopted practice, whether the local copy still applies, changed or was retired.
15. **SHOULD** propose a generalisable local rule back upstream through the corpus's own proposal route, and keep the local practice as the specialisation once upstream adopts it.
16. **MUST NOT** include secrets, internal hostnames, customer names or personal data in the local corpus, in case it is shared or published.

## When to apply

- An organisation or project has agent rules of its own: regulatory obligations, a safety case, a toolchain or internal systems the public corpus cannot know.
- A domain's concepts do not map cleanly onto the public taxonomy, or a classification keeps landing in a catch-all concept.
- More than one project must follow the same local rules, so the rules need one home rather than a copy per project.
- The public corpus is a dependency that changes under you, and you need a record of what changed and whether it reached your projects.

## Procedure

1. Pin. Clone the upstream repository, check out the chosen tag or commit, copy its content, `taxonomy/` and `scripts/` unchanged, and record the repository and pin in a file at the local root, such as `UPSTREAM.md`.
2. Name the namespace. Pick the prefix for local concepts and the ID range for local practices, and encode both in the corpus check so a local ID cannot be mistaken for an upstream one.
3. Run the gate on the unchanged copy. It must be green before you add anything; a red baseline is a pin problem, not a local rule.
4. List the concepts the domain needs, each with the closest upstream concept and the definition and scope note you compared. Where an existing concept covers the subject, use it and stop.
5. Open the taxonomy change through the local corpus's own proposal route and extend under the closest parent. A top-level domain needs the comparison record from step 4 and the owner's acceptance.
6. Write each local practice as a specialisation: the rule in local terms, the upstream practice cited as `BP-NNNN@x.y.z`, and the mapping recorded in frontmatter or a mapping file.
7. Publish the machine outputs and add the corpus path to each project's `AGENTS.md` or `CLAUDE.md`, naming the practices that bind that project.
8. Set the sync cadence. On each upstream release, diff the catalog and mark every adopted practice applies, changed or retired.

## Examples

An OT site keeps the public `D.SEC.OT` concept and adds two local children under it, with the mapping recorded beside them:

| Local concept | Upstream concept | Mapping | Why the upstream concept is not enough |
| --- | --- | --- | --- |
| `ORG.OT.ZONE` | `D.SEC.OT` | `broadMatch` | The site's IEC 62443 zones are narrower than the public OT domain |
| `ORG.OT.SIF` | `D.SEC.OT` | `broadMatch` | The safety instrumented function is a local unit of change control |

Its local practice for agent writes at a zone boundary states the site rule in its own words and cites the upstream tool-gating practice as `BP-0111@1.3.0`. The local corpus never edits `D.SEC.OT`; when upstream changes that concept, the site can read the change and decide whether it reaches either child.

A health project adds `ORG.CLIN.CONSENT` under `D.SEC.DAT` with the mapping `broadMatch`, and a local practice that cites the upstream privacy practice it specialises. Its `AGENTS.md` points at the local corpus, so an agent working in the project loads the consent rule without being told which repository holds it.

A plan or handoff cites the local practice by its own ID and version and the upstream practice it derives from, for example `ORG-SEC-0003@1.0.0`, derived from `BP-0111@1.3.0`.

## Anti-patterns

- Editing the public corpus to add a rule for your organisation. The rule now applies to every consumer without review, and your next pull conflicts.
- Pasting upstream rules into local documents. You have two copies, and the next upstream change makes one of them wrong.
- Widening or narrowing an upstream definition locally. The ID then means different things in different repositories, so every mapping that uses it misleads.
- A parallel top-level taxonomy for the domain. Local items can no longer be mapped or merged, and upstream fixes never arrive.
- Adding a local concept while classifying an item. The change bypasses the scheme's review and lands with no definition or owner. Record a gap candidate instead, as [BP-0004](/knowledge-modelling/taxonomy/apply-a-taxonomy/) requires.
- Publishing the corpus with no catalog and no instruction-file pointer. Agents keep reading the public corpus because nothing told them where the local one is.
- Copying the corpus once and never pulling upstream. The gate stays green because it checks local links, while the rules drift out of date.

## Checklist

- [ ] Upstream release pinned to a tag or commit
- [ ] Upstream repository and pin recorded in the local repository
- [ ] No organisation-specific rule in the public corpus
- [ ] Upstream IDs unchanged, including retired IDs
- [ ] Local IDs namespaced so none can equal an upstream ID
- [ ] Each local concept under its most specific upstream parent
- [ ] Definitions and scope notes compared and recorded before any top-level domain
- [ ] No upstream definition widened or narrowed locally
- [ ] Upstream mapping recorded for every local concept and practice
- [ ] Local rules in local words, upstream cited as `BP-NNNN@x.y.z`
- [ ] Machine outputs published
- [ ] Project instruction files point at the local corpus
- [ ] Verification gate green on every change
- [ ] No secrets, internal hostnames, customer names or personal data
