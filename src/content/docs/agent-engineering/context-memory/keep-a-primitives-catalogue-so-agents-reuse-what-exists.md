---
title: Keep a primitives catalogue so agents reuse what exists
description: Maintain one short map of the codebase's building blocks with their code roots and decision records, have agents read it before adding code, and grade each change as composes, extends or adds.
id: BP-0152
domain: D.AGT.CTX
type: pattern
roles: [planner, implementer, reviewer]
stage: [plan, build]
status: draft
version: 1.0.1
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10]
updated: 2026-12-04
reviewed: 2026-12-04
review_by: 2027-06-04
related: [BP-0105, BP-0150, BP-0015, BP-0010]
superseded_by: null
sources:
  - title: kcd-skills — autopilot skill (rung 3, primitives catalog)
    url: https://github.com/kentcdodds/kcd-skills/tree/main/skills/autopilot
    note: "A working definition of the artefact: building blocks, code roots, and an adrs list per entry, kept short, updated in the same pull request that adds or reshapes a primitive; behind rules 1, 2, 6 and 7."
  - title: "Closing the Agentic Loop — Kent C. Dodds (AI Engineer Code Summit, 2026)"
    url: https://www.youtube.com/watch?v=Zo4hSRXD1Ww
    note: "Places the primitives file in the first pillar at rung 3 of 13, alongside AGENTS.md and the decisions directory, and grades a change as composes, extends or adds; behind rules 3, 4 and 9."
---

An agent cannot see what already exists. Asked to add per-tenant switches, it greps for the word "flag", finds three plausible directories, and writes a fourth mechanism next to the one the codebase already uses everywhere. The same thing happens to the job runner, the cache layer and the email sender, one agent at a time, and each new copy is a real decision that nobody made on purpose.

The fix is not more searching. It is a short, maintained map of the codebase's building blocks that an agent reads before it writes code: what each one is, where its code lives, and which decisions shaped it. Read at the start of a task, the map turns "is there already a way to do this?" from an expensive guess into a lookup. It also gives the reviewer a word for what kind of change they are looking at, which is how the same map sets the risk of the change.

This practice owns the catalogue. Its enforcement — a CI check that fails on a stale entry — is the same ladder as [BP-0105](/software-engineering/code-quality-comments/enforce-codebase-invariants-in-the-compiler-and-ci-not-in/), which points here for the artefact.

## Rules

1. **MUST** keep one short catalogue of the codebase's building blocks, each with an identifier, a one-line summary, its code roots and the decision records that shape it.
2. **MUST** list building blocks rather than features, and prefer directories over file lists, so the catalogue survives a refactor.
3. **MUST** have an agent open the catalogue before it adds or changes code, and reuse an existing primitive rather than adding a second one that does the same job.
4. **MUST** grade each change as composes, extends or adds against the catalogue, and let the grade set the change's risk tier.
5. **MUST** link the catalogue from the agent instruction file and from the change template, so an agent meets it before it writes code.
6. **MUST** check the catalogue in CI: every listed path exists and every listed decision record is current.
7. **MUST** update the catalogue in the same change that adds, removes or reshapes a primitive, and not for ordinary feature work.
8. **SHOULD** generate the catalogue from the source of truth where the code host can be read, rather than maintaining it by hand.
9. **MUST NOT** let the catalogue grow into an architecture document; an entry that needs a paragraph belongs in a document the entry links.
10. **MUST** give the catalogue an owner and a review cadence, so drift is caught between changes.

## When to apply

Build it for any codebase where agents add features regularly and more than one mechanism could plausibly serve the same need: several flag systems, two job runners, three ways to send mail. It pays earliest in a codebase an agent has never seen, which is every codebase at the start of every session.

It earns its place before the agent writes code, so it belongs in the first pillar of an agent-ready repository, alongside the instruction file and the decisions directory. A repository with one small service and one obvious way to do everything does not need it yet.

Do not use it as onboarding documentation for people, and do not let it become the architecture document. It is a map, not an explanation: if an entry needs a paragraph, the paragraph belongs in a document the entry links to.

## Procedure

1. Walk the code and list the building blocks the features are built from, not the features. In a monorepo this is usually: entry points, identity and auth, runtime and jobs, storage, and the outbound integrations.
2. For each, record an identifier, a one-line summary, the directories its code lives in, and the decision records that shape it.
3. Check every path in CI, and check that every listed decision record exists and has not been superseded.
4. Link the catalogue from `AGENTS.md` and from the pull request template.
5. In the change template, add the grade: `composes` when the change wires existing pieces, `extends` when it changes a primitive's behaviour or contract, `adds` when it introduces a new one.
6. Update the catalogue in the same pull request that adds, removes or reshapes a primitive.
7. Review it on a cadence, and remove entries whose code is gone.

## Examples

A catalogue entry:

```yaml
- id: feature-flags
  group: runtime
  name: Feature flags
  summary: Per-tenant switches read from one register.
  code:
    - packages/worker/src/feature-flags/
    - packages/worker/universal/feature-flags/
  docs:
    - docs/contributing/feature-flags.md
  adrs:
    - docs/decisions/0014-no-second-feature-flag-system.md
```

The check that keeps it honest is one command, run in CI:

```sh
$ npm run primitives:check
primitives:check: 73 entries, 0 missing paths, 0 superseded records
```

It fails on a path that no longer exists, a decision record that has been superseded, or an entry filed in the wrong group, so a stale map cannot merge.

The grade in a change template:

```markdown
## System changes

- Primitive: feature-flags
- Grade: extends (adds a segment field to the register)
```

An agent reading that entry before a task finds the existing register, the document that explains it, and the decision that says a second flag system is not wanted, all before it writes a line.

## Anti-patterns

- Listing features rather than building blocks, so the map describes what the product does and tells an agent nothing about what to reuse.
- Listing files rather than directories, so the first refactor makes the map wrong.
- A map that is written once and never checked, so agents trust it into a directory that no longer exists.
- Letting it grow into an architecture document, which nobody reads in full and which goes stale silently.
- Keeping it outside the repository, so it is not attached to the commit it describes.
- An agent adding a second flag system, cache layer or job runner because the catalogue was not part of its instructions.

## Checklist

- [ ] One catalogue lists the building blocks, not the features
- [ ] Each entry has an identifier, a one-line summary, code roots and the decision records that shape it
- [ ] Entries name directories rather than file lists
- [ ] Agents open the catalogue before they add or change code
- [ ] Each change is graded composes, extends or adds, and the grade sets its risk
- [ ] The catalogue is linked from the instruction file and the change template
- [ ] CI fails when a listed path is missing or a decision record is superseded
- [ ] The catalogue is updated in the change that reshapes a primitive, and not for ordinary work
- [ ] The catalogue is generated from the source of truth where it can be
- [ ] The catalogue has an owner and a review cadence
