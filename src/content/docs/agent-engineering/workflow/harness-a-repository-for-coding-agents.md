---
title: Harness a repository for coding agents
description: Assemble the repository harness in build order — instruction file, finish gate and block first, later members only when a recorded failure calls for them.
id: BP-0195
domain: D.AGT.WF
type: blueprint
roles: [orchestrator, implementer, reviewer]
stage: [plan, build, verify, operate]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5, R6]
updated: 2027-01-01
reviewed: 2027-01-01
review_by: 2027-07-01
related: [BP-0193]
sources:
  - title: "Soheib Kiani — Harness Engineering Full Course: Build Better AI Systems (video)"
    url: https://www.youtube.com/watch?v=jrsFtdbfPbc
    note: >-
      Source of the four control strengths (tell, show, check, block); quick checks after every
      edit with the slow checks at the end; the tests and the generated folder on the blocked
      list; scripts before the reviewer; and switching parts off one at a time when the model
      changes. The video's own selection rule — use the weakest one that really holds — is
      narrowed here to what can decide the mistake, because BP-0103 rule 3 and BP-0105 rule 3 own
      strength selection for their scopes; the video's rule is not repeated as a rule here. Both
      videos are by the same author and are not independent evidence; the studies they quote were
      not checked and are not repeated as fact. Rules 3 and 4's links to other members (BP-0193
      rule 4, BP-0038 rule 6, BP-0161 rule 2) are this page's extension; the videos do not tie
      the phases to member practices.
  - title: "Soheib Kiani — How I Build AI Agents (A Complete Architecture Guide, video)"
    url: https://www.youtube.com/watch?v=vTxnp2LThPs
    note: >-
      Cited only for what this page uses from it: sorting actions by whether they can be undone,
      which rules 1 and 2 use to place a block before an action.
composes:
  - slot: Bootstrap
    members:
      - { id: BP-0186, phase: 1, need: optional, why: "One-time setup for a new repository. It keeps its checklist type." }
  - slot: Tell and show
    members:
      - { id: BP-0015, phase: 1, need: required, why: "A short instruction file tells the agent the basic rules." }
      - { id: BP-0017, phase: 2, need: optional, why: "Keeps one source of truth when instruction files multiply." }
      - { id: BP-0018, phase: 2, need: optional, why: "Packages a repeated procedure as a skill." }
      - { id: BP-0108, phase: 2, need: optional, why: "Nudges the agent when a rule applies instead of loading all rules." }
  - slot: Context and tools
    members:
      - { id: BP-0011, phase: 3, need: optional, why: "Keeps working memory small and current for long tasks." }
      - { id: BP-0055, phase: 3, need: optional, why: "Uses a small script for narrow, repeated tool calls." }
      - { id: BP-0171, phase: 3, need: optional, why: "Gives a small core tool set and discloses more tools later." }
  - slot: Check
    members:
      - { id: BP-0161, phase: 1, need: required, why: "The controller decides done, not the agent." }
      - { id: BP-0164, phase: 1, need: required, why: "The agent runs the same check as the gate." }
      - { id: BP-0020, phase: 2, need: optional, why: "Adds hooks that are fast, deterministic and fail safe." }
      - { id: BP-0038, phase: 2, need: optional, why: "Stops the agent weakening tests to get a pass." }
      - { id: BP-0059, phase: 2, need: optional, why: "Requires proof, not claims, before the work counts as done." }
      - { id: BP-0105, phase: 2, need: optional, why: "Enforces invariants in the compiler and CI, not in review." }
      - { id: BP-0162, phase: 2, need: optional, why: "Stops a refinement loop when the output stops changing." }
  - slot: Block
    members:
      - { id: BP-0021, phase: 1, need: required, why: "Blocks what cannot be undone before the action runs." }
      - { id: BP-0032, phase: 2, need: optional, why: "Gives the agent least-privilege, short-lived access." }
      - { id: BP-0176, phase: 2, need: optional, why: "Gives each action a kind and one allow, ask or refuse verdict." }
      - { id: BP-0178, phase: 2, need: optional, why: "Reads a shell command the way the shell reads it before allowing it." }
  - slot: Long work
    members:
      - { id: BP-0097, phase: 3, need: optional, why: "Carries one definition of done from work item to delivery." }
      - { id: BP-0168, phase: 3, need: optional, why: "Writes a handoff note at every turn boundary." }
  - slot: Review
    members:
      - { id: BP-0036, phase: 3, need: optional, why: "Reviews agent-written changes before they merge." }
      - { id: BP-0194, phase: 4, need: optional, why: "Shows whether the reviewer can be trusted." }
  - slot: Improve
    members:
      - { id: BP-0103, phase: 4, need: optional, why: "Amends the environment when the same failure repeats." }
      - { id: BP-0173, phase: 4, need: optional, why: "Keeps a pitfalls log of mistakes and the rules that prevent them." }
