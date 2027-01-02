---
title: Harness a repository for coding agents
description: Assemble the repository harness in build order — instruction file, finish gate and block first, later members only when a recorded failure calls for them.
id: BP-0195
domain: D.AGT.WF
type: blueprint
roles: [orchestrator, implementer, reviewer]
stage: [plan, build, verify, operate]
status: draft
version: 1.0.1
rule_ids: [R1, R2, R3, R4, R5, R6]
updated: 2027-01-02
reviewed: 2027-01-02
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
reviewed_members:
  BP-0011: 1.1.0
  BP-0015: 3.1.0
  BP-0017: 1.0.1
  BP-0018: 2.0.0
  BP-0020: 1.0.1
  BP-0021: 1.2.0
  BP-0032: 2.0.0
  BP-0036: 2.2.0
  BP-0038: 1.1.0
  BP-0055: 1.0.1
  BP-0059: 1.1.0
  BP-0097: 1.0.1
  BP-0103: 1.1.0
  BP-0105: 2.0.0
  BP-0108: 1.0.0
  BP-0161: 1.1.1
  BP-0162: 3.0.0
  BP-0164: 1.0.1
  BP-0168: 1.0.1
  BP-0171: 1.0.1
  BP-0173: 1.0.1
  BP-0176: 1.1.0
  BP-0178: 1.1.0
  BP-0186: 1.0.0
  BP-0194: 1.0.0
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

`streaks` is a two-person side project: a Go command that reads a CSV of daily reading minutes and prints the current reading streak — `main.go`, `streak.go`, `streak_test.go`, and a `USAGE.md` that `scripts/gen-usage.sh` assembles from the data files in `docs/usage.d/`. The generator reads data only; the match between the document and the program's flag help is a Go test in `streak_test.go`. To change `USAGE.md`, change the data files and run the script. The team lets an agent work on it. Day one:

- **Two legs, one on each side of the trust line.** The finish hook runs both scripts: `scripts/gate.sh` first, then `scripts/check-protected.sh` with `CANDIDATE=.` as an early warning — so the agent is never given a subset or a copy ([BP-0164](/agent-engineering/tool-use/give-the-agent-the-same-check-the-gate-runs/) rule 2), and a result check runs before the agent can call itself finished ([BP-0021](/agent-engineering/tool-use/use-hooks-for-deterministic-control/) rule 12). CI runs the same two scripts in two jobs. `gate.sh` executes the pull request's code, so it is feedback, never the decision on protected paths ([BP-0161](/agent-engineering/workflow/decide-done-with-a-controller-run-acceptance-predicate/) rule 1); the CI job that runs `check-protected.sh` decides. The fast leg:

  ```sh
  #!/bin/sh
  # The fast gate: the agent's finish hook and CI both run it, from the repository root.
  set -e
  go build -o /dev/null ./...
  go vet ./...
  [ -z "$(gofmt -l .)" ] || { echo "needs gofmt: $(gofmt -l .)"; exit 1; }
  go test ./...
  ```

  The decision leg is `scripts/check-protected.sh` — the path check and the generator check — which CI runs from the **trusted checkout of the default branch**, against the pull request's checkout as data. No pull request code runs inside that job, so a planted test can neither rewrite the check while it runs nor plant a `git` shim ahead of the real one. The job checks out the pull request's **head commit** — not GitHub's test merge commit — with full history, and the default branch beside it, shallow, with no credentials persisted in either checkout:

  ```yaml
  - uses: actions/checkout@…   # the head commit, explicitly; full history for the merge base
    with:
      ref: '${{ github.event.pull_request.head.sha }}'
      path: candidate
      fetch-depth: 0
      persist-credentials: false
  - uses: actions/checkout@…   # the default branch, shallow
    with:
      ref: '${{ github.event.repository.default_branch }}'
      path: trusted
      persist-credentials: false
  ```

  One limit, stated plainly: on `pull_request` the workflow **file** comes from the pull request's merge commit, not from the default branch — only `check-protected.sh` is protected by the trusted checkout. Workflow edits are defended by the branch rules instead: changes to `.github/workflows/` and `scripts/` need code-owner approval to merge ([BP-0186](/software-engineering/version-control-review/set-up-a-new-repository-so-agents-can-work-in-it/) rule 2's ruleset).

  A step in the job reads the approval: it queries the pull request's review list, keeps the code owner's latest decisive review, and exports `GATE_APPROVED_SHA` as that review's commit — empty when that review is not an approval, or its commit is not the exact head commit. The check step then runs from the **trusted working directory**, which is where the script's `git show` finds the default branch's generator:

  ```yaml
  - run: sh scripts/check-protected.sh
    working-directory: trusted
    env:
      CANDIDATE: '${{ github.workspace }}/candidate'
      GATE_APPROVED_SHA: '${{ steps.approval.outputs.sha }}'
  ```

  ```sh
  #!/bin/sh
  # scripts/check-protected.sh — CI runs this from the trusted checkout; CANDIDATE is data.
  # The finish hook runs the same script with CANDIDATE=. as an early warning.
  set -e
  TRUSTED_REF="${TRUSTED_REF:-origin/main}"
  CANDIDATE="${CANDIDATE:?path to the candidate checkout}"
  APPROVED="${GATE_APPROVED_SHA:-}"
  HEAD_SHA="$(git -C "$CANDIDATE" rev-parse HEAD)"

  # Path check: from the merge base through the working tree, untracked files included, renames
  # never folded. Each git command fails the script on its own, because a command substitution
  # keeps only the last command's status.
  mb="$(git -C "$CANDIDATE" merge-base "$TRUSTED_REF" HEAD 2>/dev/null)" || mb=""
  [ -n "$mb" ] || { echo "no merge base for $TRUSTED_REF and HEAD; failing rather than compare the wrong commits"; exit 1; }
  protected="scripts .github/workflows streak_test.go"
  changes="$(git -C "$CANDIDATE" diff --name-status --no-renames "$mb" -- $protected)" || exit 1
  untracked="$(git -C "$CANDIDATE" ls-files --others --exclude-standard -- $protected)" || exit 1
  if { [ -n "$changes" ] || [ -n "$untracked" ]; } && [ "$APPROVED" != "$HEAD_SHA" ]; then
    echo "protected path changed without code-owner approval:"
    [ -n "$changes" ] && echo "$changes"
    [ -n "$untracked" ] && echo "untracked: $(echo "$untracked" | tr '\n' ' ')"
    exit 1
  fi

  # Generator check: the trusted branch's generator over the candidate's data, in a temporary
  # directory. The generator reads data only — it never runs the project's code — and the
  # working tree is never touched, so nothing repairs what is checked.
  tmp="$(mktemp -d)"
  git show "$TRUSTED_REF:scripts/gen-usage.sh" > "$tmp/gen.sh"
  mkdir -p "$tmp/docs/usage.d"
  find "$CANDIDATE/docs/usage.d" -type f ! -type l -exec cp {} "$tmp/docs/usage.d/" \;
  ( cd "$tmp" && sh gen.sh )
  cmp -s "$tmp/USAGE.md" "$CANDIDATE/USAGE.md" || [ "$APPROVED" = "$HEAD_SHA" ] || {
    echo "USAGE.md is not what the generator produces from docs/usage.d/. Change the data files, then run scripts/gen-usage.sh"
    exit 1
  }
  echo "harness checks: ok"
  ```

