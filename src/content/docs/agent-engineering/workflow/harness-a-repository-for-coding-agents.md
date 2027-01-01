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
  - title: "Soheib Kiani — Harness Engineering (Full Course, video)"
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
      Cited only for what this page uses from it: sorting tools into read, can undo and cannot
      undo, and moving tools down that scale; and the build order — control and one real check
      first, more agents last.
composes:
  - slot: Bootstrap
    members:
      - { id: BP-0186, phase: 1, need: optional, why: "One-time setup for a new repository. It keeps its `checklist` type." }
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

The failure this prevents has two shapes. A team copies a complete harness from a talk — skills, memory, permission kinds, reviewer calibration — and cannot say which part is doing work; the harness slows every run and holds the model back. Or a team writes an instruction file and stops there, and the same mistake returns in the next session because a sentence cannot enforce anything. The six rules below hold between the members; each member's own page owns its details.

## Rules

1. **MUST** have phase 1 complete before adding any later member. Add a later member only when a recorded repeat failure calls for it ([BP-0103](/agent-engineering/workflow/amend-the-agent-environment-when-the-same-failure-repeats/) rule 1), or before the agent is first given an action that cannot be undone.
2. **MUST** choose the form of each control by what can decide the mistake: a deterministic check when a script can decide it ([BP-0103](/agent-engineering/workflow/amend-the-agent-environment-when-the-same-failure-repeats/) rule 3, [BP-0105](/software-engineering/code-quality-comments/enforce-codebase-invariants-in-the-compiler-and-ci-not-in/) rule 3), a block before the action when the mistake cannot be undone ([BP-0021](/agent-engineering/tool-use/use-hooks-for-deterministic-control/)), and an instruction or a reviewer only for what no script can decide — the end of the ladder [BP-0103](/agent-engineering/workflow/amend-the-agent-environment-when-the-same-failure-repeats/) rule 3 already states: only when no deterministic control fits.
3. **MUST** treat what the gate runs as protected from phase 1: the tests, the check scripts and the check configuration behind [BP-0161](/agent-engineering/workflow/decide-done-with-a-controller-run-acceptance-predicate/) and [BP-0164](/agent-engineering/tool-use/give-the-agent-the-same-check-the-gate-runs/) are protected paths under [BP-0021](/agent-engineering/tool-use/use-hooks-for-deterministic-control/) rules 12 to 16 — the same protection [BP-0193](/agent-engineering/workflow/let-an-allowed-moves-table-decide-the-agent-s-next-state/) rule 4 gives a run's own checks. The agent may add tests. Changing an existing one follows [BP-0038](/software-engineering/testing/keep-tests-honest/) rule 6.
4. **MUST** run fast checks after each edit and the full gate before finish. A fast check is feedback: it never counts towards done — [BP-0161](/agent-engineering/workflow/decide-done-with-a-controller-run-acceptance-predicate/) rule 2 accepts only results produced after the agent's last change — and it never replaces the self-check, because [BP-0164](/agent-engineering/tool-use/give-the-agent-the-same-check-the-gate-runs/) rule 2 forbids a faster approximation of the gate as the self-check.
5. **MUST** run the deterministic checks before a model reviewer, and give the reviewer only what those checks cannot decide ([BP-0036](/software-engineering/version-control-review/review-agent-written-changes/) owns the review; its rule 3 has the reviewer run or confirm the checks rather than trust reported results).
6. **MUST** re-test the harness when the model changes: switch off one part at a time, run the tasks again, and retire a part that makes no difference — removal when the model no longer needs a rule is [BP-0103](/agent-engineering/workflow/amend-the-agent-environment-when-the-same-failure-repeats/) rule 6, and the recurrence measurement it needs is its rule 7. Keep a block unless its owner agrees to remove it. Recording why and when each part was added, and who owns it, stays with [BP-0103](/agent-engineering/workflow/amend-the-agent-environment-when-the-same-failure-repeats/) and [BP-0173](/agent-engineering/workflow/keep-a-pitfalls-log-of-mistakes-and-the-rules-that-prevent/).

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

A two-person team has a small Go service — four files that total an order, and `go test ./...` green most days. They let an agent work on it. One afternoon, following all six rules:

- **Gate first.** A CI job on every pull request runs `gofmt -l`, `go vet` and `go test ./...`, and nothing else. The job's pass is the acceptance decision; the agent's message that it is done is not ([BP-0161](/agent-engineering/workflow/decide-done-with-a-controller-run-acceptance-predicate/)). The same command is wired as the agent's Stop hook, so the agent can run the gate's own check before it claims done ([BP-0164](/agent-engineering/tool-use/give-the-agent-the-same-check-the-gate-runs/)) and is refused a finish while it fails.
- **Instruction file, ten lines.** Four rules nobody could guess from the code: money is whole cents; `api/generated/` is written by `make schema` — change `schema/`, never the output; the API layer never imports the store directly; the store's schema tests are the contract. Plus the exact test command, so no session wastes a minute guessing it.
- **The block.** Deny force-push and deletion of the default branch; write-deny `api/generated/`. The block on the generated folder is a path block, so it gets its result check in CI: the pull request diff must not touch the generated folder, and if it does, the generator is re-run and compared. **Protecting the gate's own tests (rule 3):** the test files, the CI workflow and the Stop hook script are on the same protected-path list from this first day. The agent may add a test. The pull request that changes an existing test is flagged, and the owner applies [BP-0038](/software-engineering/testing/keep-tests-honest/) rule 6: the change is explained and approved, or refused.
- **Fast checks (rule 4).** A post-edit hook runs `gofmt -l` and `go vet` on the changed file — two seconds, immediate feedback, and nothing more: the green fast check is not done; only the CI predicate on the final commit is.
- **Nothing else.** No skills, no context trimming, no permission kinds, no reviewer calibration (rule 1). Review is a person reading the diff after CI is green, and — that day — there is almost nothing for a reviewer to find that the gate has not already decided (rule 5).
- **Six weeks later.** The agent twice hand-edits `api/generated/` and is twice caught by the result check; the second occurrence is a recorded repeat failure, so the team adds one line to the instruction file naming the right path (`schema/`) — a *tell* fix for a failure the *block* kept catching. When the model they run is replaced, they switch the post-edit hook off for a week: nothing regresses, `go vet` already covers it, so the hook stays off (rule 6) and the pitfalls log records the decision.

Phase 1 cost one afternoon. Every later part now has a place to prove itself.

## Anti-patterns

- **The whole harness in one afternoon.** Skills, memory hygiene, permission kinds and reviewer calibration installed before the first repeat failure exists. No part can be shown to work; removing any of them later is guesswork.
- **The instruction file as the only control.** A sentence is context, not enforcement; the same correction typed twice belongs in the harness, in the form rule 2 chooses.
- **The agent edits the gate's tests to finish.** The fastest way to a green test is changing the test; the protected-path list exists so that path leads to the owner, not to a merge.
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
