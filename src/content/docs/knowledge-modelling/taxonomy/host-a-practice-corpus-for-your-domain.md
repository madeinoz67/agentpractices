---
title: Host a practice corpus for your domain
description: How an organisation or project hosts its own governed practice corpus, derived from an upstream corpus or sovereign, and keeps it usable by agents.
id: BP-0144
domain: D.KNO.TAX
type: guideline
roles: [orchestrator, planner, implementer]
stage: [plan, build, operate]
status: adopted
version: 3.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16]
updated: 2026-12-04
reviewed: 2026-12-04
review_by: 2027-06-04
related: [BP-0004, BP-0014, BP-0015, BP-0148]
superseded_by: null
sources:
  - title: W3C SKOS Reference
    url: https://www.w3.org/TR/skos-reference/
    note: Concept IDs are permanent, deprecation keeps a replacement pointer, and exactMatch and broadMatch record how a local concept relates to the concept it derives from; rules 4, 8 and 9 depend on this.
  - title: ANSI/NISO Z39.19 — Guidelines for the Construction, Format, and Management of Monolingual Controlled Vocabularies
    url: https://www.niso.org/publications/ansiniso-z3919-2005-r2010
    note: Thesaurus extension rules cover scope notes, choosing the most specific concept, splitting siblings on one principle and where polyhierarchy is allowed; rules 6 and 7 depend on this.
  - title: Semantic Versioning 2.0.0
    url: https://semver.org/
    note: Independently versioned artefacts are pinned and cited by version, and a content change takes a bump; rules 1, 10 and 14 depend on this, and rule 2 depends on it for the versioned shape.
  - title: Software Heritage — Persistent Identifiers
    url: https://docs.softwareheritage.org/devel/swh-model/persistent-identifiers.html
    note: A content-addressed identifier hashes the artefact set it names, so the identifier cannot drift from the content; rule 2 and the examples depend on this.
  - title: Open Container Initiative — Image Spec, Descriptors
    url: https://github.com/opencontainers/image-spec/blob/main/descriptor.md
    note: A digest names exact content while a tag can move, which is why a published build identity uses a digest; rule 2 and the examples depend on this.
  - title: GitHub Docs — Syncing a fork
    url: https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/working-with-forks/syncing-a-fork
    note: The supported way to keep a derived copy in step with the repository it came from; rule 14 depends on this.
  - title: Documenting Architecture Decisions — Michael Nygard
    url: https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions
    note: A decision that changes a shared structure is recorded with its context and consequence; rule 7 uses this for the record kept when a top-level domain is added.
  - title: Agent Best Practices — Add a practice
    url: https://agentpractices.dev/contributing/add-a-practice/
    note: The corpus's ownership rule states that one practice owns an obligation and another states the local application in its own words and links to the owner; rule 10 depends on this.
  - title: Agent Best Practices — How agents use this site
    url: https://agentpractices.dev/how-agents-use-this-site/
    note: The consumption contract for a corpus is to fetch the machine outputs rather than HTML, cite BP-NNNN@x.y.z and follow superseded_by; rules 10, 11 and 14 depend on this.
  - title: AGENTS.md — a simple, open format for guiding coding agents
    url: https://agents.md/
    note: The project instruction file is where an agent learns which practices and commands bind its repository; rule 12 depends on this.
---

A team that adopts a public corpus unchanged leaves the rules that matter most to it in wiki pages and onboarding notes, where no agent loads them. A team that edits the public corpus, or pastes its rules into local documents, gets something worse: two copies that diverge on the next upstream release, with no record of which one an agent followed.

A hosted corpus fixes both. The organisation or project owns one governed corpus at a known location, extends the taxonomy with the concepts its domain actually uses, and writes local rules as specialisations. The corpus can be **derived** from an upstream corpus, or **sovereign**: built from scratch, with no upstream, as the only source of truth. The mode changes where the concepts come from, not the standard the corpus has to meet. In both modes the corpus needs stable IDs, a recorded scheme, agent-readable outputs, an instruction-file pointer and a gate on every change. A derived corpus adds one duty: stay comparable with the upstream it came from.

A corpus that carries many independently versioned practices has a second identity problem. A corpus version that moves with every practice change turns each change into a release, and every release edits one shared file, so parallel changes conflict. A version that stays still gives two different content states the same number, so a citation of the corpus names no exact content. A content-addressed identity avoids both: the build hashes every published practice ID, version and content hash, then publishes that hash with the commit that produced it. No person bumps it, and it cannot drift from the content. A derived corpus still needs a version, because it must name the upstream release it follows.