- **Commands that fail when they should.** Before trusting the gate, the team planted each bad case and recorded the exit codes (all verified on a scratch copy of the project):

  | Gate command | Clean tree | Planted bad case |
  | --- | --- | --- |
  | `go build -o /dev/null ./...` | exits 0 | exits 1 on a syntax error |
  | `go vet ./...` | exits 0 | exits 1 on a `printf` verb mismatch |
  | `[ -z "$(gofmt -l .)" ]` | exits 0 | exits 1 when a file needs formatting |
  | `go test ./...` | exits 0 | exits 1 on a failing assertion |

  Two near-misses were rejected by the same test, not by judgement. Bare `gofmt -l .` exits 0 even while it prints the files that need formatting, so a gate built on it cannot fail — the list has to feed a test. And `go vet main.go` — one file of a two-file package — fails on perfectly good code (`undefined: readRows`), because `go vet` compiles only the named files, so a symbol defined in a sibling file looks missing; the gate vets packages (`./...`), never single files.

- **The path check.** The protected paths are `scripts/`, `.github/workflows/` and the existing `streak_test.go`, named — a new test file (`csv_test.go`) passes (rule 3); changing, renaming or deleting `streak_test.go` follows [BP-0038](/software-engineering/testing/keep-tests-honest/) rule 6, and a changed check script or check configuration — `gate.sh`, `check-protected.sh`, `gen-usage.sh`, the workflow — needs the code owner ([BP-0021](/agent-engineering/tool-use/use-hooks-for-deterministic-control/) rule 14). `USAGE.md` is not on the list: it is write-blocked for the edit tool, and the generator check is its result check. The comparison runs from the merge base **through the working tree, untracked files included** ([BP-0021](/agent-engineering/tool-use/use-hooks-for-deterministic-control/) rule 12), so the same script catches a committed change in CI and an uncommitted or untracked one under the finish hook; the CI checkout is clean, so there the two are the same thing. The diff runs with `--no-renames`, so a rename arrives as a delete and an add and both paths are checked: renaming `streak_test.go` away fires on the delete side, and renaming a file into `scripts/` fires on the add side. A missing merge base fails the check rather than comparing the wrong commits. `GATE_APPROVED_SHA` is the head commit named by the code owner's latest decisive approving review, set by the job from the review list; a new push changes the head, so the approval goes stale and the check fails again until the owner approves the new commit. CI runs the check again when a review is submitted, so an approval re-runs exactly what it approves.
- **The generator check.** `gen-usage.sh` assembles `USAGE.md` from the data files in `docs/usage.d/`; it reads data only and never runs the project's code, so the code under verification cannot supply the bytes the check compares. The check copies the candidate's data into a temporary directory, runs the **trusted branch's** generator there, and compares the result with the candidate's committed `USAGE.md` as data: the working tree is never touched, so a check cannot repair what it checks, and a data file the candidate deleted cannot survive as a stale copy. A `USAGE.md` the generator does not reproduce fails with no approval — and the owner's approval of the exact commit covers it, exactly as it covers any other protected change ([BP-0021](/agent-engineering/tool-use/use-hooks-for-deterministic-control/) rule 14). That is why, when a generator or data change is approved, the owner looks at the generated file the approval is about to let in. A change made the right way — data edited, script run, both committed — passes with no approval. The other half of the old single check, that the document still matches the program's flag help, is now a Go test (`TestUsageMatchesFlagHelp` in `streak_test.go` runs `go run . -h`), which belongs in the fast leg where pull request code is allowed to run.
- **What protects CI.** The deciding job executes only the default branch's `check-protected.sh`, over the candidate as data, with the runner's own `git` — no pull request code runs before or during it. The workflow file itself comes from the pull request's merge commit, which is why workflow edits are their own defended case: the branch rules make changes to `.github/workflows/` and `scripts/` need code-owner approval to merge ([BP-0186](/software-engineering/version-control-review/set-up-a-new-repository-so-agents-can-work-in-it/) rule 2's ruleset), whatever colour the checks show. A neutered workflow or a duplicate check name can show green; it cannot merge. The approval the gate reads is concrete: the job queries the review list, keeps the code owner's latest decisive review, and passes only when that review is an approval whose commit is the exact head commit.