---

This blueprint assembles the practices a repository needs before an agent works in it, in the order they earn their place. The catalogue holds the parts — instructions, hooks, gates, blocks, review — but not which to use first, which are load-bearing and which are decoration.

**Scope.** You use a vendor's agent (Claude Code, Codex, Cursor and the like) and you control what lives in the repository: the files the agent reads, the hooks, the permission rules and CI. You do not build the agent loop itself; that is a different blueprint and comes later. The harness here is everything around the model that the repository can hold.

The failure this prevents has two shapes. A team copies a complete harness from a talk — skills, memory, permission kinds, reviewer calibration — and cannot say which part earns its keep; every run pays the cost of all of them. Or a team writes an instruction file and stops there, and the same mistake returns in the next session because a sentence cannot enforce anything. The six rules below hold between the members; each member's own page owns its details.

## Rules

1. **MUST** have phase 1 complete before adding any later member. Add a later member only when a recorded repeat failure calls for it ([BP-0103](/agent-engineering/workflow/amend-the-agent-environment-when-the-same-failure-repeats/) rule 1), or before the agent is first given an action that cannot be undone.
2. **MUST** choose the form of each control by what can decide the mistake: a deterministic check when a script can decide it ([BP-0103](/agent-engineering/workflow/amend-the-agent-environment-when-the-same-failure-repeats/) rule 3, [BP-0105](/software-engineering/code-quality-comments/enforce-codebase-invariants-in-the-compiler-and-ci-not-in/) rule 3), a block before the action when the mistake cannot be undone ([BP-0021](/agent-engineering/tool-use/use-hooks-for-deterministic-control/)), and an instruction or a reviewer only for what no script can decide — the end of the ladder [BP-0103](/agent-engineering/workflow/amend-the-agent-environment-when-the-same-failure-repeats/) rule 3 already states: only when no deterministic control fits.
3. **MUST** treat what the gate runs as protected from phase 1: the existing test files, the check scripts and the check configuration behind [BP-0161](/agent-engineering/workflow/decide-done-with-a-controller-run-acceptance-predicate/) and [BP-0164](/agent-engineering/tool-use/give-the-agent-the-same-check-the-gate-runs/) are protected paths under [BP-0021](/agent-engineering/tool-use/use-hooks-for-deterministic-control/) rules 12 to 16 — the same protection [BP-0193](/agent-engineering/workflow/let-an-allowed-moves-table-decide-the-agent-s-next-state/) rule 4 gives a run's own checks. A new test file passes. Changing, renaming or deleting an existing test follows [BP-0038](/software-engineering/testing/keep-tests-honest/) rule 6. Changing a check script or its configuration needs the code owner ([BP-0021](/agent-engineering/tool-use/use-hooks-for-deterministic-control/) rule 14).
4. **MUST** run fast checks after each edit and the full gate before finish. A fast check is feedback: it never counts towards done, because done is the controller's predicate over the gate's own checks ([BP-0161](/agent-engineering/workflow/decide-done-with-a-controller-run-acceptance-predicate/) rule 1), and it never replaces the self-check, because [BP-0164](/agent-engineering/tool-use/give-the-agent-the-same-check-the-gate-runs/) rule 2 forbids a faster approximation of the gate as the self-check.
5. **MUST** run the deterministic checks before a model reviewer, and give the reviewer only what those checks cannot decide ([BP-0036](/software-engineering/version-control-review/review-agent-written-changes/) owns the review; its rule 3 has the reviewer run or confirm the checks rather than trust reported results).
6. **MUST** re-test the harness when the model changes: switch off one part at a time, run the failing cases on record and a sample of earlier runs ([BP-0103](/agent-engineering/workflow/amend-the-agent-environment-when-the-same-failure-repeats/) rule 4), and retire a part that makes no difference — removal when the model no longer needs a rule is [BP-0103](/agent-engineering/workflow/amend-the-agent-environment-when-the-same-failure-repeats/) rule 6, and the recurrence measurement it needs is its rule 7. Keep a block or a phase 1 part unless its owner agrees to remove it. Recording why and when each part was added, and who owns it, stays with [BP-0103](/agent-engineering/workflow/amend-the-agent-environment-when-the-same-failure-repeats/) and [BP-0173](/agent-engineering/workflow/keep-a-pitfalls-log-of-mistakes-and-the-rules-that-prevent/).

## When to apply