## Rules

1. **MUST** record the corpus mode (`sovereign` or `derived`) in a file at the repository root, with the upstream repository and pin when the mode is `derived`.
2. **MUST** give the local corpus an identity that names one exact content state, in one of two shapes: a corpus version with a release record, or a content-addressed identity that a machine output publishes and the build binds to the source commit. A `derived` corpus **MUST** carry a version, and its release record **MUST** name the upstream release or pin it follows.
3. **MUST NOT** change an upstream corpus to carry organisation-specific rules; every local rule lives in the local repository.
4. **MUST** keep every upstream concept ID and practice ID unchanged in a derived copy, including IDs upstream has retired.
5. **MUST** give every local concept and practice an ID from a namespace reserved for the local corpus, so no local ID can equal an upstream ID.
6. **MUST** place each new local concept under the most specific existing parent whose definition and scope note cover it, or at the top level when no parent does.
7. **MUST** record the definitions and scope notes compared before adding a top-level domain to an existing scheme, and add the domain only when none of them covers the subject.
8. **MUST NOT** widen or narrow the definition of an upstream concept for local use; record a local child concept that carries the local meaning instead.
9. **MUST** record, for each local concept and practice in a derived corpus, the upstream concept it derives from or specialises, using a mapping property (`skos:exactMatch`, `skos:broadMatch` or the local format's equivalent).
10. **MUST** state each local rule in the local practice's own words and cite any upstream practice it specialises as `BP-NNNN@x.y.z`; never copy a rule verbatim.
11. **MUST** publish the local corpus in agent-readable form — the same machine outputs the upstream corpus publishes (`llms.txt`, `catalog.json`, `taxonomy.json`) — so an agent can discover and fetch a practice without browsing the repository.
12. **MUST** point each project's agent instruction file (`AGENTS.md`, `CLAUDE.md` or equivalent) at the local corpus and the practices that bind that project.
13. **MUST** run the corpus's own verification gate — taxonomy check, link check, a version bump on every practice whose content changed, prompt-injection and hidden-content scan — on every change to the local corpus.
14. **SHOULD** pull each upstream release on a stated cadence in a derived corpus, and record, per adopted practice, whether the local copy still applies, changed or was retired.
15. **SHOULD** propose a generalisable local rule back upstream when the corpus is derived, and keep the local practice as the specialisation once upstream adopts it.
16. **MUST NOT** include secrets, internal hostnames, customer names or personal data in the local corpus, in case it is shared or published.

## When to apply

- An organisation or project has agent rules of its own: regulatory obligations, a safety case, a toolchain or internal systems the public corpus cannot know.
- A domain's concepts do not map cleanly onto a public taxonomy, or a classification keeps landing in a catch-all concept.
- More than one project must follow the same local rules, so the rules need one home rather than a copy per project.
- The domain has no upstream corpus, or the upstream covers most of the ground and you want to keep the local copy comparable with it.

## Procedure

1. Choose the mode. Use `derived` when an upstream corpus already covers most of the ground and you want its changes to reach you. Use `sovereign` when the corpus is the first one and no upstream will govern it. Record the mode, and for `derived` the repository and pin, in a file such as `CORPUS.md`.
2. Identify the corpus. A `derived` corpus gets a version and a release record that names the upstream release or pin it follows and the practice versions the release ships. A `sovereign` corpus gets either the same pair, or a content-addressed identity: hash every published practice's ID, version and content hash, write the hash and the source commit to a machine output such as `deploy.json`, and let the build produce both on every deploy. Do not let one hand-maintained version stand for more than one content state.
3. Name the namespace. Pick the prefix for local concepts and the ID range for local practices, and encode both in the corpus check so a local ID cannot be mistaken for an upstream one.
4. Establish the baseline. For `derived`, run the gate on the unchanged copy; a red baseline is a pin problem, not a local rule. For `sovereign`, start from the corpus template, write the first domains with definitions and scope notes, and run the gate on the empty scheme.
5. List the concepts the domain needs, each with the closest existing concept and the definition and scope note you compared. Where one covers the subject, use it and stop.
6. Open the taxonomy change through the local corpus's own proposal route and extend under the closest parent. A top-level domain needs the comparison record from step 5 and the owner's acceptance.
7. Write each local practice as a specialisation: the rule in local terms, the upstream practice cited as `BP-NNNN@x.y.z` when one exists, and the mapping recorded in frontmatter or a mapping file.
8. Publish the machine outputs and add the corpus path to each project's `AGENTS.md` or `CLAUDE.md`, naming the practices that bind that project.
9. Set the review cadence. A derived corpus pulls each upstream release and marks every adopted practice applies, changed or retired. A sovereign corpus reviews its own scheme and rules on the same schedule.

## Examples

An OT site runs a derived corpus. It keeps the public `D.SEC.OT` concept and adds two local children under it, with the mapping recorded beside them:

| Local concept | Upstream concept | Mapping | Why the upstream concept is not enough |
| --- | --- | --- | --- |
| `ORG.OT.ZONE` | `D.SEC.OT` | `broadMatch` | The site's IEC 62443 zones are narrower than the public OT domain |
| `ORG.OT.SIF` | `D.SEC.OT` | `broadMatch` | The safety instrumented function is a local unit of change control |

Its local practice for agent writes at a zone boundary states the site rule in its own words and cites the upstream tool-gating practice as `BP-0111@1.3.0`. The local corpus never edits `D.SEC.OT`; when upstream changes that concept, the site can read the change and decide whether it reaches either child.

A new internal platform runs a sovereign corpus. No public corpus covers it, so it records `sovereign` in `CORPUS.md`, starts `D.PLAT` as a local top-level domain, and records the public domains it considered and rejected because each was broader than the platform's own concepts. Its practices cite no upstream, so it publishes a content-addressed identity on every build:

```json
{
  "commit": "4f1c2a9",
  "identity": "sha256:1d044d579564111f63d7126cc992cbc0950492dfea0b8814208c5dd9e6301045",
  "count": 42
}
```

The identity is the corpus citation. The practice citation `PLAT-0001@1.0.0` plus the identity names one exact set of published practices.

A plan or handoff cites the local practice by its own ID and version and, in a derived corpus, the upstream practice it derives from, for example `ORG-SEC-0003@1.0.0`, derived from `BP-0111@1.3.0`, with the upstream release or pin named in `CORPUS.md`. A sovereign corpus with a content-addressed identity cites the practice as `PLAT-0001@1.0.0` and the set it belongs to by the published identity.

## Anti-patterns

- Treating an upstream corpus as mandatory. A local corpus with no upstream is a valid design; forcing a derivation adds a mapping nobody uses.
- Editing the upstream corpus to add a rule for your organisation. The rule now applies to every consumer without review, and your next pull conflicts.
- Pasting upstream rules into local documents. You have two copies, and the next upstream change makes one of them wrong.
- Widening or narrowing an upstream definition locally. The ID then means different things in different repositories, so every mapping that uses it misleads.
- A parallel top-level taxonomy beside a derived one. Local items can no longer be mapped or merged, and upstream fixes never arrive.
- Adding a local concept while classifying an item. The change bypasses the scheme's review and lands with no definition or owner. Record a gap candidate instead, as [BP-0004](/knowledge-modelling/taxonomy/apply-a-taxonomy/) requires.
- Publishing the corpus with no catalog and no instruction-file pointer. Agents keep reading the public corpus because nothing told them where the local one is.
- Moving the corpus version with every practice change. Every change becomes a corpus release, every release edits one shared file, and parallel changes conflict.
- Holding the corpus version still while the practices move. One number then names two different content states, and a citation of the corpus names no exact content.
- Copying a derived corpus once and never pulling upstream. The gate stays green because it checks local links, while the rules drift out of date.
- Declaring a corpus sovereign to avoid mapping it to an upstream that already covers the same ground. The mode is a design choice, not an escape from comparability.

## Checklist

- [ ] Corpus mode recorded, with the upstream repository and pin when derived
- [ ] Corpus identity names one exact content state: a version and release record, or a content-addressed identity bound to the commit
- [ ] A derived corpus carries a version that names the upstream release or pin it follows
- [ ] No organisation-specific rule in an upstream corpus
- [ ] Upstream IDs unchanged in a derived copy, retired IDs included
- [ ] Local IDs namespaced so none can equal an upstream ID
- [ ] Each new local concept under its most specific parent, or at the top level when none covers it
- [ ] Definitions and scope notes compared and recorded before any top-level domain
- [ ] No upstream definition widened or narrowed locally
- [ ] Upstream mapping recorded for every local concept and practice in a derived corpus
- [ ] Local rules in local words, upstream cited as `BP-NNNN@x.y.z`
- [ ] Machine outputs published
- [ ] Project instruction files point at the local corpus
- [ ] Verification gate green on every change
- [ ] No secrets, internal hostnames, customer names or personal data
