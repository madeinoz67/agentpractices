---
title: Write an AGENTS.md for every repository agents work in
description: Give coding agents a short, specific, tool-neutral AGENTS.md at the repo root (and per subproject in monorepos) with build, test, conventions and boundaries — holding what an agent cannot find by reading the repository.
id: BP-0015
domain: D.AGT.INS
type: guideline
roles: [implementer, planner, any]
stage: [plan, build]
status: adopted
version: 3.1.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14]
updated: 2027-01-01
reviewed: 2027-01-01
review_by: 2028-01-01
related: [BP-0016, BP-0017, BP-0007, BP-0005]
sources:
  - title: AGENTS.md
    url: https://agents.md/
    note: The tool-neutral format, stewardship and lack of required fields that make one file portable
  - title: "Claude Code docs — How Claude remembers your project (AGENTS.md)"
    url: https://code.claude.com/docs/en/memory#agents-md
    note: "Documents when Claude Code reads AGENTS.md (by default only when the working directory and the directories above it hold no CLAUDE.md or CLAUDE.local.md; direct reading needs v2.1.277 or later), the import bridge (a CLAUDE.md that starts with @AGENTS.md), and the /doctor checkup, which proposes cutting directory layouts, dependency lists and architecture overviews from a checked-in instruction file — the vendor-side support for rule 14"
  - title: "Evaluating AGENTS.md: Are Repository-Level Context Files Helpful for Coding Agents?"
    url: https://arxiv.org/abs/2602.11988
    note: "Measured context files on SWE-bench and on a new benchmark of issues from repositories with developer-committed files: no general gain in task success and over 20% more inference cost on average; a small average gain from developer-written files (2.4%, not significant against no file, though they beat model-generated ones at p = 0.038); no benefit from repository overviews, which were redundant with the documentation already in the repository, and model-generated files helped only where that documentation had been removed (there they gained 2.7% and also beat developer-written ones). Instructions in the files were followed well. This limits rule 1: the file earns its place by what it contains, and that is instructions the repository does not already give (rule 14)."
  - title: "Claude Code changelog — v2.1.277"
    url: https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md
    note: "AGENTS.md support: in a project with no CLAUDE.md, Claude Code reads AGENTS.md instead (v2.1.277); v2.1.281 extended it to Bedrock, Vertex, Foundry, gateways and telemetry-off sessions; the When to apply section states the reading rule"
  - title: "Closing the Agentic Loop — Kent C. Dodds (AI Engineer Code Summit, 2026)"
    url: https://www.youtube.com/watch?v=Zo4hSRXD1Ww
    note: "Shows a static check that fails the build when the file passes 21 lines (about 30:11 to 31:17) and a short file — what the project is, how to verify locally, then a map to the documents to look at; behind rules 6, 11 and 12. Rule 13 is this corpus's own rule, not from the talk."
---
## Rules

1. **MUST** put an `AGENTS.md` at the repository root of any repo that coding agents work in. It is the tool-neutral instruction file; keep tool-specific files thin (see [BP-0017](/agent-engineering/instructions-prompting/one-source-of-truth-for-agent-instructions/)).
2. **MUST** make the exact commands to build, test, lint and run the project reachable in one hop: as code blocks an agent can copy and run, either in this file or in the single document that the router names (rule 12). Agents will run listed test commands and try to fix failures, so list only commands that work.
3. **MUST** state the boundaries: what agents must not change (generated files, vendored code, migrations, secrets), and which actions need a human (deploys, releases, data changes).
4. **MUST** write instructions that can be checked ("Run `bun test` before committing"), not aspirations ("Write good tests").
5. **MUST NOT** put secrets, credentials, internal hostnames or personal data in it. It is committed and read by every tool and contributor.
6. **SHOULD** keep it short, with the target chosen from the file's shape: a router of pointers, measured in tens of lines, or a brief of commands, conventions and boundaries, up to about 200 lines. Either way the cap is a project number, link to longer docs instead of copying them, and remember that every line is loaded into every session.
7. **SHOULD** use these sections, in this order, leaving out any that do not apply: project overview, setup and commands, code style and conventions, testing, security and boundaries, commit and pull-request rules.
8. **SHOULD**, in a monorepo, add an `AGENTS.md` in each subproject for what differs there. Agents use the nearest file in the directory tree, so do not repeat the root file.
9. **SHOULD** update it in the same change that alters a command, convention or boundary, and review it when agents repeatedly make the same mistake.
10. **MAY** cite practices from this site by ID (for example "follow BP-0001@1.0.0 for CLI output") instead of restating them.
11. **MUST** enforce the size limit with a static check that a pull request cannot raise or remove for itself, so the limit is a control rather than a reviewer noticing the growth.
12. **MUST** keep the file a router: each line either states something the agent needs immediately or points at the one document to read next, so no instruction is explained twice.
13. **SHOULD** remove a line when a model update or a deterministic check makes it unnecessary, so the file shrinks as agent capability grows.
14. **SHOULD** leave out what the agent can find by reading the repository, including directory and architecture overviews, and keep the project overview section of rule 7 to a line or two. Have a person write or edit the file; do not commit one generated by a model that no person reviewed.

