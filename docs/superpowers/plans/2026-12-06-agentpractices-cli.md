# agentpractices CLI — Phase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Bun CLI that pins the agentpractices.dev practices governing a repository in a hand-edited manifest and a generated lock, vendors the pinned Markdown, and gates CI on a stale, tampered or expired state.

**Architecture:** A single Bun/TypeScript package at `packages/cli` owns resolution, hashing, vendoring and checking. Commands are thin adapters over pure planners; every mutating command plans first, verifies every fetched byte, then writes manifest, vendored files and lock together or writes nothing. The same build ships three ways: the `use-practices` Claude Code plugin (bundled single-file JS), npm (`bunx agentpractices`), and compiled release binaries.

**Tech Stack:** Bun 1.4+, TypeScript, `bun:test`, Bun-native TOML parsing (`Bun.TOML.parse`), `yaml` (the only runtime dependency, bundled into the published build), GitHub Actions for release.

**Spec:** `docs/superpowers/specs/2026-12-06-agentpractices-lock-file-design.md` (copied from the principal's Markdown export; the external artifact remains the source of truth).

## Global Constraints

- Phase 1 commands only: `init`, `add`, `remove`, `lock`, `sync`, `check`. Phase 2 commands (`prime`, `update`, `outdated`, `tree`, `why`, `show`, `bindings`, `waive`) are out of scope.
- Every source file starts with `// author: Stephen Eaton`.
- Bun only. One runtime dependency, `yaml`; no commander, no TOML writer dependency.
- Tests make no internet calls. A file:// catalogue and injected transports are permitted; nothing reaches a public host.
- Every fetched practice is verified before use: the recomputed `content_hash` must equal the catalogue's, the frontmatter `id` and `version` must equal the catalogue entry, and the eventual vendored bytes are pinned by `file_sha256`.
- `check` and `sync` recompute `content_hash` and `rules` from every vendored file, not only its `file_sha256`; a lock edited to match a tampered file still fails.
- Fetched bodies are capped at 5 MB each and the catalogue at 20 MB; a URL with embedded credentials is refused.
- Apply order for any mutation is new vendored files, then the lock, then prune; a file the old lock references is never deleted before the new lock is durable.
- Fetched content is never executed. Only JSON, TOML and YAML are parsed, with safe parsers.
- Manifest `agentpractices.toml` is hand-edited intent; lock `agentpractices.lock.json` is generated, sorted, and never hand-edited.
- Vendored path is exactly `.agentpractices/BP-NNNN@<version>.md`.
- `check` exit codes: `0` ok, `1` config, `2` stale, `3` integrity. Usage errors also exit `2` (BP-0001 rule 5); stderr distinguishes them.
- Never push to `main`. Work on a branch, open a PR with `Closes #N`, leave review and merge to the owner.
- No Claude session links, no `Co-Authored-By: Claude` lines in issues, PRs or commits.
- The `use-practices` skill never instructs an agent to edit `agentpractices.lock.json` or `.agentpractices/` directly; every lock, hash and vendoring operation goes through the bundled CLI.
- CLI, plugin and skill versions move together at `1.0.0` for the first release.

## Review Focus

1. **Same version, different upstream hash.** A practice republished under an unchanged version must fail `check` with exit `3`, never `0` or `2`. Pinned in Task 9.
2. **Wrong bytes served.** A fetched `.md` whose frontmatter `id`/`version` differs from the catalogue entry (bad redirect, stale CDN, wrong file) must fail before vendoring, never be written. Pinned in Task 4.
3. **Hostile identifiers and URLs.** A catalogue `version` containing `../`, an `id` that is not `BP-\d{4}`, or an `md_url` on another origin must never escape `.agentpractices/` or the catalogue origin. Pinned in Tasks 4 and 7.
4. **Update policy precision.** `check` fails stale only for a semver level whose policy is `auto`; `pr` and `manual` changes are reported without failing. Pinned in Task 9.
5. **Waiver and binding shape.** A waiver on a SHOULD rule, an expired waiver, or a binding to a missing rule exits `1` (config), not stale or integrity. Pinned in Task 9.

---

## Resolved from the code

These answers come from the implementation, not the spec summary. They are decisions the executor must not re-litigate.

### `content_hash`

`scripts/lib/version-guard.ts:8-16` computes:

```ts
normalize = (s) => s.replace(/\r\n?/g, '\n').split('\n').map(l => l.trimEnd()).join('\n').trim()
payload = {
  title, description: normalize(description), domain, type,
  roles, stage, status, related, superseded_by,
  sources: sources.map(s => ({ title: s.title, url: s.url, note: s.note })),
  body: normalize(body),
}
content_hash = 'sha256:' + sha256(JSON.stringify(payload))
```

Key order is the literal order above. `id`, `version`, `updated`, `reviewed`, `review_by`, `slug` and `file` are **not** hashed. The served `.md` is the source file verbatim, frontmatter included (`scripts/postbuild.ts:29-32`). Recomputation from the raw Markdown succeeds for all 155 current practices. **Therefore `file_sha256` (raw bytes) can never be compared to `content_hash`; the spec's step 4 is corrected: recompute `content_hash` from the parsed fetched Markdown, and store `file_sha256` separately for local integrity.**

### Rules

All 155 practices have a `## Rules` section; every rule is a numbered item `N. **KEYWORD**`, numbered sequentially from 1 with no duplicates. Keywords are `MUST`, `MUST NOT`, `SHOULD`, `SHOULD NOT`, `MAY`; normalize the NOT variants to `MUST`/`SHOULD`. Totals: 1,225 MUST, 391 SHOULD, 28 MAY. A strict parser is safe.

### Catalogue

`catalog.json` is `{version, taxonomy_version, generated, base_url, count, practices}`. Entries carry the practice frontmatter without `body`, plus `slug`, `content_hash`, `domain_path`, `url`, `md_url`, `report_url`. No rules and no file hash are published. The live snapshot at 2026-12-06 has 155 practices, taxonomy `0.11.0`, 147 `draft`, 8 `adopted`, 0 `deprecated`.

### Other verified facts

- `Bun.TOML.parse` parses the manifest shape; quoted TOML dates stay strings.
- `bun build` bundles the CLI plus `yaml` into a ~233 KB single JS file; `bun build --compile` produces a working binary.
- The npm name `agentpractices` is unclaimed.

## Decisions needing approval

Recommended values are in the plan; the principal may override any of these before implementation.

1. **Hash correction.** Verify fetched Markdown by recomputing `content_hash`; keep `file_sha256` separate. Record `manifest_sha256` and `file_sha256` as bare lowercase hex; `content_hash` keeps the catalogue's `sha256:` prefix.
2. **Catalogue metadata churn.** Preserve the existing lock's `catalog.generated` and `catalog.taxonomy_version` when the catalogue content identity (`id@version@content_hash`, sorted) is unchanged. `check` ignores those two fields when comparing. Without this, every unrelated site commit churns the lock.
3. **`init` channel and breadth.** The corpus is 96% `draft`, so `init` writes `channel = "include-draft"` with a comment; the manifest parser still defaults to `adopted` when the key is absent. **Decided 2026-12-06:** `init` selects `include-draft` across every detected domain, and prints the practice count and draft count before writing.
4. **Domain filters.** A trailing `.*` matches the code and its descendants (`D.AGT.*` matches `D.AGT` and `D.AGT.SKL`). A bare code matches exactly (`D.SWE.CLI`). This follows the manifest examples.
5. **Manifest rewriting.** `add` and `remove` rewrite `agentpractices.toml` canonically; comments between tables are not preserved. `lock`, `sync` and `check` never rewrite the manifest. Comment preservation is a phase 2 improvement.
6. **`remove` reason.** When the practice is still selected by a filter, `remove` requires `--reason`; without it the command exits `2` and writes nothing.
7. **`lock` version behaviour.** Without `--upgrade`, retain each still-selected practice's locked version by reusing its verified vendored file; fetch only newly selected practices at the catalogue version. `--upgrade` moves patch and minor; a major move requires `--allow major` and removes that practice's `tighten`, `enforce` and waivers from the manifest in the same transaction, with each removal printed.
8. **`check` staleness.** Online `check` fails `2` when the selected set differs from the lock, or when an available update's level has policy `auto`. `pr` and `manual` version updates are reported but do not fail. `--frozen` is offline and skips catalogue comparison. **Decided 2026-12-06:** selection drift fails stale (`2`); the lock must represent the manifest's intent, and the `pr` tier governs version updates, not selection.
9. **Plugin placement.** A new marketplace plugin `use-practices` at `plugins/use-practices/`, alongside `create-practice`; not folded into the existing `agentpractices` plugin. Plugin, skill, CLI package and bundled script share version `1.0.0`.
10. **Phase 1 `init` scope.** It writes the manifest, lock and vendored files only. SessionStart hook, CI workflow, `AGENTS.md` block and `CODEOWNERS` are phase 2.
11. **No catalogue changes in this PR.** The recommendations to publish `hash_alg`, a file hash, and parsed rules in `catalog.json` go in a separate issue. Phase 1 works without them.
12. **Release publishing.** `.github/workflows/release.yml` on `v*` tags uses npm Trusted Publishing (OIDC) with `id-token: write` and `actions/setup-node`. No long-lived npm token is used. A brand-new package needs one manual placeholder publish before the trusted publisher can be configured; that bootstrap is an owner action.
13. **Taxonomy is optional.** The spec's manifest names only `catalog.json`. The loader fetches `taxonomy.json` beside it when present and uses it to validate domain/role filters; a 404 downgrades to a warning and vocabulary derived from the catalogue's own entries plus the fixed stage enum. A catalogue that serves only `catalog.json` still locks and checks.

---

## File Structure

```
packages/cli/
  package.json                     name agentpractices, version 1.0.0, bin dist/cli.js
  tsconfig.json                    strict, noEmit
  README.md                        command contract, JSON schemas, exit codes, security
  src/
    cli.ts                         entry: argv → command, top-level error rendering
    version.ts                     export const VERSION = '1.0.0'
    lib/
      args.ts                      global + command flag parser over Bun.argv
      errors.ts                    CliError hierarchy and exit codes
      output.ts                    JSON vs human output, quiet, NO_COLOR
      hash.ts                      normalize, contentHash, sha256Hex, canonicalJson
      semver.ts                    parse, compare, level
      frontmatter.ts               frontmatter + body parser; catalogue-field extraction
      rules.ts                     ## Rules parser
      manifest.ts                  parse, validate, canonical TOML writer
      transport.ts                 same-origin fetch with redirect and timeout control
      catalog.ts                   catalogue + taxonomy loader and validation
      resolve.ts                   selection, supersession, effective project config
      lock.ts                      lock planner, builder, serializer, reader, comparer
      vendored.ts                  paths, safe read/write, hash verify, prune
      commands/
        init.ts                    repo inspection, manifest proposal, transaction
        add.ts                     include/filter/mode/binding edits, transaction
        remove.ts                  include/exclude/off edits, transaction
        lock.ts                    plan/apply, preserve, upgrade, --locked
        sync.ts                    vendored reconciliation, --frozen
        check.ts                   local + online checks, exit-code precedence
  tests/
    args.test.ts
    hash.test.ts
    frontmatter.test.ts
    rules.test.ts
    manifest.test.ts
    catalog.test.ts
    resolve.test.ts
    lock.test.ts
    vendored.test.ts
    sync.test.ts
    check.test.ts
    add-remove.test.ts
    init.test.ts
    cli-e2e.test.ts
    fixtures/
      record.ts                    regenerates the recorded snapshot from src/content/docs
      snapshot/catalog.json        recorded real catalogue subset, md_url rewritten relative
      snapshot/taxonomy.json       recorded taxonomy
      snapshot/md/*.md             verbatim practice files
      synthetic/*.json             deprecated chains, cycles, edge-case catalogues
      manifests/*.toml             parse/write fixtures
```

```
plugins/use-practices/
  .claude-plugin/plugin.json       name use-practices, version 1.0.0
  skills/use-practices/
    SKILL.md                       adopt, add, remove, lock, sync, check; citing; conformance table
    scripts/agentpractices.js      generated bundle, committed, freshness-tested
    evals/{run.ts,tasks.md,rubric.md}
```

```
scripts/build-cli.ts               builds the JS bundle and copies it into the plugin
.github/workflows/release.yml      tag → npm publish + compiled binaries on the GitHub release
tests/use-practices.test.ts        plugin conformance, version sync, bundle freshness
```

---

## Contracts

### CLI commands and flags (phase 1)

| Command | Flags |
| --- | --- |
| `init` | `--agent` (non-interactive; currently the only mode), `--dry-run`, `--json`, `--root <dir>` |
| `add <id…>` | `--mode enforce\|advise`, `--bind <rule>=<check>` (repeatable), `--dry-run`, `--json` |
| `add --domain <d> \| --role <r> \| --stage <s>` | filters, `--dry-run`, `--json` |
| `remove <id…>` | `--reason <text>`, `--dry-run`, `--json` |
| `lock` | `--upgrade`, `--upgrade-practice <id>`, `--allow major`, `--locked`, `--dry-run`, `--json` |
| `sync` | `--frozen`, `--dry-run`, `--json` |
| `check` | `--locked`, `--frozen`, `--quiet`, `--json` |

Global flags, accepted anywhere: `-h`/`--help`, `--version`, `--json`, `--quiet`/`-q`, `--plain` (accepted, human output is already one record per line), `--timeout <ms>`, `--root <dir>`.

### Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Success |
| `1` | Config error, network failure, or general failure |
| `2` | Stale lock; also a usage error (stderr distinguishes) |
| `3` | Integrity failure |

`check` reports every problem it finds and exits by priority `3 > 1 > 2 > 0`.

### JSON output

Every data-producing command supports `--json` on stdout. Failures print `{"error":{"kind","message","exitCode"}}` to stderr.

| Command | Shape |
| --- | --- |
| `init` | `{command, manifest, lock, practices:[{id,version,vendored}], dryRun}` |
| `add` | `{command, added:[id], newlySelected:[id], manifestChanged, lock:{added,removed,upgraded,kept}, dryRun}` |
| `remove` | `{command, removed:[id], excluded:[id], lock:{added,removed,upgraded,kept}, dryRun}` |
| `lock` | `{command, changed, added:[id], removed:[id], upgraded:[id], kept:[id], practices:[{id,version}], dryRun}` |
| `sync` | `{command, fetched:[id], deleted:[path], kept:[id], verified:[id], dryRun}` |
| `check` | `{command, ok, exitCode, problems:[{code,severity,message}], frozen}` |

### Manifest and lock shapes

Use the spec's shapes exactly. Two implementation points:

- `waivers` in the lock copies `practice, rule, reason, expires, approved_by`, sorted by `(practice, rule)`.
- `selected_by` ordering is `explicit`, then `superseded:<id>`, then `domain:<filter>`, then `all`; within a class, lexical.

---

## Tasks

### Task 1: CLI shell, errors and exit codes

**Files:**
- Create: `packages/cli/package.json`, `packages/cli/tsconfig.json`, `packages/cli/src/version.ts`, `packages/cli/src/cli.ts`, `packages/cli/src/lib/errors.ts`, `packages/cli/src/lib/args.ts`, `packages/cli/src/lib/output.ts`
- Create: `packages/cli/tests/args.test.ts`, `packages/cli/tests/cli-e2e.test.ts`
- Modify: root `package.json` (add `workspaces: ["packages/*"]`, add `cli:test` and `cli:build` scripts)

**Interfaces:**
- Produces: `VERSION: string`; `class CliError extends Error { kind: string; exitCode: 0|1|2|3 }`; `UsageError`, `ConfigError`, `StaleError`, `IntegrityError`, `NetworkError`; `parseArgv(argv: string[]): {globals: Globals; command?: string; positionals: string[]; flags: Map<string,string[]>}`; `writeJson(value: unknown): void`; `writeLine(text: string): void`; `writeError(err: CliError): void`.

- [ ] **Step 1: Write the failing tests**

Tests in `args.test.ts`:
- `-h` and `--help` anywhere set `globals.help`.
- `--json`, `-q`/`--quiet`, `--plain`, `--timeout 5000`, `--root /tmp/x` parse globally.
- `--timeout soon` throws `UsageError`.
- `--bind 2=ci:test` collects repeated flag values.
- An unknown flag throws `UsageError` naming it.
- No command returns `command === undefined`.

Tests in `cli-e2e.test.ts` spawn `bun packages/cli/src/cli.ts` with a closed stdin:
- `--version` prints `1.0.0`, exits `0`.
- `-h` and `--help` print usage with a docs link, exit `0`.
- no arguments prints concise usage to stderr, exits `2`, stdout empty.
- `nope` suggests the nearest command and exits `2`.
- an unknown flag exits `2` with one stderr line.

- [ ] **Step 2: Run and confirm red**

Run: `bun test packages/cli/tests/args.test.ts packages/cli/tests/cli-e2e.test.ts`
Expected: fails because the modules do not exist.

- [ ] **Step 3: Implement**

`parseArgv` uses a fixed global flag table and a per-command flag table. Global flags are stripped first wherever they appear; `-h` and `--help` win over command parsing. `cli.ts` dispatches a command map; phase 1 maps only the six commands. Usage text lists commands, flags, exit codes, the docs URL `https://agentpractices.dev/` and the phase 1 scope.

- [ ] **Step 4: Run and confirm green**

Run: `bun test packages/cli/tests/args.test.ts packages/cli/tests/cli-e2e.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/cli package.json bun.lock
git commit -m "feat(cli): command shell, flags and exit codes"
```

---

### Task 2: Canonical content identity, frontmatter, rules and the recorded snapshot

**Files:**
- Create: `packages/cli/src/lib/hash.ts`, `packages/cli/src/lib/frontmatter.ts`, `packages/cli/src/lib/rules.ts`, `packages/cli/src/lib/semver.ts`
- Create: `packages/cli/tests/hash.test.ts`, `packages/cli/tests/frontmatter.test.ts`, `packages/cli/tests/rules.test.ts`, `packages/cli/tests/fixtures/record.ts`
- Create: `packages/cli/tests/fixtures/snapshot/{catalog.json,taxonomy.json,hashes.json,md/*.md}`
- Modify: `scripts/lib/version-guard.ts` (import and re-export the one implementation)

**Interfaces:**
- Produces: `normalize(s: string): string`; `contentHash(p: HashablePractice): string`; `sha256Hex(data: string | Uint8Array): string`; `canonicalJson(value: unknown): string`; `parseMarkdown(raw: string): {data: Record<string, unknown>; body: string}`; `practiceFromMarkdown(raw: string): ParsedPractice`; `parseRules(markdown: string): Rule[]`; `parseSemver(v: string): [number,number,number] | null`; `compareSemver(a,b): number`; `semverLevel(from,to): 'none'|'patch'|'minor'|'major'|'older'`.
- `HashablePractice` is exactly the payload's fields: `title, description, domain, type, roles, stage, status, related, superseded_by, sources, body`.
- `ParsedPractice` adds `id`, `version`, `frontmatter` and `body`.

- [ ] **Step 1: Write the failing tests**

`hash.test.ts`:
- `contentHash` is stable for CRLF vs LF and for trailing spaces on lines.
- Changing `body`, `description`, `roles`, `status`, `related`, `superseded_by` or a source `note` changes the hash.
- Changing `version`, `updated`, `reviewed` or `review_by` does not change the hash.
- `canonicalJson` sorts nested keys, uses two-space indent and ends with one newline.
- **Frozen oracle (not a self-comparison):** `tests/fixtures/snapshot/hashes.json` records the expected `content_hash` for every snapshot practice, captured from the current `scripts/lib/version-guard.ts` before the move. Every snapshot `.md` parsed by `practiceFromMarkdown` reproduces its frozen hash, and `scripts/lib/emit.ts`'s `buildCatalog` still emits the same frozen hashes. The test must not compare the CLI function to the site's re-export, which would be the same function after Task 2's change.
- **Snapshot:** for every `.md` in `tests/fixtures/snapshot/md`, `practiceFromMarkdown(raw)` then `contentHash` equals the matching catalogue `content_hash`.

`frontmatter.test.ts`:
- Parses the real snapshot files; `id`, `version`, `roles`, `stage`, `sources` are correct.
- Missing frontmatter, a non-`BP-NNNN` id, and a non-semver version throw `IntegrityError`.
- A body containing `---` after the closing frontmatter marker is preserved.

`rules.test.ts`:
- Parses `1. **MUST**`, `2. **MUST NOT**`, `3. **SHOULD**`, `4. **SHOULD NOT**`, `5. **MAY**` as keywords `MUST, MUST, SHOULD, SHOULD, MAY`.
- Continuation lines and nested bullets do not create rules.
- Missing `## Rules`, a non-sequential number, a duplicate number, an unnumbered bold keyword, and a numbered line without a bold keyword each throw `IntegrityError`.

`semver.test.ts`:
- `1.9.0 < 1.10.0`; patch/minor/major levels; a locked version newer than the catalogue returns `older`.

- [ ] **Step 2: Run and confirm red**

Run: `bun test packages/cli/tests/hash.test.ts packages/cli/tests/frontmatter.test.ts packages/cli/tests/rules.test.ts`
Expected: fails because the modules do not exist.

- [ ] **Step 3: Implement the shared hash first**

Move the normalization and payload construction into `packages/cli/src/lib/hash.ts`. In `scripts/lib/version-guard.ts`, delete the local `contentHash` body and re-export the CLI function:

```ts
export { contentHash } from '../../packages/cli/src/lib/hash';
```

Keep `corpusIdentity` in the site module; it calls the shared function.

- [ ] **Step 4: Implement frontmatter, rules and semver**

`parseMarkdown` uses `^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)` and `yaml.parse` on the frontmatter block. `practiceFromMarkdown` normalizes `superseded_by` to `null` and `sources` to `[]`. `parseRules` implements the strict sequential parser described above.

- [ ] **Step 5: Record the snapshot**

`tests/fixtures/record.ts` imports `loadPractices` and `loadTaxonomy`, selects a fixed ID list (at least: `BP-0001`, `BP-0144`, `BP-0145`, `BP-0018`, `BP-0074`, `BP-0094`, plus one `adopted` and one `any`-role practice), writes the real `catalog.json` with `md_url` rewritten to `md/<slug>.md`, copies each raw `.md` verbatim, writes the real `taxonomy.json`, and writes `hashes.json` mapping each selected ID to the hash produced by the current site implementation. Run:

```bash
bun packages/cli/tests/fixtures/record.ts
```

The recorder is not a test; `bun test` does not execute it.

- [ ] **Step 6: Run and confirm green**

Run: `bun test packages/cli/tests/hash.test.ts packages/cli/tests/frontmatter.test.ts packages/cli/tests/rules.test.ts tests/version-guard.test.ts tests/emit.test.ts`
Expected: PASS, including the existing site hash tests.

- [ ] **Step 7: Commit**

```bash
git add packages/cli/src/lib packages/cli/tests scripts/lib/version-guard.ts
git commit -m "feat(cli): canonical content hash, frontmatter, rules and fixture snapshot"
```

---

### Task 3: Manifest parse, validation and canonical writer

**Files:**
- Create: `packages/cli/src/lib/manifest.ts`, `packages/cli/tests/manifest.test.ts`, `packages/cli/tests/fixtures/manifests/*.toml`
- Modify: `packages/cli/src/cli.ts` (no command changes yet)

**Interfaces:**
- Produces: `parseManifest(raw: string): Manifest`; `validateManifest(m: Manifest): void`; `writeManifest(m: Manifest): string`; `manifestSha256(raw: string): string`; types `Manifest`, `PracticeConfig`, `Waiver`, `Mode`, `Policy`, `Stage`, `Binding`.
- `parseManifest` applies defaults: `channel = 'adopted'`, empty `select` arrays, `update = {patch:'auto', minor:'pr', major:'manual'}`, empty `roles`, `practice`, `waiver`.

- [ ] **Step 1: Write the failing tests**

Round-trip:
- The spec's example manifest (with `BP-0000` placeholders replaced by valid IDs) parses to the expected object.
- `writeManifest(parseManifest(raw))` reparses to the same object; output is byte-stable across two calls.
- Quotes, backslashes and non-ASCII in reasons survive.

Validation failures (each `ConfigError`, message names the key):
- `schema` missing or not `1`; `catalog` missing or not `http(s)`/`file` URL; `channel` not in the enum.
- `select.stage` outside `plan|build|verify|operate`; `select.include`/`exclude` not `BP-\d{4}`; overlap between include and exclude; duplicates.
- `update` value outside `auto|pr|manual`; `[practice."BP-X"].mode` outside `enforce|advise|off`; `off` without a non-empty `reason`.
- `exclude` entry without a matching `[practice]` table with `mode = "off"` and `reason`.
- `tighten` or `enforce[].rule` not a positive integer; `enforce[].check` not `reviewer` or `(ci|lint|hook|test):<non-empty>`.
- `waiver` missing `practice|rule|reason|expires|approved_by`; `expires` not `YYYY-MM-DD`; duplicate waiver for the same practice and rule.
- Unknown top-level key, unknown key inside `[select]`, `[update]`, `[roles]`, a practice table or a waiver.
- An unquoted TOML date for `expires` parses as a Date and is rejected with "quote the date".

Defaults:
- Omitted `channel` is `adopted`; omitted `update` is `auto/pr/manual`.

- [ ] **Step 2: Run and confirm red**

Run: `bun test packages/cli/tests/manifest.test.ts`
Expected: fails because the module does not exist.

- [ ] **Step 3: Implement**

Parse with `Bun.TOML.parse(raw)` inside a try/catch that converts syntax errors to `ConfigError`. Validate shape and defaults before returning. Write a focused TOML serializer for the known schema: header comment, scalar keys, `[select]` arrays, `[update]`, `[roles]`, `[practice."ID"]` tables (only present keys), inline-table `enforce` arrays, and `[[waiver]]` blocks. Emit deterministically: fixed key order, IDs sorted, arrays in manifest order except `tighten` (numeric) and `enforce` (rule then check), waivers by `(practice, rule)`.

- [ ] **Step 4: Run and confirm green**

Run: `bun test packages/cli/tests/manifest.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/cli/src/lib/manifest.ts packages/cli/tests/manifest.test.ts packages/cli/tests/fixtures/manifests
git commit -m "feat(cli): manifest model, validation and canonical TOML writer"
```

---

### Task 4: Catalogue and taxonomy loader with fetch security

**Files:**
- Create: `packages/cli/src/lib/transport.ts`, `packages/cli/src/lib/catalog.ts`, `packages/cli/tests/catalog.test.ts`
- Create: `packages/cli/tests/fixtures/synthetic/*.json` (valid minimal catalogue, wrong count, bad hash format, hostile md_url, bad taxonomy)
- Modify: `packages/cli/package.json` (add `yaml` as a dev dependency)

**Interfaces:**
- Produces: `type Transport = { get(url: string, opts?: {maxBytes?: number}): Promise<string> }`; `createTransport(baseUrl: string, opts?: {timeoutMs?: number; fetchImpl?: typeof fetch; maxBytes?: number}): Transport`; `resolvePracticeUrl(mdUrl: string, catalogUrl: string): string`; `loadCatalog(catalogUrl: string, transport: Transport): Promise<LoadedCatalog>`; `parseCatalog(raw: string): Catalog`; `parseTaxonomy(raw: string): TaxonomyJson`; `verifyPractice(raw: string, entry: CatalogEntry): {practice: ParsedPractice; rules: Rule[]; fileSha256: string; contentHash: string}`; `type LoadedCatalog = {catalog, taxonomy: TaxonomyJson | null, vocabulary, byId, catalogUrl, warnings}`.
- `CatalogEntry` fields are exactly the catalogue's fields; `content_hash` must match `^sha256:[0-9a-f]{64}$`.
- `vocabulary` is `{domains: string[], roles: string[], stages: string[]}`. When `taxonomy.json` is present it is the taxonomy's; when absent it is derived from the catalogue's entry domains and roles plus `any`, and the fixed stage enum. A missing taxonomy is a warning, not an error.

- [ ] **Step 1: Write the failing tests**

Parsing and validation:
- The recorded snapshot loads; `count` equals `practices.length`; `version` is `1`; `taxonomy_version` is a string.
- A catalogue with the wrong `count`, a missing practice field, a duplicate ID, an entry whose `id` is not `BP-\d{4}`, a `version` not semver, or a `content_hash` without the `sha256:` prefix throws `IntegrityError` or `ConfigError` as specified.

URL security:
- `resolvePracticeUrl('https://agentpractices.dev/a/b.md', 'https://agentpractices.dev/catalog.json')` returns the same path on the catalogue origin.
- A hostile absolute `md_url` on another origin is re-based onto the catalogue origin, never fetched from the hostile host.
- A relative `md_url` resolves against the catalogue URL (this is how the file:// snapshot works).
- A redirect from the catalogue origin to another origin is refused after one announced hop.
- A 404, a non-JSON body, and a timeout each raise `NetworkError`.
- A response that exceeds 5 MB (20 MB for the catalogue) raises `NetworkError` before the body is fully buffered; a URL with a username or password is refused.
- A catalogue with no `taxonomy.json` (404) loads with a warning, and vocabulary is derived from its entries plus `any` and the fixed stages.

Practice verification (Review Focus 2 and 3):
- A valid snapshot file returns the catalogue `content_hash` and its raw-bytes `file_sha256`.
- A file whose frontmatter `id` differs, whose `version` differs, or whose body was changed raises `IntegrityError`.
- A `version` containing `../` raises `IntegrityError` before any path is built.
- A catalogue `md_url` with a scheme other than `http`, `https` or `file` raises `ConfigError`.

- [ ] **Step 2: Run and confirm red**

Run: `bun test packages/cli/tests/catalog.test.ts`
Expected: fails because the modules do not exist.

- [ ] **Step 3: Implement**

`createTransport` follows redirects manually (max 4), refuses any hop whose origin differs from the catalogue origin, names each host on stderr, applies `AbortSignal.timeout`, rejects URLs with userinfo, and streams the body with a byte cap (5 MB per file, 20 MB for the catalogue). `file:` catalogues read local files and are documented as local/test-only. `loadCatalog` fetches `catalog.json`; then attempts `new URL('taxonomy.json', catalogUrl)` and treats a 404 or a parse failure as a warning with a catalogue-derived vocabulary. `verifyPractice` parses the Markdown, checks `id` and `version` against the entry, recomputes `content_hash` with the shared function, parses rules, and returns both hashes. It never writes.

- [ ] **Step 4: Run and confirm green**

Run: `bun test packages/cli/tests/catalog.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/cli/src/lib/transport.ts packages/cli/src/lib/catalog.ts packages/cli/tests/catalog.test.ts packages/cli/tests/fixtures/synthetic packages/cli/package.json
git commit -m "feat(cli): catalogue loader with same-origin fetch and hash verification"
```

---

### Task 5: Selection, supersession and effective project config

**Files:**
- Create: `packages/cli/src/lib/resolve.ts`, `packages/cli/tests/resolve.test.ts`
- Create: synthetic catalogue fixtures for deprecated chains, cycles and draft successors

**Interfaces:**
- Produces: `resolveSelection(m: Manifest, cat: LoadedCatalog): Resolution`; `domainMatches(domain, filter): boolean`; `roleMatches(roles, filter): boolean`; `stageMatches(stages, filters): boolean`; `type Resolution = { practices: ResolvedPractice[]; excluded: {id, reason}[]; warnings: string[]; superseded: {from,to}[] }`; `type ResolvedPractice = { entry: CatalogEntry; selectedBy: string[]; mode: Mode; tighten: number[]; enforce: Binding[] }`.

- [ ] **Step 1: Write the failing tests**

Filters:
- `D.SWE.*` matches `D.SWE` and `D.SWE.CLI`; does not match `D.SWEX`.
- Bare `D.SWE.CLI` matches only that domain.
- `any` role matches every role filter; another role does not.
- Stage filters are OR within the list; no stage filter means all stages.
- No domain, role or stage filters select every status-eligible practice, with `selected_by: ["all"]`.
- `include` selects a practice the filters miss, and a `draft` under `channel: adopted`.
- `exclude` removes a practice the filters select.
- `mode = "off"` removes a practice even without an `exclude` entry.

Status and supersession:
- `channel: adopted` keeps adopted and drops draft; `include-draft` keeps both.
- A deprecated practice follows `superseded_by`; the successor records `superseded:<old id>` in `selected_by`, merged with its own reasons.
- A two-hop chain resolves to the final successor.
- A cycle, and a deprecated explicit include with no successor, throw `ConfigError`.
- A filter-selected deprecated practice with no successor is dropped with a warning.
- A successor with `status: draft` under `channel: adopted` is kept and warns that the successor is draft.

Effective config:
- Defaults are `mode: enforce`, empty `tighten`, empty `enforce`.
- `tighten` and `enforce` copy from the manifest; `selected_by` order is explicit, superseded, domain, all.
- A practice table for a practice not selected produces a warning, not a failure.

- [ ] **Step 2: Run and confirm red**

Run: `bun test packages/cli/tests/resolve.test.ts`
Expected: fails because the module does not exist.

- [ ] **Step 3: Implement**

Selection is a pure function over the catalogue and taxonomy. Build the candidate set, apply include/exclude/off, then status and supersession. Use an iterative chain walk with a visited set. Compute `selectedBy` from the filters that actually matched, plus `explicit` and `superseded:<id>`. Sort practices by ID.

- [ ] **Step 4: Run and confirm green**

Run: `bun test packages/cli/tests/resolve.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/cli/src/lib/resolve.ts packages/cli/tests/resolve.test.ts packages/cli/tests/fixtures/synthetic
git commit -m "feat(cli): practice selection, supersession and effective config"
```

---

### Task 6: Lock planner, builder and serializer

**Files:**
- Create: `packages/cli/src/lib/lock.ts`, `packages/cli/tests/lock.test.ts`
- Modify: `packages/cli/src/lib/manifest.ts` if shared types need re-export

**Interfaces:**
- Produces: `planLock(opts: PlanLockOptions): Promise<LockPlan>`; `applyLock(plan: LockPlan, root: string): LockApplyResult`; `readLock(root: string): Promise<Lock>`; `serializeLock(lock: Lock): string`; `locksEqual(a: Lock, b: Lock, opts?: {ignoreCatalogMetadata?: boolean}): boolean`; types `Lock`, `LockedPractice`, `LockPlan`, `LockApplyResult`.
- `PlanLockOptions = {root, manifest, manifestRaw, catalog, resolution, existing: Lock | null, transport, upgrade: boolean, upgradePractice?: string, allowMajor: boolean}`.

- [ ] **Step 1: Write the failing tests**

Lock shape:
- From the snapshot, the lock has `lockfileVersion: 1`, the manifest hash, catalogue metadata, practices sorted by ID, and the spec's fields for every practice.
- `vendored` is `.agentpractices/BP-NNNN@<version>.md`; `rules` are `[{n,keyword}]`; `file_sha256` is the raw Markdown hash; `content_hash` is the catalogue's value.
- `selected_by` ordering matches the contract; `waivers` are copied, sorted and include `reason`.

Determinism:
- Two plans from the same inputs serialize byte-identically.
- Key order is sorted recursively; indent is two spaces; one trailing newline.

Retention and upgrade:
- Without `--upgrade`, a still-selected practice with a verified vendored file keeps its locked version even when the catalogue has a newer one.
- A newly selected practice is fetched at the catalogue version.
- `--upgrade` moves patch and minor; a major move throws `StaleError` unless `allowMajor`.
- With `allowMajor`, the plan removes that practice's `tighten`, `enforce` and waivers from the proposed manifest and reports each removal.
- A catalogue version older than the locked version throws `IntegrityError`.
- Same version but a different upstream `content_hash` throws `IntegrityError` when the practice is refreshed.

Apply order and failure recovery:
- `applyLock` writes every new vendored file, then the lock, then prunes files unreferenced by the new lock. Never delete a file the old lock references before the new lock is written.
- A simulated failure while writing a vendored file leaves the old lock and every file it references intact; a simulated prune failure leaves extra files and warns, with the new lock consistent.
- A re-run after a partial failure converges to the same lock.

Churn control:
- When the catalogue content identity is unchanged, the plan preserves the existing `catalog.generated` and `taxonomy_version`.
- When a practice version changes, `generated` takes the new catalogue value.

- [ ] **Step 2: Run and confirm red**

Run: `bun test packages/cli/tests/lock.test.ts`
Expected: fails because the module does not exist.

- [ ] **Step 3: Implement**

`planLock` resolves versions, fetches only what it needs, verifies every fetched practice with `verifyPractice`, and builds the lock in memory. `applyLock` writes vendored files atomically, writes the lock with `canonicalJson`, and only then prunes files unreferenced by the new lock; a prune failure is a warning, not a rollback. It returns `{changed, added, removed, upgraded, kept, fetched, manifest}` so commands can report and, for a major upgrade, write the rewritten manifest in the same transaction. The manifest is written first; if the lock apply then fails, restore the previous manifest bytes and leave the old lock and its files untouched.

- [ ] **Step 4: Run and confirm green**

Run: `bun test packages/cli/tests/lock.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/cli/src/lib/lock.ts packages/cli/tests/lock.test.ts
git commit -m "feat(cli): deterministic lock planner and serializer"
```

---

### Task 7: Vendored files and `sync`

**Files:**
- Create: `packages/cli/src/lib/vendored.ts`, `packages/cli/src/lib/commands/sync.ts`, `packages/cli/tests/vendored.test.ts`, `packages/cli/tests/sync.test.ts`
- Modify: `packages/cli/src/cli.ts` (wire `sync`)

**Interfaces:**
- Produces: `vendoredPath(id: string, version: string): string`; `readVendored(root: string, lock: Lock, id: string): Promise<{raw: string; sha: string}>`; `writeVendored(root: string, id: string, version: string, raw: string): Promise<void>`; `pruneVendored(root: string, lock: Lock): Promise<string[]>`; `planSync(opts): Promise<SyncPlan>`; `applySync(plan, root): Promise<SyncResult>`.
- Safe path rules: `vendoredPath` validates `^BP-\d{4}$` and `^\d+\.\d+\.\d+$`; reads use `lstat` and reject symlinks; writes go to a temp file in `.agentpractices/` and rename.

- [ ] **Step 1: Write the failing tests**

Vendored safety (Review Focus 3):
- `vendoredPath('BP-0042', '1.2.0')` is `.agentpractices/BP-0042@1.2.0.md`.
- `vendoredPath('BP-0042', '../../etc/passwd')` throws.
- A symlinked vendored file is refused with `IntegrityError`.
- Writing is atomic: a failed verification leaves the existing file unchanged.

Sync plan:
- Missing file, frozen: one integrity problem, no fetch.
- Missing file, online: fetch, verify `id`/`version`/`content_hash`, write; `file_sha256` matches.
- Existing correct file: kept, not fetched (the fake transport records zero calls).
- A lock edited to carry a matching `file_sha256` for a tampered file fails integrity; sync does not adopt the tampered bytes.
- Corrupt file: online refetches and repairs; frozen fails integrity.
- Upstream serves a different version at the old `md_url`: integrity failure, existing file untouched.
- Unreferenced `BP-*.md` deleted; an unknown file (e.g. `README.md`) preserved.
- `--dry-run` reports without writing or deleting.
- A manifest hash mismatch prints a warning to stderr but syncs the lock anyway.

- [ ] **Step 2: Run and confirm red**

Run: `bun test packages/cli/tests/vendored.test.ts packages/cli/tests/sync.test.ts`
Expected: fails because the modules do not exist.

- [ ] **Step 3: Implement**

`planSync` reads the lock, verifies each expected file against both `file_sha256` and a recomputed `content_hash`/`rules`, fetches only missing/corrupt ones (online), and collects deletions. A file that matches `file_sha256` but not `content_hash` is integrity failure, not a repair target. `applySync` writes fetched files, then deletes unreferenced ones. `sync --frozen` never constructs a transport.

- [ ] **Step 4: Run and confirm green**

Run: `bun test packages/cli/tests/vendored.test.ts packages/cli/tests/sync.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/cli/src/lib/vendored.ts packages/cli/src/lib/commands/sync.ts packages/cli/src/cli.ts packages/cli/tests
git commit -m "feat(cli): vendored files and sync with frozen mode"
```

---

### Task 8: `lock` command

**Files:**
- Create: `packages/cli/src/lib/commands/lock.ts`
- Create: `packages/cli/tests/lock-command.test.ts`
- Modify: `packages/cli/src/cli.ts` (wire `lock`)

**Interfaces:**
- Produces: `runLock(opts: {root, upgrade, upgradePractice?, allowMajor, locked, dryRun, json, quiet, transport, timeoutMs}): Promise<LockCommandResult>`.

- [ ] **Step 1: Write the failing tests**

- `lock` on a temp repo with a file:// catalogue writes the manifest's lock and vendored files, and reports counts.
- A second `lock` is a no-op: lock bytes unchanged, no write.
- `--dry-run` writes nothing, including vendored files.
- `--locked` with an up-to-date lock exits `0` and writes nothing.
- `--locked` after a manifest edit exits `2` and writes nothing.
- `--upgrade` moves a patch/minor practice; `--upgrade-practice` moves only the named one.
- A major move without `--allow major` exits `2`; with it, the manifest loses that practice's tighten/enforce/waivers and the removals are printed.
- Integrity failures (wrong served version, hash mismatch) exit `3`; nothing is written.
- `--json` shape matches the contract.

- [ ] **Step 2: Run and confirm red**

Run: `bun test packages/cli/tests/lock-command.test.ts`
Expected: fails because the module does not exist.

- [ ] **Step 3: Implement**

`runLock` reads the manifest and existing lock, loads the catalogue and taxonomy, resolves selection, calls `planLock`, and either applies it or compares it. `--locked` implies no writes and compares with `locksEqual(..., {ignoreCatalogMetadata:true})`. `--upgrade` and `--upgrade-practice` are mutually exclusive with `--locked`. On a major upgrade that removes config, write the proposed manifest before the lock in the same transaction; if the manifest write fails, write nothing.

- [ ] **Step 4: Run and confirm green**

Run: `bun test packages/cli/tests/lock-command.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/cli/src/lib/commands/lock.ts packages/cli/tests/lock-command.test.ts packages/cli/src/cli.ts
git commit -m "feat(cli): lock command with preserve, upgrade and locked modes"
```

---

### Task 9: `check` command

**Files:**
- Create: `packages/cli/src/lib/commands/check.ts`, `packages/cli/tests/check.test.ts`
- Modify: `packages/cli/src/cli.ts` (wire `check`)

**Interfaces:**
- Produces: `runCheck(opts: {root, locked, frozen, quiet, json, transport, timeoutMs}): Promise<CheckResult>`; `type CheckProblem = {code: string; severity: 'config'|'stale'|'integrity'; message: string}`; `type CheckResult = {ok: boolean; exitCode: 0|1|2|3; problems: CheckProblem[]; frozen: boolean}`.

- [ ] **Step 1: Write the failing tests**

Local integrity:
- A correct repo exits `0`.
- A tampered vendored file, a missing vendored file, or a `vendored` path in the lock that does not match the ID/version exits `3`.
- A lock edited to carry a matching `file_sha256` for a tampered vendored file still exits `3`, because `check` recomputes `content_hash` and `rules` from the vendored bytes (Review Focus 1).
- A lock whose `rules` differ from the rules parsed out of the vendored file exits `3`.
- A lock whose `manifest_sha256` does not match the manifest exits `2`.

Config (Review Focus 5):
- An expired waiver exits `1`.
- A waiver on a SHOULD rule exits `1`.
- A binding to a missing rule exits `1`.
- `tighten` on a MUST rule exits `1`.
- `exclude` without mode off and reason exits `1`.
- A malformed lock exits `1`.

Online stale (Review Focus 1 and 4):
- A new practice matching the filters exits `2`.
- A practice no longer matching the filters exits `2`.
- A locked practice now deprecated with a successor exits `2`.
- A patch update with policy `auto` exits `2`.
- The same patch with policy `pr` exits `0` and reports an informational line.
- A major update with policy `manual` exits `0`.
- Same version and a different upstream `content_hash` exits `3`.
- A catalogue version older than the locked version exits `3`.
- A locked practice missing from the catalogue exits `3`.

Modes:
- `--frozen` makes zero transport calls (inject a transport that throws) and still applies local checks.
- `--quiet` suppresses the success line and warnings; errors still print.
- Problems are all reported, and exit precedence is `3 > 1 > 2`.
- `--json` shape and `exitCode` match the process exit.

- [ ] **Step 2: Run and confirm red**

Run: `bun test packages/cli/tests/check.test.ts`
Expected: fails because the module does not exist.

- [ ] **Step 3: Implement**

Local check reads manifest, lock and vendored files; validates `manifest_sha256`, lock shape, config references, waivers and excluded practices. For every vendored file it recomputes `file_sha256`, `content_hash` and `rules` and compares all three to the lock, so a lock edited to match a tampered file still fails. Online check loads the catalogue (and taxonomy when present), validates filter vocabulary, resolves selection, compares the ID set, and applies the update-policy test per locked practice. `--frozen` skips the online half. Render human output one problem per line (`E_CODE message`), then a summary; JSON follows the contract.

- [ ] **Step 4: Run and confirm green**

Run: `bun test packages/cli/tests/check.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/cli/src/lib/commands/check.ts packages/cli/tests/check.test.ts packages/cli/src/cli.ts
git commit -m "feat(cli): check with config, stale and integrity exit codes"
```

---

### Task 10: `add` and `remove`

**Files:**
- Create: `packages/cli/src/lib/commands/add.ts`, `packages/cli/src/lib/commands/remove.ts`, `packages/cli/tests/add-remove.test.ts`
- Modify: `packages/cli/src/cli.ts` (wire both)

**Interfaces:**
- Produces: `runAdd(opts): Promise<AddResult>`; `runRemove(opts): Promise<RemoveResult>`; shared `commitManifestChange(opts): Promise<LockPlan>` that plans before writing.

- [ ] **Step 1: Write the failing tests**

`add <id>`:
- Appends to `[select].include` in order, dedupes, relocks and vendors.
- A new practice is fetched and locked; an already-locked practice keeps its version.
- `--mode advise` sets the practice table; `--bind 2=lint:cli` appends to `enforce`.
- A binding to a missing rule, a bad check format, or a non-existent ID leaves every file unchanged and exits `1`.
- An excluded ID is a config conflict: exit `1`, no writes.
- A deprecated ID follows its successor in the lock and records `superseded:<old>`.

`add --domain|--role|--stage`:
- Appends the filter, relocks, and reports newly selected IDs.
- An unknown domain/role/stage exits `1` and writes nothing.
- No IDs and no filters exits `2`.

`remove <id>`:
- An explicit-only practice is removed from include; no exclude entry.
- A filter-selected practice requires `--reason`; adds it to `exclude` and sets `mode = "off"` with the reason.
- Without `--reason` when required: exit `2`, no writes.
- An ID that is neither included nor selected exits `1`, no writes.
- Removing one ID keeps other include entries and unrelated practice tables.
- Both commands support `--dry-run` (no writes) and `--json`.

Transaction:
- A transport failure during the relock leaves the manifest, lock and vendored files byte-identical.

- [ ] **Step 2: Run and confirm red**

Run: `bun test packages/cli/tests/add-remove.test.ts`
Expected: fails because the modules do not exist.

- [ ] **Step 3: Implement**

Both commands render the proposed manifest in memory, call `planLock`, and write only after a full plan. `add` rejects an ID present in `exclude`. `remove` decides between include-only and exclude+off from the existing lock's `selected_by` and the manifest's filters; when unsure, it resolves the catalogue. `commitManifestChange` writes the manifest first, then applies the lock; if the lock apply fails, restore the previous manifest bytes.

- [ ] **Step 4: Run and confirm green**

Run: `bun test packages/cli/tests/add-remove.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/cli/src/lib/commands/add.ts packages/cli/src/lib/commands/remove.ts packages/cli/tests/add-remove.test.ts packages/cli/src/cli.ts
git commit -m "feat(cli): add and remove with transactional relock"
```

---

### Task 11: `init`

**Files:**
- Create: `packages/cli/src/lib/commands/init.ts`, `packages/cli/tests/init.test.ts`
- Modify: `packages/cli/src/cli.ts` (wire `init`)

**Interfaces:**
- Produces: `inspectRepo(root: string): ProposedSelect`; `runInit(opts): Promise<InitResult>`.
- `ProposedSelect` is `{domains: string[]; roles: string[]; stage: Stage[]; channel: 'include-draft'}`.

- [ ] **Step 1: Write the failing tests**

Inspection:
- A repo with `package.json` → includes `D.SWE.*`.
- A repo with `AGENTS.md` or `CLAUDE.md` → includes `D.AGT.*`.
- A repo with `.github/workflows/` → includes `D.OPS.*` and `operate` stage.
- A repo with `SECURITY.md` → includes `D.SEC.*`.
- An empty repo still gets `D.AGT.*`.
- Domains are sorted and unique.

Init:
- Writes `agentpractices.toml`, `agentpractices.lock.json` and `.agentpractices/*.md`; the manifest has `channel = "include-draft"` and the detected filters.
- Refuses to run when the manifest or lock exists: exit `1`, no writes.
- `--dry-run` prints the manifest and practice list, writes nothing.
- A fetch or verification failure leaves no manifest, lock or `.agentpractices/` entries.
- `--pr` exits `2` with "phase 2" and writes nothing.
- `--json` shape matches the contract.

- [ ] **Step 2: Run and confirm red**

Run: `bun test packages/cli/tests/init.test.ts`
Expected: fails because the module does not exist.

- [ ] **Step 3: Implement**

`inspectRepo` checks for the marker files above. `runInit` renders the manifest, plans the lock against an empty existing lock, and applies manifest, vendored files and lock in that order. If any step fails, remove what this run created; never touch pre-existing files.

- [ ] **Step 4: Run and confirm green**

Run: `bun test packages/cli/tests/init.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/cli/src/lib/commands/init.ts packages/cli/tests/init.test.ts packages/cli/src/cli.ts
git commit -m "feat(cli): init with repo inspection and transactional lock"
```

---

### Task 12: End-to-end CLI contract

**Files:**
- Modify: `packages/cli/tests/cli-e2e.test.ts`
- Create: `packages/cli/tests/fixtures/e2e/` (a temp-repo builder in the test, no committed state)

**Interfaces:**
- Consumes every command from Tasks 7–11.

- [ ] **Step 1: Write the failing tests**

Spawn `bun packages/cli/src/cli.ts` against a temp repo whose `agentpractices.toml` points at a `file://` copy of the snapshot:
- `init` → `add BP-0001 --bind 2=reviewer` → `lock` → `sync` → `check` exits `0`.
- Tamper the vendored file → `check` exits `3`; `sync` repairs it; `check` exits `0`.
- Edit a manifest comment / add an include → `check` exits `2`; `lock` fixes it.
- `check --frozen` on a repo with a tampered vendored file exits `3` with no transport access.
- `check --quiet` prints nothing on success.
- Every command's `--json` output parses and has `command`.

- [ ] **Step 2: Run and confirm red**

Run: `bun test packages/cli/tests/cli-e2e.test.ts`
Expected: fails until the commands are wired.

- [ ] **Step 3: Implement any missing dispatch or output details**

Do not add new behaviour; fix only what the end-to-end tests expose.

- [ ] **Step 4: Run and confirm green**

Run: `bun test packages/cli/tests/cli-e2e.test.ts`
Expected: PASS, with no public network access.

- [ ] **Step 5: Commit**

```bash
git add packages/cli/tests/cli-e2e.test.ts
git commit -m "test(cli): end-to-end command contract"
```

---

### Task 13: Build, bundle and the `use-practices` plugin

**Files:**
- Create: `scripts/build-cli.ts`, `plugins/use-practices/.claude-plugin/plugin.json`, `plugins/use-practices/skills/use-practices/SKILL.md`, `plugins/use-practices/skills/use-practices/scripts/agentpractices.js`
- Create: `plugins/use-practices/skills/use-practices/evals/{run.ts,tasks.md,rubric.md}`
- Create: `tests/use-practices.test.ts`
- Modify: `.claude-plugin/marketplace.json`, root `package.json` (`evals` includes the new runner), `bun.lock`

**Interfaces:**
- Produces: `bun scripts/build-cli.ts` writes `packages/cli/dist/cli.js` with a `#!/usr/bin/env bun` banner and copies it to the plugin's `scripts/agentpractices.js`; `bun scripts/build-cli.ts --check` builds into a temp dir and exits `1` if the committed copies differ.

- [ ] **Step 1: Write the failing tests**

`tests/use-practices.test.ts`:
- Marketplace has a `use-practices` entry sourced at `./plugins/use-practices`.
- Plugin `name`, skill frontmatter `name`, CLI package `name` and skill metadata version agree with `1.0.0`.
- Every `bun` command line in `SKILL.md` uses `<skill base directory>/scripts/agentpractices.js`.
- `SKILL.md` contains the citation form `BP-NNNN rN`, the reviewer conformance table columns, "Only Ratchet runs update", "branch" and "pull request", and the sentence that the lock and `.agentpractices/` are never edited by hand.
- The skill description contains `USE WHEN`, is at most 1024 characters, and the skill declares Bun compatibility.
- The committed bundle exists, runs `--version` and exits `0`, and matches a fresh `bun scripts/build-cli.ts --check`.
- The bundle's default catalogue host is `agentpractices.dev`; no telemetry host appears.

Eval runner:
- It is listed in the root `evals` script.
- It creates temp repos and runs `init`, `add`, `lock`, `sync`, `check`, `remove` against the file:// snapshot; all steps pass with the expected exit codes.

- [ ] **Step 2: Run and confirm red**

Run: `bun test tests/use-practices.test.ts`
Expected: fails because the plugin and build script do not exist.

- [ ] **Step 3: Implement the build script and plugin**

`scripts/build-cli.ts` uses `Bun.build({entrypoints:['packages/cli/src/cli.ts'], target:'bun', format:'esm', outdir, minify:false})`, prepends the shebang, and writes both copies. The plugin manifest is `create-practice`-shaped with `version: "1.0.0"`, display name `Use Practices`, homepage `https://agentpractices.dev/`, repository and MIT.

The skill content must cover:
- Adopt: `init`, then add the CI line manually in phase 1.
- Add/remove: branch only, PR only.
- Lock/sync/check: when each is run, `--frozen` for worktree/CI, exit codes.
- Citing: `BP-NNNN rN` at the locked version.
- Reviewer conformance table: `Rule | Result | Evidence`, results `met`, `waived`, `not applicable`.
- Role limits: only Ratchet runs `update` (phase 2); all roles may run `check`, `sync --frozen`, and later `prime`, `show`, `bindings`, `why`, `tree`, `outdated`.
- Never edit `agentpractices.lock.json` or `.agentpractices/` directly.

- [ ] **Step 4: Run and confirm green**

Run: `bun scripts/build-cli.ts && bun test tests/use-practices.test.ts && bun run evals`
Expected: PASS, including the new eval runner.

- [ ] **Step 5: Commit**

```bash
git add scripts/build-cli.ts plugins/use-practices tests/use-practices.test.ts .claude-plugin/marketplace.json package.json bun.lock
git commit -m "feat(plugin): use-practices skill with bundled CLI"
```

---

### Task 14: npm package, release binary, docs and final verification

**Files:**
- Create: `packages/cli/README.md`, `.github/workflows/release.yml`
- Modify: `packages/cli/package.json` (bin, files, publishConfig, devDependency), `README.md`, `src/content/docs/how-agents-use-this-site.md`, `CHANGELOG.md`
- Modify: `tests/workflow.test.ts` (include `release.yml` in the least-privilege/SHA-pin test)
- Create: `docs/superpowers/specs/2026-12-06-agentpractices-lock-file-design.md` (the principal's spec export)

- [ ] **Step 1: Write the failing tests**

- `packages/cli/package.json` has `name: "agentpractices"`, `version: "1.0.0"`, `bin.agentpractices` pointing at a built file, `files: ["dist", "README.md"]`, `publishConfig.access: "public"`, and `engines.bun`.
- `npm pack --dry-run` in `packages/cli` lists `dist/cli.js`, `README.md` and `package.json`, and no test or fixture files.
- `release.yml` parses, has `permissions: {}`, per-job permissions, SHA-pinned `uses`, a Trusted Publishing step (`id-token: write`, `actions/setup-node`, no `NPM_TOKEN`), `bun build --compile` for `bun-linux-x64`, `bun-linux-arm64`, `bun-darwin-x64` and `bun-darwin-arm64`, and a tag guard that the tag equals `v${package.version}`.
- The site's plugin table and README list `use-practices` with its install command.
- `CHANGELOG.md` has an Unreleased bullet for `use-practices 1.0.0` and the CLI.

- [ ] **Step 2: Run and confirm red**

Run: `bun test tests/workflow.test.ts && npm pack --dry-run --json --prefix packages/cli`
Expected: fails until the package metadata and workflow exist.

- [ ] **Step 3: Implement the package, workflow and docs**

README: commands, flags, exit codes, JSON schemas, the manifest/lock/vendored layout, hash semantics, the `file:` test hook, and the release channels. Release workflow: tag check, `bun install --frozen-lockfile`, `bun test`, `bun run verify`, `bun scripts/build-cli.ts --check`, `npm publish --provenance --access public` from `packages/cli` over Trusted Publishing, then a matrix of `bun build --compile` and `gh release upload`. Document the trusted publisher setup and the first-publish bootstrap in the plan's decisions.

- [ ] **Step 4: Run full verification**

Run:

```bash
bun run verify
```

Expected: PASS — tests (including the new CLI suites and plugin conformance), evals, check, duplicates, build, linkcheck, versions, security.

- [ ] **Step 5: Commit**

```bash
git add packages/cli/README.md packages/cli/package.json .github/workflows/release.yml README.md src/content/docs/how-agents-use-this-site.md CHANGELOG.md tests/workflow.test.ts docs/superpowers/specs
git commit -m "feat: publish the CLI to npm and releases, and document use-practices"
```

---

## Acceptance Criteria

- `bun test` passes with no internet access.
- `bun run verify` passes.
- `init`, `add`, `remove`, `lock`, `sync` and `check` work end to end against a file:// catalogue.
- `check` returns `0/1/2/3` exactly as the spec's table says, with `3 > 1 > 2` precedence.
- A same-version upstream hash change, a tampered vendored file, a wrong served version, and a path-traversal identifier are all caught.
- The lock is deterministic, sorted and stable across unrelated catalogue timestamps.
- The plugin installs from the marketplace and its skill runs the bundled CLI; every mutating instruction goes through the CLI.
- `bun scripts/build-cli.ts --check` is part of CI; the committed bundle cannot drift from source.
- `npm pack --dry-run` and a local `bun build --compile` both succeed.
- The PR references the issue, passes the template gate, and leaves merge to the owner.

## Out of Scope (Phase 2)

- `prime`, `update`, `outdated`, `tree`, `why`, `show`, `bindings`, `waive`.
- `init` touchpoints: SessionStart hook, CI workflow, `AGENTS.md` block, `CODEOWNERS`.
- `init --pr`, `update --pr`, and Ratchet automation.
- Catalogue changes: `hash_alg`, published file hash, parsed rules.
- Comment-preserving manifest edits.
- Dogfooding the lock in this repository.
- Filing the "pin governing practices" practice proposal (the principal runs that separately).
