---
name: use-practices
description: Pin the agentpractices.dev practices that govern this repository in a hand-edited manifest and a generated lock, vendor the exact versions agents read, and gate work on a stale, tampered or expired state. USE WHEN adopting practices in a repo, adding or removing a practice, locking or syncing, checking a lock in CI or a worktree, citing a rule as BP-NNNN rN, or preparing a reviewer conformance table. NOT FOR writing new practices (use create-practice), or editing agentpractices.lock.json or .agentpractices/ by hand.
compatibility: Requires Bun 1.4.5 or later to run scripts/agentpractices.js.
metadata:
  version: 1.2.0
---

# Use practices

The repository declares the practices that govern it in `agentpractices.toml` (intent, hand-edited). The CLI resolves that intent into `agentpractices.lock.json` (generated) and pinned copies in `.agentpractices/BP-NNNN@<version>.md`. Agents read the pinned copies, never the live site, so a practice cannot change under them without a version and a review.

Never edit `agentpractices.lock.json` or `.agentpractices/` by hand. The CLI owns both. If a pinned file is wrong, fix the catalogue and relock. If the lock is stale, run `lock`.

Every command below runs the bundled CLI from the skill's base directory, which Claude Code shows when the skill loads.

## Checklist

Copy this into your task list and tick each line:

1. Adopt the practices with `init`, or read the existing lock.
2. Add or remove practices only on a branch, and deliver the change as a pull request.
3. Run `check` before you rely on the lock, and make it a required CI check.
4. Cite each rule as `BP-NNNN rN` at the locked version.
5. For a review, produce the conformance table below.

## Adopt the practices

```sh
bun <skill base directory>/scripts/agentpractices.js init
```

`init` inspects the repository, writes the manifest, resolves and vendors the selected practices, writes the lock, and adds `.gitattributes` lines so the byte-hashed files keep LF. Commit the manifest, the lock, `.agentpractices/` and the `.gitattributes` lines. Protect `agentpractices.toml`, `agentpractices.lock.json` and `.agentpractices/` with CODEOWNERS now; `init` installs that touchpoint in phase 2.

Phase 1 does not install the SessionStart hook, CI workflow, `AGENTS.md` block or `CODEOWNERS`. Add the CI gate yourself until phase 2:

```sh
bunx agentpractices@1.0.1 check
```

Use the online `check` in CI so a same-version catalogue change is caught. Use `check --frozen` for worktree setup and offline runs; it verifies internal consistency only.

## Add and remove

`add` and `remove` rewrite the manifest, relock and sync in one step. Run them on a branch; the result is a pull request, because the manifest changes what governs the agents.

```sh
bun <skill base directory>/scripts/agentpractices.js add BP-0042 --bind 2=lint:cli-exit-codes
bun <skill base directory>/scripts/agentpractices.js add --domain D.SEC.*
bun <skill base directory>/scripts/agentpractices.js add BP-0042 --mode advise
bun <skill base directory>/scripts/agentpractices.js remove BP-0107 --reason "no network services"
```

`remove` needs `--reason` when a selection filter still matches the practice, because the CLI then records an exclusion in the manifest. A practice that a filter still selects cannot be removed silently. `remove` also drops the practice's waivers. A deprecated practice cannot take `--mode` or `--bind`; configure its successor. `add` and `remove` rewrite the manifest canonically; comments between tables are not preserved.

## Blueprints

A blueprint assembles other practices into one working system. Selecting it in `select.blueprints` installs its members, not only its page. Listing a blueprint in `select.include`, or matching it with a filter, locks the page only and keeps the missing-member warning.

```toml
[select]
blueprints = ["BP-0195"]

[blueprint."BP-0195"]
phase = 2        # the stop: members with phase <= this install. Default 1.
optional = true  # also install optional members inside the stop. Default false.
```

The defaults install the members with `need = "required"` and `phase` less than or equal to the stop. Members left out by the stop or the optional switch are not missing and warn nothing. A member shared by two blueprints installs once, `required` wins over `optional`, and `selected_by` records every admitting blueprint as `blueprint:BP-NNNN`. An excluded member is not installed; when it was `required`, one line names it and the recorded reason. A deprecated member follows its successor.

On the `adopted` channel, a `required` member that is still draft stops the lock with an error that names the member. Add that member to `select.include` to lock it explicitly (the same override a single practice has), or set `channel = "include-draft"`. A draft blueprint listed in `select.blueprints` counts as an explicit selection, as `include` does. The members always come from the blueprint version the lock will hold: a blueprint kept at an older version contributes the members of that version, read from its vendored page.

`remove` on a blueprint drops its `select.blueprints` entry and its tuning table. **A manifest that uses the new key needs CLI 1.2.0 or later**; an older CLI stops with `select: unknown key blueprints`. Upgrade the CLI before adding the key.

## Lock, sync and check

- `bun <skill base directory>/scripts/agentpractices.js lock` resolves the manifest against the catalogue. It keeps locked versions unless `--upgrade` is passed. `--locked` writes nothing and fails when the lock would change. An unreadable existing lock is rebuilt with a warning.
- `bun <skill base directory>/scripts/agentpractices.js sync` makes `.agentpractices/` match the lock. `--frozen` works offline and never fetches.
- `bun <skill base directory>/scripts/agentpractices.js check` validates the lock, the vendored bytes, bindings and waivers, and compares the lock with the manifest and the catalogue. `--locked` is an explicit alias for the default online check. Run the online `check` in CI so a same-version catalogue change is caught. `--frozen` is offline and verifies internal consistency only; use it for worktree setup. Make `check` a required branch check. A locked version that is behind the catalogue cannot be authenticated against the current catalogue; `check` reports `W_UNAUTHENTICATED`, so keep the lock current.

Exit codes: `0` ok; `1` config (an expired waiver or a bad rule reference); `2` stale (the lock would change) or a usage error; `3` integrity (a hash mismatch, or a changed hash under an unchanged version). A `3` blocks agent work until a person reviews it: a practice that changed without a version bump is exactly how an injected instruction would arrive.

## Cite rules

Cite a rule as `BP-NNNN rN` at the locked version, for example `BP-0145 r2`. The lock pins the version, so the rule number is stable. Read the rule text from the vendored copy, not from memory.

## Reviewer conformance table

For a review, produce one row per rule in the practices bound to the Reviewer:

| Rule | Result | Evidence |
| --- | --- | --- |
| BP-0145 r2 | met | `bun run verify` runs the dry-run test |
| BP-0001 r5 | waived | Waiver for BP-0001 r5, approved until 2027-06-30 |
| BP-0078 r13 | not applicable | This repository has no protected branch |

Results are `met`, `waived` or `not applicable`. Post the table as the `practices` status on the pull request.

## Role limits

Only Ratchet runs `update` (phase 2; not shipped yet). `add`, `remove`, `waive` and `lock` run only on a branch, and the result is a pull request. All roles may run `check`, `sync --frozen`, and later `prime`, `show`, `bindings`, `why`, `tree` and `outdated`.

The `[roles]` table in the manifest maps project agent names to catalogue roles, so each agent sees only its practices. Keep that mapping current when the team changes.

## If the lock blocks work

- `3` integrity: stop. Read `check` output, compare the pinned file with the catalogue at the locked version, and treat a same-version hash change as tampering or an unversioned republish until a person says otherwise.
- `2` stale: run `lock` on a branch and commit the result with the manifest change.
- `1` config: fix the manifest, or add a dated waiver with the principal's approval. Never loosen a MUST any other way.

See https://agentpractices.dev/ for the corpus. The manifest and lock reference is `packages/cli/README.md` in the repository.