## When to apply

Every repository that Claude Code, Codex, Copilot, Cursor, Gemini CLI, Jules, Amp or similar agents touch. The format is plain Markdown with no required fields; it is supported by most coding agents and stewarded by the Agentic AI Foundation under the Linux Foundation.

In Claude Code, `AGENTS.md` is read by default only when the working directory and the directories above it hold no `CLAUDE.md` or `CLAUDE.local.md`, and direct reading needs Claude Code v2.1.277 or later. Otherwise import the file: a `CLAUDE.md` that starts with `@AGENTS.md` ([BP-0017](/agent-engineering/instructions-prompting/one-source-of-truth-for-agent-instructions/) rule 4).

## Procedure

1. Start from what a new teammate would need on day one, minus what the README already says for humans and what the agent can find by reading the repository.
2. Run every command you list, from a clean checkout, before committing the file.
3. Write the boundaries section from real incidents and near misses.
4. Ask an agent to do a small task using only the file; fix whatever it had to guess.
5. Add the size check to CI, with the limit written as a number a reader can see, running from the default branch so a pull request cannot edit its own limit.
6. Review the file on a cadence against what the model now handles unaided, and delete what is no longer needed.

## Examples

```markdown
# AGENTS.md

## Project
Go CLI for electronics inventory. Single binary; no external services.
Architecture and layout: `docs/architecture.md` — not restated here.

## Commands
- Build: `make build`
- Test: `make test` (must pass before every commit)
- Lint: `make lint`

## Conventions
- Every command supports `--json` (BP-0001@1.0.0).
- Errors wrap with `fmt.Errorf("…: %w", err)`.

## Boundaries
- Do not edit `internal/gen/` (generated by `make gen`).
- Never commit `.env` or anything under `secrets/`.
- Releases and tags are done by a human.

## Pull requests
- One logical change per PR; title in imperative mood; link the issue.
```

## Anti-patterns

- A copy of the README, or a wall of architecture prose agents must read before the first command.
- Commands that no longer work, so agents "fix" a build that was never broken.
- Vague rules ("be careful with the database").
- Separate, diverging instruction files per tool.
- A file that grew into an explanation of everything, because nothing was ever removed from it.
- A directory or architecture overview the agent can rebuild by listing the repository; it adds cost and no benefit.
- A file a model generated and no person reviewed, committed as-is.
- A size limit that exists only in this practice and not in a check, so it is passed by the first busy week.

## Checklist

- [ ] Root `AGENTS.md` exists; subproject files only where something differs
- [ ] Every listed command runs from a clean checkout
- [ ] Boundaries and human-only actions stated
- [ ] No secrets or internal details
- [ ] Under about 200 lines; links instead of copies
- [ ] The size limit is enforced by a check a pull request cannot raise or remove for itself
- [ ] The file routes to the one document to read next rather than explaining a topic twice
- [ ] Nothing the agent can find by reading the repository: no directory or architecture overview, and the project overview is a line or two
- [ ] A person wrote or edited the file
- [ ] Lines that agent capability no longer needs have been removed

