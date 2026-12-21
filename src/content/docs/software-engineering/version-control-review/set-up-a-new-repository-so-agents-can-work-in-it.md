---
title: Set up a new repository so agents can work in it
description: "Bootstrap a new repository so agents can work in it: instruction file, default-branch ruleset, agent identity, least-privilege CI, templates, catalogue and gates before the first pull request."
id: BP-0186
domain: D.SWE.VCS
type: checklist
roles: [implementer]
stage: [plan, build]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13]
updated: 2026-12-21
reviewed: 2026-12-21
review_by: 2027-06-21
related: [BP-0015, BP-0078, BP-0075, BP-0032, BP-0034, BP-0153, BP-0152, BP-0125, BP-0044, BP-0038]
superseded_by: null
sources:
  - title: GitHub Docs — About rulesets
    url: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets
    note: the branch ruleset controls rule R2 requires
  - title: GitHub Docs — Managing the automatic deletion of branches
    url: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-the-automatic-deletion-of-branches
    note: the head-branch auto-delete setting in rule R2
  - title: GitHub Docs — Security hardening for GitHub Actions
    url: https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions
    note: least-privilege workflow tokens and action pinning behind rules R5 and R6
  - title: GitHub Security Lab — Preventing pwn requests
    url: https://securitylab.github.com/research/github-actions-preventing-pwn-requests/
    note: why pull_request_target is refused in rule R6
  - title: GitHub Docs — About code owners
    url: https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners
    note: the CODEOWNERS mechanism rule R7 requires, and the approval it requests before a ruleset enforces it
  - title: GitHub Docs — About secret scanning
    url: https://docs.github.com/en/code-security/secret-scanning/about-secret-scanning
    note: secret scanning armed in rule R11
  - title: GitHub Docs — About authentication with a GitHub App
    url: https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/about-authentication-with-a-github-app
    note: scoped agent identity behind rule R3
  - title: Choose a license
    url: https://choosealicense.com/
    note: licence choice in rule R4
---

## Rules

### Instruction file and repository settings

1. **MUST** commit an `AGENTS.md` at the repository root among the repository's first commits, written to the [BP-0015](/agent-engineering/instructions-prompting/write-an-agents-md/) rules: exact build, test, lint and run commands, the boundaries, and instructions a machine can check.
2. **MUST** create the default-branch ruleset before the first change merges: require a pull request, require the status checks, require code-owner approval for pull requests that modify files with a designated code owner, block force pushes and deletion, keep the bypass list empty or limited to named people, and turn on automatic deletion of merged head branches — the enforcement [BP-0078](/software-engineering/version-control-review/agents-never-push-to-main/) rule 11 names. A `CODEOWNERS` file alone requests review; the ruleset's code-owner-review requirement is what makes the approval mandatory.
3. **MUST** give every agent that works in the repository its own identity — a GitHub App or bot account — with credentials scoped to that repository and to pushing branches, never a personal or administrator token ([BP-0032](/security-safety/least-privilege-secrets/give-agents-least-privilege/), [BP-0078](/software-engineering/version-control-review/agents-never-push-to-main/) rule 12).
4. **MUST** choose and record the licence and the repository visibility (public or private) before the first push, and commit a README with a one-paragraph statement of what the project is.

### CI, templates and the catalogue

5. **MUST** write every workflow file with top-level `permissions: {}` and grant each job only what it needs, and pin every third-party action to a full commit SHA, before the workflow's first run ([BP-0075](/security-safety/supply-chain/keep-repositories-safe-for-agents/) rules 4 and 8).
6. **MUST NOT** add a workflow that uses `pull_request_target` or `workflow_run` to check out or run code from a pull request ([BP-0075](/security-safety/supply-chain/keep-repositories-safe-for-agents/) rule 6).
7. **MUST** add a `CODEOWNERS` file that requires review for agent instruction files (`AGENTS.md`, `CLAUDE.md`, skills, hooks, MCP and settings files), CI workflows and the primitives catalogue before the first pull request ([BP-0075](/security-safety/supply-chain/keep-repositories-safe-for-agents/) rule 12).
8. **MUST** add one pull request template written as a rubric — intent first, reversibility, cleanup, verification recorded as command and result — with a check that fails when a required section is empty ([BP-0153](/software-engineering/version-control-review/make-the-pull-request-template-the-rubric-a-change-is/)).
9. **MUST** add the issue templates the contribution flow needs before opening the repository beyond the owner, so every change starts from an issue ([BP-0078](/software-engineering/version-control-review/agents-never-push-to-main/) rule 1).
10. **MUST** seed the primitives catalogue [BP-0152](/agent-engineering/context-memory/keep-a-primitives-catalogue-so-agents-reuse-what-exists/) rule 1 describes — one short catalogue of building blocks, each with an identifier, a one-line summary, its code roots and the decision records that shape it — and link it from the `AGENTS.md` and the pull request template before the first code pull request. The file format is a project choice; the catalogue's ongoing rules stay with BP-0152.

### Gates before the first merge

11. **MUST** arm secret scanning, dependency review and the project's test gate before the first pull request merges, with every dependency pinned in a lockfile ([BP-0044](/security-safety/supply-chain/vet-and-pin-agent-dependencies/) rules 3 and 8, [BP-0038](/software-engineering/testing/keep-tests-honest/)).
12. **MUST** wire the first publishing workflow with approval, merge and deploy as separate recorded gates, or publish nothing until one exists ([BP-0125](/software-engineering/release-engineering/keep-approval-merge-and-deploy-as-separate-gates/) rule 1).
13. **SHOULD** run workflow static analysis, secret scanning and dependency review from the default branch before the repository is shared beyond its owner, so the checks exist before the first outside pull request ([BP-0075](/security-safety/supply-chain/keep-repositories-safe-for-agents/) rule 10).

