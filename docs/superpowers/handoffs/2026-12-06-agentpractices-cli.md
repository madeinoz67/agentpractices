# Handoff — agentpractices CLI, phase 1 + 1.0.1 release

Date: 2026-12-06
Repo: `madeinoz67/agentpractices`
Worktree: `/Users/seaton/orca/workspaces/agentpractices/lock-file-implementation`
Branch in the worktree: `fix/259-npm-bin-1.0.1` (merged; the remote branch is deleted)

## Current state

- `main` is at `36274039f5eb6e55fe80c1badac99617762eadfb` (squash of PR #260). The `v1.0.1` tag is on it.
- `v1.0.0` is at `55e068aed2ce3875d7972116d52695ae3f2e55c2` (squash of PR #258). Its GitHub release has the four binaries and `SHA256SUMS`; its npm version is broken and deprecated (see below).
- npm: `agentpractices@1.0.1` is `latest`, `bin` is `dist/cli.js`. `bunx agentpractices@1.0.1 --version` prints `1.0.1`.
- npm: `agentpractices@1.0.0` was published but npm stripped its `bin` because `./dist/cli.js` is invalid. Do not pin it. It is deprecated: "Bin metadata missing; use 1.0.1 or later."
- npm: `agentpractices@0.0.1` is the bootstrap placeholder and is deprecated: "Bootstrap placeholder; use 1.0.1 or later."
- npm: `agentpractices@0.0.0-stage` is deprecated: "Bootstrap placeholder; use 1.0.1 or later."
- npm dist-tags: only `latest: 1.0.1`; the `bootstrap` tag is removed.
- The `v1.0.1` GitHub release has `agentpractices-bun-linux-x64`, `-linux-arm64`, `-darwin-x64`, `-darwin-arm64` and `SHA256SUMS`. The `darwin-arm64` binary matches the checksum (`c57030e84de41396e4985c31ac9098cc68181f537bee8267566e455671617769`) and prints `1.0.1`.
- The plugin `use-practices` is 1.0.1 on `main`; the CLI, plugin and skill versions agree. The plugin bundle is current.
- The full suite passes (500 tests). `bun run verify` passes. The release workflow is green, including npm publish over OIDC, the four compiles and the asset upload. Main Deploy, `verify-deploy` and Security are green.
- No open PR or issue for this work. Issues #253, #255, #257 and #259 are closed; PRs #254, #256, #258 and #260 are merged.

## What was implemented

### The CLI — `packages/cli`

A Bun/TypeScript CLI that pins the agentpractices.dev practices governing a repository.

- Phase 1 commands: `init`, `add`, `remove`, `lock`, `sync`, `check`.
- Manifest: hand-edited `agentpractices.toml` — `schema`, `catalog`, `channel`, `[select]` (domains, roles, stage, include, exclude), `[update]` policy, `[roles]` mapping, per-practice `mode` / `tighten` / `enforce`, and `[[waiver]]`.
- Lock: generated `agentpractices.lock.json` — sorted keys, two-space indent. Pins version, status, `content_hash`, `file_sha256`, vendored path, `md_url`, domain, roles, stage, `review_by`, parsed `rules`, effective `mode` / `tighten` / `enforce`, `selected_by`, catalogue metadata, `manifest_sha256`, and waivers.
- Vendored copies: `.agentpractices/BP-NNNN@<version>.md`, committed. Agents read these, never the live site.
- Resolution: domain filters with trailing `.*` matching descendants, bare codes exact; role filters including `any`; stage; include/exclude; `adopted` vs `include-draft`; deprecated practices follow `superseded_by` chains with cycle detection; `selected_by` records explicit, superseded, domain or all.
- Locking: deterministic; retains locked versions without `--upgrade` by reusing verified vendored files; upgrades patch/minor, and now honours `[update]`: a manual patch/minor is skipped with a report, a manual major needs `--allow major`, and an allowed major invalidates the practice's bindings and waivers. `--locked` writes nothing and fails if the lock would change.
- Hashing: the catalogue's `content_hash` is **not** a hash of raw bytes. It is `sha256:` + SHA-256 over a normalized JSON payload of the parsed fields (title, description, domain, type, roles, stage, status, related, superseded_by, sources, body). The CLI recomputes it from fetched Markdown. `file_sha256` is a separate SHA-256 of the exact vendored bytes; `manifest_sha256` is the manifest's raw bytes. The spec's step 4 was corrected for this.
- `check`: exit `0` ok, `1` config, `2` stale, `3` integrity, with `3 > 1 > 2`. Local checks: manifest hash, canonical lock format, every vendored file's `file_sha256` / recomputed `content_hash` / rules, manifest-vs-lock config and waivers, bindings. Online checks: selection drift, auto-level updates, same-version upstream hash change, rollback, missing practice, and a fresh `planLock` comparison to catch derived-field drift. `--frozen` is the offline internal-consistency gate; `--locked` is the online alias; `--quiet` and `--json` are supported.
- `sync`: repairs missing or corrupt vendored files online; `--frozen` is offline; a date-only upstream change (same content hash, different bytes) is stale and tells the user to re-pin, while a present corrupt file with a mismatched file hash stays integrity; prunes unreferenced files and stale temp files.
- `add` / `remove`: transactional (plan first, write manifest then lock, restore on failure). `add` accepts explicit IDs or filters, `--mode`, `--bind`; rejects an excluded ID, and rejects `--mode`/`--bind` on a deprecated practice (point at the successor). `remove` drops explicit includes; when a filter still matches it adds `exclude` + `mode = "off"` + reason; it removes the practice's waivers, handles an entry present only through supersession, and deletes a default practice table it no longer needs.
- `init`: inspects the repository (language, agent, CI, security, docs, knowledge, multi-agent markers); writes `include-draft` across the detected domains; writes `.gitattributes` LF rules; refuses to overwrite; `--catalog <url>` for local/test catalogues; `--pr` is phase 2.
- Security: same-origin fetches with manual redirect checks, 5 MB practice / 20 MB catalogue caps, credential-URL rejection with redaction, path/ID/version validation, `O_NOFOLLOW` + descriptor reads for vendored files, symlink guards on files and the `.agentpractices` directory, atomic writes, temp-file cleanup, no execution of fetched content.
- Tests: recorded file:// catalogue snapshot; no internet calls. Test timeouts are raised for the CLI e2e and npm-pack tests.

### The plugin — `plugins/use-practices`

- A marketplace plugin at `plugins/use-practices`, version 1.0.1, alongside `create-practice`.
- Skill `use-practices`: adopt, add/remove, lock/sync/check, citing `BP-NNNN rN`, the reviewer conformance table, role limits (only Ratchet runs `update`; add/remove/waive/lock only on a branch and as a PR), and the rule that the lock and `.agentpractices/` are never edited by hand.
- The bundled CLI at `scripts/agentpractices.js`; the release workflow and the npm package use the same build.
- Eval runner wired into `bun run evals`.

### Release and publishing

- `.github/workflows/release.yml` on `v*` tags: pinned checkout with full history, pinned Bun 1.4.5 (no cache), pinned `actions/setup-node` on Node 24, `id-token: write`, npm Trusted Publishing with signed provenance, no `NPM_TOKEN` and no `.npmrc`.
- Compiles four binaries before npm publish; uploads them with `SHA256SUMS`.
- The tag guard requires the tag to equal `v${packages/cli/package.json version}`.
- `packages/cli/package.json` `bin` is `dist/cli.js` (no `./`; npm strips the `./` form).

### Docs

- `packages/cli/README.md`: command contract, exit codes, JSON shapes, manifest/lock layout, hash semantics, security, release channels.
- Site `how-agents-use-this-site.md`: the `use-practices` plugin row and install command.
- Root `README.md`, `CHANGELOG.md`, and the plan/spec under `docs/superpowers/`.

## Review and fixes

A final Opus review found no Critical issues. Its Important findings were fixed: `check` lock drift (offline config/waivers, online fresh plan), `sync` manifest anchor and the behind-catalogue distinction, the date-only stale case, `.gitattributes` for CRLF, pinned Bun and normalized bundle comparison, and credential redaction. The deferred minors were then folded in: atomic lock/manifest writes, wrapped I/O errors, temp cleanup, a symlinked `.agentpractices` guard, lock recovery from a truncated lock, add/remove lifecycle fixes, release ordering/checksums, and the missing test pins.

The one boundary that remains is inherent and documented: offline `check --frozen` verifies internal consistency and the lock against the manifest, but cannot authenticate a lock and vendored file edited together. The online `check` is the CI gate; a lock behind the catalogue reports `W_UNAUTHENTICATED`.

## Important conventions

- Practice updates do **not** bump the tool version. The CLI/plugin/skill version is the tool version; the practices are pinned per project by the lock. The corpus has no release version; the deploy identity (`deploy.json`) names the exact content.
- The manifest is rewritten canonically by `add`/`remove`; comments between tables are lost.
- `init` defaults to `include-draft` across all detected domains (principal decision).
- Never push to `main`; issue → branch → PR, and leave merge to the owner unless told otherwise.
- Bun is pinned to 1.4.5; the release uses Node 24 for npm.
- Do not use `agentpractices@1.0.0`; its npm `bin` is missing. Use `1.0.1`.

## Verification commands

```sh
cd ~/src/agentpractices
git fetch --prune
git pull --ff-only
git log --oneline -5
bun run verify
npm view agentpractices dist-tags
bunx agentpractices@1.0.1 --version
gh release view v1.0.1 --repo madeinoz67/agentpractices
```

## How to use it

```sh
/plugin marketplace add madeinoz67/agentpractices
/plugin install use-practices@agentpractices-marketplace
```

In a repository:

```sh
bunx agentpractices@1.0.1 init
# review the proposed filters; the first lock is broad
git add agentpractices.toml agentpractices.lock.json .agentpractices .gitattributes
# CI: run the online check
bunx agentpractices@1.0.1 check
```

Protect `agentpractices.toml`, `agentpractices.lock.json` and `.agentpractices/` with CODEOWNERS until the phase 2 touchpoints land.

## Open items

1. **Deprecations (done 2026-12-06).** `1.0.0`, `0.0.1` and `0.0.0-stage` all carry the deprecation messages above. Nothing is left here.
2. **No `NPM_TOKEN` secret exists** (verified 2026-12-06); nothing to delete. The workflow uses OIDC only.
3. **Clean up the Orca worktree** `lock-file-implementation` and any local merged branches; the remote branches are deleted. The host owns the worktree.
4. **Phase 2** commands: `prime`, `update`, `outdated`, `tree`, `why`, `show`, `bindings`, `waive`.
5. **Phase 2 touchpoints** from `init`: SessionStart hook, CI workflow, `AGENTS.md` block, `CODEOWNERS`.
6. **Hardening options discussed but not implemented:** `check --strict` (treat a behind-catalogue lock as stale in CI), a git-clean worktree preflight, and a catalogue per-version history with a published `file_sha256` so old locked versions can be authenticated.
7. **Catalogue changes** recommended by the spec: `hash_alg`, a published file hash, and parsed rules in `catalog.json`.
8. **Dogfooding** the lock in this repository, and the separate "pin governing practices" practice proposal (the principal runs that separately).

## Next work

Phase 1 is complete. The next session should pick up here, in this order. Phase 2 adds commands, so it is a minor tool release: bump `packages/cli/package.json`, `packages/cli/src/version.ts`, `plugin.json` and the skill metadata together to 1.1.0, rebuild the bundle, and tag `v1.1.0` after the work lands. Practice updates do not bump the tool version.

### 1. Phase 2 commands

- `prime --role <project-agent> [--stage <s>]`: read the lock, map the project agent through `[roles]` to catalogue roles, filter by role and stage, read the vendored pages, and print a compact list of ID, title, numbered MUST/SHOULD rules, tightened rules and active waivers. Offline; exit 0.
- `show BP-NNNN`: print the vendored page for the locked version. Exit 1 if it is not in the lock; exit 3 if its hashes fail.
- `bindings [--check <name>]`: list rule → check bindings from the lock, with the practice id, rule number and keyword.
- `why BP-NNNN`: explain selection or non-selection from the manifest, lock and `selected_by`: explicit, domain, role/stage filters, exclude, `mode = "off"`, or supersession.
- `tree [BP-NNNN]`: selection reasons, supersession chains and `related` links.
- `outdated`: locked vs catalogue version, semver level and status change. Read-only; no network in tests.
- `update [--level patch|minor|major] [--pr]`: apply the `[update]` policy. Patch is automatic, minor arrives as a PR, major needs a person. Only Ratchet runs it; `--pr` opens a branch and PR and never touches `main`.
- `waive BP-NNNN <rule> --reason <text> --expires <date>`: add a manifest waiver. Reject a non-MUST rule, an expiry in the past, or one more than 12 months away. Approval comes from merging the PR, so `approved_by` is the PR merger, not the agent; decide how a local invocation records that.

### 2. `init` touchpoints

- CI workflow (`.github/workflows/agentpractices.yml`) running the online `check` with the CLI pinned to the released version. Use `check --frozen` for worktree setup, not as the only CI gate.
- SessionStart hook merged into `.claude/settings.json`, running `prime --role "${AGENTPRACTICES_ROLE:-implementer}"`.
- The managed `AGENTS.md` block (three lines).
- `CODEOWNERS` lines for the manifest, lock and `.agentpractices/`.
- `init --agent --pr`: non-interactive, opens the adoption PR; never pushes to `main`.

### 3. Hardening

- `check --strict`: treat `W_UNAUTHENTICATED` (a locked version behind the catalogue) as stale in CI, so the authoritative gate only authenticates a current lock.
- A git-clean preflight in the worktree hook: refuse to start when `agentpractices.toml`, the lock or `.agentpractices/` differ from `HEAD`, which anchors `--frozen` to the CI-reviewed commit.
- Catalogue per-version history plus a published `file_sha256`, so an older locked version can be authenticated without a signing infrastructure.

### 4. Catalogue changes, separate issue

- Publish `hash_alg` and a file hash in `catalog.json`.
- Publish each practice's parsed rules, so rule references can be validated without fetching every page.

### 5. Dogfooding and proposal

- Consider running the lock in this repository itself.
- The "pin governing practices" practice proposal is a separate principal-run task; do not file it from the CLI work.

### Tests and release

- Use the recorded `file://` snapshot in `packages/cli/tests/fixtures/snapshot`; no internet in tests.
- TDD each command; keep the transactional plan-before-write pattern for any manifest mutation.
- `bun run verify` must pass; rebuild the bundle with `bun scripts/build-cli.ts` and check it with `--check`.
- Bump the tool/plugin/skill versions together and release with a tag that matches `packages/cli/package.json`; Trusted Publishing needs no token.

## Repo map

| Area | Path |
| --- | --- |
| CLI source | `packages/cli/src` |
| CLI tests and snapshot | `packages/cli/tests` |
| CLI README | `packages/cli/README.md` |
| Plugin and skill | `plugins/use-practices` |
| Release workflow | `.github/workflows/release.yml` |
| Bundle build | `scripts/build-cli.ts` |
| Plugin conformance tests | `tests/use-practices.test.ts` |
| Plan and spec | `docs/superpowers/plans/2026-12-06-agentpractices-cli.md`, `docs/superpowers/specs/2026-12-06-agentpractices-lock-file-design.md` |
| This handoff | `docs/superpowers/handoffs/2026-12-06-agentpractices-cli.md` |