- **Fast checks between edits.** After each edit the agent runs the two quick commands on the package it touched — `gofmt -l` and `go vet` — as feedback only (rule 4): a green fast check is not done, and it is not the self-check either; the controller's predicate over the final commit decides.
- **The instruction file: what no script can decide, plus the commands.** A short file. One thing only judgement can decide: an error message must tell the reader what to change, not only what went wrong — no test can hold that, so it lives here. One pointer: `USAGE.md` is generated — change the data files in `docs/usage.d/`, then run `scripts/gen-usage.sh`. One boundary, explained: the webhook token lives in the environment file, the agent never reads it, and the deny rule — not this sentence — enforces that. Plus the exact commands (gate, build, run). The row-order rule and the dates-as-written rule first lived in this file as sentences; both are script-decidable, so both moved into `streak_test.go` as tests (rule 2).
- **The block.** Deny rules refuse force-push and branch deletion on the default branch, and refuse reads of the environment file that holds the webhook token. `USAGE.md` is write-blocked for the edit tool, with the message: "USAGE.md is generated. Change the data files in docs/usage.d/, then run scripts/gen-usage.sh."
- **Nothing else on day one** (rule 1): no skills, no context files, no permission kinds, no reviewer calibration. Review is a person reading the diff once CI is green, with little left to find that the gate has not already decided (rule 5).

Two months on:

- **A repeat failure earns one member.** The agent wants different help text, and the edit tool is blocked on `USAGE.md`, so three times it writes a small script that rewrites the file and runs it — around the edit block. Each time, the finish hook's generator check — `check-protected.sh`, the second script of the finish run — refuses the finish: the file is not what the generator produces. The agent can restore the path itself — running the generator puts the file back — and the refusal message says exactly that, so no finish is stranded. Three recorded refusals of the same check is a repeat failure ([BP-0103](/agent-engineering/workflow/amend-the-agent-environment-when-the-same-failure-repeats/) rule 1). The fix, chosen by rule 2: the check already decides and the refusal already names the right way, but only after the attempt — so the team adds the [BP-0108](/agent-engineering/tool-use/nudge-the-agent-at-the-moment-a-rule-applies/) member (phase 2, the Tell-and-show slot): a hook that surfaces the same sentence the moment the agent opens `USAGE.md`, before the attempt happens.
- **A model change retires a member.** Earlier, after three long refactors ended with the agent re-reading files it had already read, the team had added the working-memory member ([BP-0011](/agent-engineering/context-memory/manage-short-term-memory/), phase 3) for that recorded repeat failure. When they move to the next model, they switch the working file off for two weeks and re-run the three recorded refactor failures and ten earlier tasks ([BP-0103](/agent-engineering/workflow/amend-the-agent-environment-when-the-same-failure-repeats/) rule 4). The new model holds the thread without it, so the member is retired, and the pitfalls log records the decision ([BP-0173](/agent-engineering/workflow/keep-a-pitfalls-log-of-mistakes-and-the-rules-that-prevent/)).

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
- [ ] Fast checks run after each edit and never count as done; before finish the agent runs both gate scripts — `gate.sh`, then `check-protected.sh` as an early warning — and the CI run of the protected-path check decides.
- [ ] Deterministic checks run before the reviewer, and the reviewer sees only what they cannot decide.
- [ ] The harness was re-tested at the last model change, one part at a time, and each retired part is recorded.