## When to apply

Repositories are usually created in a hurry and hardened later, so agents start work on an
unprotected default branch, in CI that runs with broad token permissions, with no `AGENTS.md`
and no review gates. Every one of those gaps is cheap to close at creation and expensive to
retrofit once changes have merged to an unprotected branch.

This practice is the bootstrap moment: the one ordered pass over repository settings,
instruction files and CI wiring that a new project makes before its first pull request. It
does not restate the practices that own each lane — [BP-0015](/agent-engineering/instructions-prompting/write-an-agents-md/)
owns the `AGENTS.md`, [BP-0078](/software-engineering/version-control-review/agents-never-push-to-main/)
owns the branch flow and the ruleset, [BP-0075](/security-safety/supply-chain/keep-repositories-safe-for-agents/)
owns the repository safety model, [BP-0152](/agent-engineering/context-memory/keep-a-primitives-catalogue-so-agents-reuse-what-exists/)
owns the primitives catalogue. It seeds each one at creation time.

Apply it at repository creation, before the first pull request opens. The rules are ordered: the
settings rules (R1–R4) come first because they cost nothing while the repository is empty,
the wiring rules (R5–R10) before the first workflow run, and the gate rules (R11–R13)
before the first merge. Retrofitting a repository that already has unprotected history is a
migration, not a bootstrap: apply the same rules, but treat the retrofit itself as a
reviewed change.

## Procedure

1. Create the repository. Choose the visibility and the licence first (R4); they decide
   what may ever be committed.
2. Commit in the first changes: the `README.md`, the `AGENTS.md` (R1), the issue templates
   (R9), the pull request template (R8), the `CODEOWNERS` file (R7) and the primitives
   catalogue seeded with the project's first building blocks (R10).
3. Create the default-branch ruleset: pull request required, status checks required,
   code-owner review required, force pushes and deletion blocked, head-branch auto-delete
   on (R2). Do this before any branch merges, including your own.
4. Register the agent identity: a GitHub App or bot account scoped to this repository
   (R3). Store its token in the secret manager, never in the repository.
5. Write the first workflows with `permissions: {}` at the top level, per-job grants and
   every third-party action pinned to a full commit SHA (R5). Refuse `pull_request_target`
   (R6).
6. Arm secret scanning, dependency review and the test gate (R11), and give the publishing
   workflow its separate approval, merge and deploy gates (R12) when the project publishes.
7. Before sharing the repository beyond the owner, run the workflow static analysis and
   the scans from the default branch (R13).

## Examples

A minimal first-commit set for a Bun/TypeScript service:

```text
README.md
AGENTS.md                     # commands, boundaries, checkable instructions (BP-0015)
LICENSE                       # chosen at bootstrap (R4)
.github/CODEOWNERS            # * @owner  plus agent-instruction and workflow paths (R7)
.github/ISSUE_TEMPLATE/       # bug, feature, and the flow's proposal forms (R9)
.github/pull_request_template.md   # intent, reversibility, cleanup, verification (R8)
.github/workflows/ci.yml      # permissions: {} at top level; actions pinned to SHAs (R5)
primitives.yaml               # or the project's chosen catalogue format (R10)
bun.lock                      # every dependency pinned (R11)
```

A workflow header that passes R5:

```yaml
permissions: {}
jobs:
  test:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
```

A primitives catalogue entry that passes R10 and BP-0152 rule 1:

```yaml
- id: PRIM-001
  summary: SQLite-backed session store with WAL and busy timeout.
  roots: [src/store]
  decisions: [docs/decisions/0007-sqlite-store.md]
```

## Anti-patterns

- **Create now, harden later.** The first week's changes merge to an unprotected branch
  with a broad token, and every later rule is a migration with history to preserve.
- **A personal token shared with agents.** The audit log then cannot tell the owner's
  changes from an agent's, and one leaked token is every repository the account can reach.
- **A CI token with `contents: write` "to keep it simple".** A compromised workflow then
  writes to the default branch; BP-0075 rule 4 exists because this default is how
  repositories get owned.
- **A catalogue deferred until the architecture settles.** By then agents have added
  second implementations of primitives that already existed, which is the exact failure
  BP-0152 prevents.
- **Templates with no empty-section gate.** The rubric becomes a form that authors skip;
  BP-0153 rule 8 makes the check the enforcement.

## Checklist

- [ ] `AGENTS.md` committed in the first commits (R1)
- [ ] Default-branch ruleset active: PR required, checks required, code-owner review required, force pushes and deletion blocked, bypass list empty or named, head branches auto-delete (R2)
- [ ] Agent identity is a scoped GitHub App or bot account (R3)
- [ ] Licence and visibility recorded, README committed (R4)
- [ ] Every workflow: `permissions: {}` top level, per-job grants, actions pinned to SHAs (R5)
- [ ] No `pull_request_target` or `workflow_run` on pull-request code (R6)
- [ ] `CODEOWNERS` covers instruction files, workflows and the catalogue (R7)
- [ ] Pull request template is a rubric with an empty-section gate (R8)
- [ ] Issue templates in place before the repository opens (R9)
- [ ] Primitives catalogue seeded and linked from `AGENTS.md` and the PR template (R10)
- [ ] Secret scanning, dependency review and the test gate armed before the first merge (R11)
- [ ] Publishing workflow has separate approval, merge and deploy gates (R12)
- [ ] Scans and static analysis run from the default branch before sharing (R13)
