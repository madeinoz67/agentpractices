# agentpractices

Pin the [agentpractices.dev](https://agentpractices.dev/) practices that govern a repository, vendor the exact versions agents read, and gate CI on a stale, tampered or expired state.

A project declares the practices that govern it in a hand-edited manifest, `agentpractices.toml`. The CLI resolves that manifest into a generated lock, `agentpractices.lock.json`, and pinned Markdown in `.agentpractices/BP-NNNN@<version>.md`. Agents read the pinned copies, never the live site.

```sh
bunx agentpractices@1.2.0 init
git add agentpractices.toml agentpractices.lock.json .agentpractices .gitattributes
```

`init` also adds `.gitattributes` lines so the byte-hashed files keep LF on every platform.

Phase 1 ships six commands: `init`, `add`, `remove`, `lock`, `sync` and `check`. `prime`, `update`, `outdated`, `tree`, `why`, `show`, `bindings` and `waive` are phase 2.

## Commands

| Command | Does |
| --- | --- |
| `init [--catalog <url>] [--dry-run]` | Inspect the repository, write the manifest, vendor the selected practices, write the lock and add `.gitattributes` LF rules |
| `add <id…> [--mode enforce\|advise] [--bind <rule>=<check>]` | Add practices to `[select].include`, set the mode and add bindings, then relock. A deprecated practice cannot take `--mode` or `--bind`; configure its successor |
| `add --domain <d> \| --role <r> \| --stage <s>` | Widen the selection filters, relock, and report what newly resolved |
| `remove <id…> [--reason <text>]` | Drop explicit includes; when a filter still selects the practice, add it to `exclude` with `mode = "off"` and the reason. On a blueprint it also drops the `select.blueprints` entry and the tuning table. It also removes the practice's waivers |
| `lock [--upgrade] [--upgrade-practice <id>] [--allow major] [--locked]` | Resolve the manifest into the lock; `--locked` writes nothing and fails when the lock would change. An unreadable existing lock is rebuilt with a warning |
| `sync [--frozen]` | Make `.agentpractices/` match the lock; `--frozen` works offline and never fetches |
| `check [--locked\|--frozen] [--quiet]` | Validate the lock, the vendored bytes, bindings, waivers and catalogue freshness. Never writes |

Global flags: `--json`, `-q`/`--quiet`, `--dry-run` (for mutating commands), `--timeout <ms>`, `--root <dir>`, `-h`/`--help`, `--version`, `--plain`.

`check --locked` is an explicit alias for the default online check. `check --frozen` is the offline mode.

`lock --upgrade` moves a level unless its `[update]` policy is `manual`; a manual major needs `--allow major`. A skipped manual update is reported, not failed. The phase 2 `update` command applies the same policy through pull requests.

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Success |
| `1` | Config error, network failure or general failure |
| `2` | Stale lock; also a usage error (stderr distinguishes) |
| `3` | Integrity failure: a hash mismatch, or a changed hash under an unchanged version |

`check` reports every problem and exits by priority `3 > 1 > 2 > 0`. An integrity failure blocks agent work until a person reviews it.

## JSON output

Every command supports `--json` on stdout. Failures print `{"error":{"kind","message","exitCode"}}` to stderr.

| Command | Shape |
| --- | --- |
| `init` | `{command, manifest, lock, practices:[{id,version,vendored}], dryRun}` |
| `add` | `{command, added:[id], newlySelected:[id], manifestChanged, lock:{added,removed,upgraded,kept}, dryRun}` |
| `remove` | `{command, removed:[id], excluded:[id], lock:{added,removed,upgraded,kept}, dryRun}` |
| `lock` | `{command, changed, added:[id], removed:[id], upgraded:[id], kept:[id], practices:[{id,version}], dryRun}` |
| `sync` | `{command, fetched:[id], deleted:[path], kept:[id], verified:[id], dryRun}` |
| `check` | `{command, ok, exitCode, problems:[{code,severity,message}], frozen}` |

`check` problems carry severity `config`, `stale`, `integrity` or `info`. `info` never changes the exit code: a `review_by` that has passed, or a patch/minor update whose policy is not `auto`.

## The manifest and the lock

The manifest is hand-edited intent:

```toml
schema  = 1
catalog = "https://agentpractices.dev/catalog.json"
channel = "include-draft"

[select]
domains = ["D.AGT.*", "D.SWE.CLI"]
roles   = ["implementer", "reviewer"]
stage   = ["plan", "build", "verify"]

[update]
patch = "auto"
minor = "pr"
major = "manual"

[practice."BP-0042"]
mode    = "enforce"
tighten = [4]
enforce = [{ rule = 2, check = "lint:cli-exit-codes" }]

[[waiver]]
practice    = "BP-0042"
rule        = 3
reason      = "Legacy exit code 2 kept for v1 compatibility"
expires     = "2027-03-31"
approved_by = "madeinoz67"
```

### Blueprints (`select.blueprints`)

A blueprint assembles other practices into one working system. Listing it in `select.blueprints` installs its members, not only its page; a blueprint reached through `include` or a filter locks its page only and keeps the missing-member warning.

```toml
[select]
blueprints = ["BP-0195"]

[blueprint."BP-0195"]
phase = 2        # the stop: members with phase <= this install. Default 1.
optional = true  # also install optional members inside the stop. Default false.
```

- The defaults install each member with `need = "required"` and `phase` less than or equal to the stop. Members left out by the stop or the optional switch are not "missing" and warn nothing.
- A member shared by two blueprints installs once, `required` wins over `optional`, and `selected_by` records every admitting blueprint as `blueprint:BP-NNNN`.
- An excluded member is not installed; when it was `required`, one line names it and the recorded reason. A deprecated member follows its successor.
- On the `adopted` channel a `required` member that is still draft stops the lock with an error naming the member; add it to `select.include` to lock it explicitly (the same override a single practice has) or set `channel = "include-draft"`. A draft blueprint in `select.blueprints` counts as an explicit selection.
- The members always come from the blueprint version the lock will hold: a blueprint kept at an older version contributes the members of that version, read from its verified vendored page; a page that cannot be parsed is an error and nothing is written.
- `remove` on a blueprint drops its `select.blueprints` entry and its tuning table.
- A manifest that uses the new key needs CLI **1.2.0** or later; an older CLI stops with `select: unknown key blueprints`. Upgrade the CLI before adding the key.

The lock is generated, sorted and never hand-edited. It pins each practice's version, the catalogue's `content_hash`, the vendored file's `file_sha256`, the vendored path, the parsed `rules`, the effective `mode`, `tighten` and `enforce`, and the `selected_by` reasons. It records the catalogue's top-level metadata and `manifest_sha256`.

Protect `agentpractices.toml`, `agentpractices.lock.json` and `.agentpractices/` with CODEOWNERS; phase 1 `init` does not install that touchpoint. `add` and `remove` rewrite the manifest canonically; comments between tables are not preserved.

`content_hash` is **not** a hash of the raw bytes. It is `sha256:` + SHA-256 of a normalized JSON payload over the parsed frontmatter fields and body (title, description, domain, type, roles, stage, status, related, superseded_by, sources, body), exactly as the site computes it. The CLI recomputes it from the fetched Markdown and compares it to the catalogue. `file_sha256` is a separate SHA-256 of the exact vendored bytes, so a local edit is caught offline. `check` and `sync` recompute `content_hash` and `rules` from every vendored file, not only `file_sha256`, so editing one hash without the others fails. `check --frozen` is the offline gate: it verifies internal consistency and the lock against the manifest, but it cannot authenticate a lock and vendored file edited together. Run the online `check` in CI whenever the catalogue is reachable, and use `--frozen` for worktree setup and offline runs. A locked version that is behind the catalogue cannot be authenticated against the current catalogue; `check` reports that as informational (`W_UNAUTHENTICATED`), so keep the lock current, especially under `pr` and `manual` policies.

## Security

- Every fetch is same-origin with the catalogue URL. Redirects are followed manually, and every hop is checked.
- Bodies are capped at 5 MB each; the catalogue at 20 MB. URLs with embedded credentials are refused.
- Fetched content is never executed. Only JSON, TOML and YAML are parsed, with safe parsers.
- Practice IDs and versions are validated before a path is built; vendored reads reject symlinks and non-regular files.
- A fetched page whose frontmatter `id` or `version` does not match the catalogue entry is rejected before anything is written.

`file:` catalogues are accepted for local and test use. The default is `https://agentpractices.dev/catalog.json`.

## Release channels

The same build ships three ways at the same version as the `use-practices` plugin:

- npm: `bunx agentpractices@1.2.0`
- the `use-practices` Claude Code plugin (bundled single-file JS)
- compiled release binaries attached to GitHub releases, with a `SHA256SUMS` file

A release tag `v1.2.0` must match `packages/cli/package.json`'s version. Publishing uses npm Trusted Publishing (OIDC) from `release.yml`; configure the trusted publisher on npmjs.com. No long-lived npm token is used.

## Develop

```sh
bun install
bun test packages/cli/tests
bun scripts/build-cli.ts          # writes dist/cli.js and the plugin bundle
bun scripts/build-cli.ts --check  # fails when the committed plugin bundle is stale
```

Every source file starts with `author: Stephen Eaton`. The CLI is MIT licensed.