A repository where a vendor's agent does real work, from a solo project to a team, at the moment you first let the agent touch it — and again each time you are tempted to add a part. The members table above is the whole inventory; this page adds no parts of its own. Phase 1 is the four required members: a short instruction file, the controller that decides done, the agent-runs-the-gate's-own-check tool, and the block on what cannot be undone. Everything else waits for evidence.

If the repository is new, run the *Bootstrap* member's checklist first; it stands alone and keeps its own type.

## Procedure

1. **Decide the finish gate before anything else** (phase 1): the controller's acceptance predicate in CI, and the same check exposed to the agent as its self-check. A harness with no gate cannot tell you whether any other part works.
2. **Write the short instruction file** (phase 1): only the lines the agent cannot find out from the code, plus the exact commands. Link, do not paste.
3. **Block what cannot be undone** (phase 1): the default branch, secrets, generated files — each path-based block with its result check, and the gate's own tests on the protected-path list from day one.
4. **Add later members only on evidence** (rule 1): a recorded repeat failure names the slot; the failure's own nature names the form (rule 2). A new capability that cannot be undone — publishing, spending, sending — must arrive after phase 1 is complete, with its own block.
5. **Order every finish**: fast checks per edit, the full gate before done, the reviewer after the checks, and only what the checks cannot decide reaches the reviewer.
6. **Re-test on every model change** (rule 6): one part off at a time, tasks re-run, the pitfalls log and the recurrence count deciding what stays.

## Examples

### Phase 1 on a small repository

`streaks` is a two-person side project: a Go command that reads a CSV of daily reading minutes and prints the current reading streak — `main.go`, `streak.go`, `streak_test.go`, and a `USAGE.md` written by `scripts/gen-usage.sh`. The team lets an agent work on it. Day one:

- **The gate, built from commands that fail when they should.** One script, `scripts/gate.sh`, runs four commands; CI calls it on every pull request. Before trusting it, the team planted each bad case and recorded the exit codes (all verified on a scratch copy of the project):

  | Gate command | Clean tree | Planted bad case |
  | --- | --- | --- |
  | `go build ./...` | exits 0 | exits 1 on a syntax error |
  | `go vet ./...` | exits 0 | exits 1 on a `printf` verb mismatch |
  | `[ -z "$(gofmt -l .)" ]` | exits 0 | exits 1 when a file needs formatting |
  | `go test ./...` | exits 0 | exits 1 on a failing assertion |

  Two near-misses were rejected by the same test, not by judgement. Bare `gofmt -l .` exits 0 even while it prints the files that need formatting, so a gate built on it cannot fail — the list has to feed a test. And `go vet main.go` — one file of a two-file package — fails on perfectly good code (`undefined: readRows`), because `go vet` compiles only the named files, so a symbol defined in a sibling file looks missing; the gate vets packages (`./...`), never single files.

- **The agent runs the same gate.** The Stop hook calls the same `scripts/gate.sh`, so the agent can ask the gate before it claims done ([BP-0164](/agent-engineering/tool-use/give-the-agent-the-same-check-the-gate-runs/) rule 1) and is refused a finish while it fails. The acceptance decision is the CI job's predicate, not the agent's run of it ([BP-0161](/agent-engineering/workflow/decide-done-with-a-controller-run-acceptance-predicate/) rule 1).
- **Fast checks between edits.** After each edit the agent runs the two quick commands on the package it touched — `gofmt -l` and `go vet` — as feedback only (rule 4): a green fast check is not done, and it is not the self-check either; the controller's predicate over the final commit decides.
- **The path check, on both surfaces.** Before the agent finishes, the hook looks for any change to a protected path — `USAGE.md`, `scripts/`, `.github/workflows/`, and the existing `streak_test.go` — committed or not, untracked included:

  ```sh
  git diff --name-only "$(git merge-base origin/main HEAD)" -- USAGE.md scripts .github/workflows streak_test.go
  git status --porcelain -- USAGE.md scripts .github/workflows streak_test.go
  ```

  Either command printing a line fails the check (verified: editing `USAGE.md` and committing a change to the generator both exit non-zero through the `[ -z "$(...)" ]` wrapper). The test file is named, not globbed: a new test file (`csv_test.go`) is not on the list, so it passes (rule 3); changing, renaming or deleting `streak_test.go` is on it, and follows [BP-0038](/software-engineering/testing/keep-tests-honest/) rule 6. In CI the same comparison runs against the target branch:

  ```sh
  [ -z "$(git diff --name-only origin/main...HEAD -- USAGE.md scripts .github/workflows streak_test.go)" ]
  ```

  The CI check decides, and it takes its script, path list and baseline from the target branch, never from the pull request ([BP-0021](/agent-engineering/tool-use/use-hooks-for-deterministic-control/) rules 12 and 13), so a pull request cannot weaken the gate that judges it. For the generated file, CI reruns the generator and compares (`scripts/gen-usage.sh && git diff --quiet -- USAGE.md`): a hand edit the generator reproduces is a match, which passes and needs no approval, and a `USAGE.md` the generator would not write — an edit of generated text, or a change to the generator itself — fails and needs the code owner ([BP-0021](/agent-engineering/tool-use/use-hooks-for-deterministic-control/) rule 14).
- **The instruction file: what no script can decide, plus the commands.** A short file. Three decisions a script cannot check: a day counts towards the streak in the reader's local timezone, never shifted to UTC; the CSV's date column is authoritative, row order is not; `USAGE.md` is generated, so the generator script is the thing to edit. One boundary, explained: the webhook token lives in the environment file, the agent never reads it, and the deny rule — not this sentence — enforces that. Plus the exact commands (gate, build, run). Formatting, vet findings, tests and the generated file are all script-decidable, so they live in the gate and not in this file (rule 2).
- **The block.** Deny rules refuse force-push and branch deletion on the default branch, and refuse reads of the environment file that holds the webhook token. The write-block on `USAGE.md` is the path block above, with its result check.
- **Nothing else on day one** (rule 1): no skills, no context files, no permission kinds, no reviewer calibration. Review is a person reading the diff once CI is green, with little left to find that the gate has not already decided (rule 5).

Two months on:

- **A repeat failure earns one member.** Three times the agent hand-edits `USAGE.md`; three times the path check refuses the finish and stops with a report to the team ([BP-0021](/agent-engineering/tool-use/use-hooks-for-deterministic-control/) rule 16), because the agent cannot restore the path itself. Three recorded reports of the same path is a repeat failure ([BP-0103](/agent-engineering/workflow/amend-the-agent-environment-when-the-same-failure-repeats/) rule 1). The cheapest fix that holds is not another check — the check already decides — but naming the right way at the moment of refusal: the block's message now says "USAGE.md is generated; edit scripts/gen-usage.sh and run it." That is the [BP-0108](/agent-engineering/tool-use/nudge-the-agent-at-the-moment-a-rule-applies/) member, phase 2, in the Tell-and-show slot: the nudge arrives when the rule applies instead of sitting in the instruction file (rule 2).
- **A model change retires a member.** Earlier, after two long refactors ended with the agent re-reading files it had already read, the team had added the working-memory member ([BP-0011](/agent-engineering/context-memory/manage-short-term-memory/), phase 3) for that recorded repeat failure. When they move to the next model, they switch the working file off for two weeks and re-run the three recorded refactor failures and ten earlier tasks ([BP-0103](/agent-engineering/workflow/amend-the-agent-environment-when-the-same-failure-repeats/) rule 4). The new model holds the thread without it, so the member is retired, and the pitfalls log records the decision ([BP-0173](/agent-engineering/workflow/keep-a-pitfalls-log-of-mistakes-and-the-rules-that-prevent/)).

Every part added since day one has a refusal, a failure or a re-run behind it.

## Anti-patterns

- **The whole harness up front.** Skills, memory hygiene, permission kinds and reviewer calibration installed before the first repeat failure exists. No part can be shown to work; removing any of them later is guesswork.
- **The instruction file as the only control.** A sentence is context, not enforcement; when the same mistake survives the sentence twice, rule 2 moves the fix into a check or a block.
- **The agent edits the gate's tests to finish.** Rule 3 sends that edit to the owner, because a weakened test proves nothing about the code.
- **A green fast check read as done.** The fast check is feedback on the last edit; done is the controller's predicate after the last change.
- **The reviewer rerunning the scripts.** A reviewer spent re-finding what CI already decided is budget taken from the judgement only the reviewer can do.
- **Parts that outlive the model.** A control the previous model needed, still loaded and still costing context, never re-tested against the model that replaced it.

## Checklist

- [ ] Phase 1 is complete — instruction file, controller decides done, agent runs the gate's own check, block on what cannot be undone — before any later member is added.
- [ ] Every later member was called for by a recorded repeat failure, or by the first action that cannot be undone.
- [ ] Each control's form matches what can decide the mistake: script, block, instruction or reviewer.
- [ ] The gate's tests, check scripts and check configuration are protected paths; new tests are allowed, changed tests go to the owner.
- [ ] Fast checks run after each edit and never count as done; the full gate runs before finish.
- [ ] Deterministic checks run before the reviewer, and the reviewer sees only what they cannot decide.
- [ ] The harness was re-tested at the last model change, one part at a time, and each retired part is recorded.
