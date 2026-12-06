# agentpractices lock file specification

Dec 6, 2026 · @Stephen Eaton

## Summary

A project declares the practices that govern it in a hand-edited manifest, `agentpractices.toml`. A generated lock, `agentpractices.lock.json`, pins each practice to an exact version and content hash. Agents read only the vendored copies the lock points to. CI fails when the lock is stale, tampered with, or carries an expired waiver. Ratchet applies catalogue updates as PRs, tiered by the semver level of each change.

**Placement rule:** a fact that is the same for every project belongs in the practice's frontmatter. A fact that depends on the project belongs in the manifest.

| Fact | Lives in | Notes |
| --- | --- | --- |
| id, title, domain, type, roles, stage, status, version, review dates, related, superseded\_by, sources | Practice frontmatter (exists today) | No change needed |
| Rule strength (MUST / SHOULD / MAY) | Practice body, per numbered rule (exists today) | Intrinsic to the rule |
| Which practices govern the repo | Manifest | Filters + explicit IDs |
| Enforcement mode and bindings | Manifest | `enforce`, `advise` or `off`, plus which check implements which rule |
| Tightening a SHOULD to a MUST | Manifest | Allowed. Loosening a MUST needs a dated waiver |
| Waivers | Manifest | Per rule, with reason, expiry and approver |
| Catalogue role → project agent mapping | Manifest | e.g. `reviewer` → Reviewer and Verifier |
| Update policy per semver level | Manifest | patch / minor / major |
| Resolved version, hashes, extracted rules, vendored path | Lock (generated) | Never hand-edited |

Correction to the earlier proposal: practices don't need a `severity` field. The `## Rules` list already gives every rule a bold MUST, SHOULD or MAY, which is the right intrinsic strength. What a project chooses is how strictly to enforce that strength, not the strength itself.

## Manifest: agentpractices.toml

The manifest sits at the repo root and is edited by hand. TOML because Bun parses it natively, so the CLI needs no dependencies. Any change to the manifest is a high-tier PR, because it changes what governs the agents.

| Key | Type | Required | Meaning |
| --- | --- | --- | --- |
| `schema` | integer | yes | Manifest schema version. Currently `1` |
| `catalog` | URL | yes | Catalogue index, normally `https://agentpractices.dev/catalog.json` |
| `channel` | `adopted` \| `include-draft` | no (default `adopted`) | Whether `draft` practices can be selected by filters |
| `[select].domains` | list of taxonomy codes, `*` suffix allowed | no | Domain filter, e.g. `D.AGT.*`, `D.SWE.CLI` |
| `[select].roles` | list of catalogue roles | no | A practice matches if any role matches; `any` always matches |
| `[select].stage` | list of `plan` \| `build` \| `verify` \| `operate` | no | A practice matches if any stage matches |
| `[select].include` | list of `BP-NNNN` | no | Always selected, even if filters miss it or it is `draft` |
| `[select].exclude` | list of `BP-NNNN` | no | Never selected. Each needs a reason in `[practice."BP-NNNN"]` with `mode = "off"` |
| `[update]` | `patch`/`minor`/`major` = `auto` \| `pr` \| `manual` | no (defaults `auto` / `pr` / `manual`) | How catalogue changes reach the lock |
| `[roles]` | catalogue role → list of project agent names | no | Lets `prime` give each agent only its practices |
| `[practice."BP-NNNN"].mode` | `enforce` \| `advise` \| `off` | no (default `enforce`) | `enforce`: an unmet MUST fails the check and SHOULDs warn. `advise`: everything only warns. `off`: excluded (needs `reason`) |
| `[practice."BP-NNNN"].tighten` | list of rule numbers | no | Treat these SHOULD rules as MUST in this repo |
| `[practice."BP-NNNN"].enforce` | list of `{ rule, check }` | no | Which check implements a rule: `ci:<job>`, `lint:<rule>`, `hook:<name>`, `test:<path>` or `reviewer` |
| `[[waiver]]` | `{ practice, rule, reason, expires, approved_by }` | no | Suspends one MUST rule until `expires`, which is at most 12 months away |

The only ways a project can loosen a MUST are a waiver, which expires, or `mode = "off"` with a reason. Both show up in the PR diff.

```toml
schema  = 1
catalog = "https://agentpractices.dev/catalog.json"
channel = "adopted"

[select]
domains = ["D.AGT.*", "D.SWE.CLI"]
roles   = ["orchestrator", "planner", "implementer", "reviewer"]
stage   = ["plan", "build", "verify"]
include = ["BP-0042"]
exclude = ["BP-0107"]

[update]
patch = "auto"
minor = "pr"
major = "manual"

[roles]
orchestrator = ["dispatcher"]
planner      = ["architect"]
implementer  = ["implementer"]
reviewer     = ["reviewer", "verifier"]

[practice."BP-0042"]
mode    = "enforce"
tighten = [4]
enforce = [
  { rule = 1, check = "ci:practices" },
  { rule = 2, check = "lint:cli-exit-codes" },
  { rule = 4, check = "reviewer" },
]

[practice."BP-0107"]
mode   = "off"
reason = "No network services in this repo"

[[waiver]]
practice    = "BP-0042"
rule        = 3
reason      = "Legacy exit code 2 kept for v1 compatibility"
expires     = "2027-03-31"
approved_by = "madeinoz67"
```

The IDs above are placeholders, not real catalogue entries.

## Lock file: agentpractices.lock.json

The CLI generates the lock and it is committed at the repo root. Neither people nor agents edit it by hand: `agentpractices check` fails if the lock doesn't match what the CLI would produce from the manifest and the vendored files. It's JSON with sorted keys and two-space indent, so diffs stay stable and readable in PRs.

Alongside the lock, the CLI vendors each practice's raw Markdown into `.agentpractices/BP-NNNN@<version>.md`, also committed. Agents read these pinned copies, never the live site.

| Field | Meaning |
| --- | --- |
| `lockfileVersion` | Lock schema version, currently `1` |
| `manifest_sha256` | Hash of `agentpractices.toml` at lock time. A mismatch means the manifest changed without a relock |
| `catalog.url`, `catalog.version`, `catalog.taxonomy_version`, `catalog.generated` | Copied from the catalogue's top-level fields, so you can see which snapshot was resolved |
| `practices.<id>.version` | Resolved practice version |
| `practices.<id>.status` | `adopted`, `draft` or `deprecated` at lock time |
| `practices.<id>.content_hash` | The catalogue's published hash for that version |
| `practices.<id>.file_sha256` | SHA-256 of the vendored file, computed by the CLI |
| `practices.<id>.vendored` | Path to the pinned copy |
| `practices.<id>.md_url` | Where it was fetched from |
| `practices.<id>.domain`, `roles`, `stage`, `review_by` | Copied so `prime` and `check` work offline |
| `practices.<id>.rules` | `[{ n, keyword }]` parsed from `## Rules`, used to validate rule references in the manifest |
| `practices.<id>.mode`, `tighten`, `enforce` | The effective project config, resolved from the manifest |
| `practices.<id>.selected_by` | Why it was selected: `explicit`, `domain:D.SWE.*`, `superseded:BP-NNNN` |
| `waivers` | The manifest's waivers, validated and copied |

```json
{
  "lockfileVersion": 1,
  "manifest_sha256": "3b1f…",
  "catalog": {
    "url": "https://agentpractices.dev/catalog.json",
    "version": 1,
    "taxonomy_version": "0.11.0",
    "generated": "2026-12-01T04:35:38.000Z"
  },
  "practices": {
    "BP-0042": {
      "version": "1.2.0",
      "status": "adopted",
      "content_hash": "9ac4…",
      "file_sha256": "e01d…",
      "vendored": ".agentpractices/BP-0042@1.2.0.md",
      "md_url": "https://agentpractices.dev/…/BP-0042.md",
      "domain": "D.SWE.CLI",
      "roles": ["implementer", "reviewer"],
      "stage": ["build", "verify"],
      "review_by": "2027-06-01",
      "rules": [
        { "n": 1, "keyword": "MUST" },
        { "n": 2, "keyword": "MUST" },
        { "n": 3, "keyword": "MUST" },
        { "n": 4, "keyword": "SHOULD" }
      ],
      "mode": "enforce",
      "tighten": [4],
      "enforce": [
        { "rule": 1, "check": "ci:practices" },
        { "rule": 2, "check": "lint:cli-exit-codes" },
        { "rule": 4, "check": "reviewer" }
      ],
      "selected_by": ["explicit", "domain:D.SWE.CLI"]
    }
  },
  "waivers": [
    { "practice": "BP-0042", "rule": 3, "expires": "2027-03-31", "approved_by": "madeinoz67" }
  ]
}
```

**Rule references.** A rule is cited as `BP-NNNN` rule *n* at the locked version. Rule numbers are stable because the version is pinned, so the lock needs no extra rule IDs from the catalogue.

## Resolution and update rules

**Resolution** (`agentpractices lock`) is deterministic: the same manifest and the same catalogue snapshot always produce the same lock.

1. Fetch `catalog.json` and record its top-level metadata.
2. Build the candidate set: practices matching the domain, role and stage filters, plus `include`, minus `exclude`.
3. Filter by status. `adopted` is kept. `draft` is kept only if it's explicitly included or `channel = "include-draft"`. `deprecated` follows the `superseded_by` chain to the current successor and records `selected_by: superseded:<old id>`. A deprecated practice with no successor is dropped with a warning, or fails the lock if it was explicitly included.
4. Fetch each `md_url`, compute `file_sha256`, check it against the catalogue's `content_hash`, and write the vendored copy.
5. Parse `## Rules` into `{ n, keyword }`. A rule with no bold MUST, SHOULD or MAY fails the lock.
6. Apply the manifest config. Every `enforce`, `tighten` and waiver reference must name an existing rule. `tighten` may only name SHOULD rules. A waiver may only name MUST rules, and its expiry must be in the future and no more than 12 months away.
7. Write the lock with sorted keys and remove vendored files no longer referenced.

**Updates** (`agentpractices update`) compare each locked version with the catalogue and apply the `[update]` policy. The semver meaning comes from the catalogue's own contributor rules: minor for added or relaxed rules, major for changed or removed rules, patch for wording, links and sources.

| Change | Default policy | Merge tier | Extra behaviour |
| --- | --- | --- | --- |
| Patch | `auto` | Low | No rule meaning changed, so bindings and waivers carry over |
| Minor | `pr` | Medium | New rules start unbound. Ratchet opens a conformance bead per new MUST |
| Major | `manual` | High (you) | All `enforce`, `tighten` and waiver entries for that practice are invalidated until re-confirmed, because rule numbers and meanings may have changed |
| Status → deprecated | `pr` | Medium | Swap to the `superseded_by` successor; bindings need re-confirming |
| Newly matches the filters | `pr` | Medium | New practices arrive as a PR, never silently |

**`check` outcomes** (run in CI and in worktree setup):

| Condition | Result | Exit code |
| --- | --- | --- |
| All in sync, no expired waivers | Pass | 0 |
| `review_by` passed on a locked practice | Warning only (a catalogue problem, not the project's) | 0 |
| Lock out of date with the manifest (`manifest_sha256` mismatch) or the catalogue has an update that policy says to apply | Fail: stale | 2 |
| Waiver expired, or a binding names a missing rule | Fail: config | 1 |
| Vendored file differs from `file_sha256`, or the same version now has a different `content_hash` upstream | Fail: integrity. Treat as tamper or an unversioned republish | 3 |

An integrity failure blocks all bot work in the repo until you look at it. A practice that changes without a version bump is exactly how an injected instruction would arrive.

## Mechanism: adding it to a project and wiring it in

One Bun CLI, `agentpractices`, does everything. It lives in the agentpractices repo and ships two ways: on npm for `bunx`, and as a single binary built with `bun build --compile` and attached to GitHub releases. A lock only helps if something reads it at each point where agents decide. So `init` installs five touchpoints, not just two files.

### Adopting it in a repo

1. **Run `bunx agentpractices init`.** It inspects the repo's languages, CI and existing agent files and proposes `[select]` filters. It then writes the manifest, resolves and vendors practices, writes the lock and installs the touchpoints below. `init --agent --pr` runs it without prompts and opens a PR, which is how Ratchet adopts existing repos in bulk.
2. **Review the PR.** It's high tier because it changes what governs the agents. Trim filters, set modes, and bind MUST rules to checks.
3. **Make the check required.** Add `agentpractices` to the branch ruleset's required checks.
4. **Done.** From then on, only `update` PRs and manifest edits change it.

### What `init` adds

| File | Purpose |
| --- | --- |
| `agentpractices.toml` | Manifest: intent, hand-edited |
| `agentpractices.lock.json` | Lock: resolved and pinned, generated |
| `.agentpractices/*.md` | Vendored, pinned practice text that agents read |
| `.github/workflows/agentpractices.yml` | CI gate running `check --frozen` |
| `.claude/settings.json` (merged, not overwritten) | SessionStart hook running `prime` |
| `AGENTS.md` managed block | Three-line pointer for any agent, including Codex |
| `CODEOWNERS` lines | Routes the manifest, lock and vendored files to you |

### The five touchpoints

| When | Who | Wiring | What it gives the agent |
| --- | --- | --- | --- |
| Session start | Every agent | SessionStart hook: `agentpractices prime --role $AGENTPRACTICES_ROLE` | Only the rules for its role and stage, from the vendored files, as a compact list: ID, title, numbered MUST and SHOULD rules, tightened ones marked, active waivers. Full pages via `agentpractices show BP-NNNN` |
| Worktree setup | Orca | Repo setup hook: `agentpractices check --frozen --quiet` | Refuses to start work on a stale or tampered lock |
| Planning | Architect | `apply-practices` skill | Cites the governing rules (`BP-NNNN` r*n*) in the spec and bead acceptance criteria |
| Review | Reviewer | `agentpractices bindings --check reviewer` + skill | Lists the rules bound to `reviewer`. The Reviewer produces a conformance table and posts the `practices` status |
| Merge | CI | Workflow job `agentpractices` | `check --frozen`, plus confirms every `ci:`, `lint:` and `test:` binding names a job, lint rule or test that exists |
| Maintenance | Ratchet | Weekly `agentpractices update --pr` | PRs per the update policy; a conformance bead per new MUST; flags `review_by` warnings upstream |

Each Orca bot sets `AGENTPRACTICES_ROLE` in its preamble or environment, for example `dispatcher`, `architect` or `implementer`. The manifest's `[roles]` table maps those names to catalogue roles, so the Implementer never sees orchestrator practices and context stays small.

### Example wiring

Claude Code hook, merged into `.claude/settings.json`:

```json
{
  "hooks": {
    "SessionStart": [
      { "hooks": [ { "type": "command", "command": "agentpractices prime --role \"${AGENTPRACTICES_ROLE:-implementer}\"" } ] }
    ]
  }
}
```

CI gate (pin the CLI to an exact version: it's in your supply chain):

```yaml
name: agentpractices
on: [pull_request]
jobs:
  agentpractices:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: oven-sh/setup-bun@v2
      - run: bunx agentpractices@1.0.0 check --frozen
```

`AGENTS.md` managed block:

```markdown
<!-- agentpractices:begin -->
This repo is governed by agentpractices.lock.json. At session start run
`agentpractices prime --role <your role>` and follow its MUST rules. Cite rules
as BP-NNNN rN in plans and PRs. Never edit the lock or .agentpractices/ by hand.
<!-- agentpractices:end -->
```

### CLI commands

The CLI follows uv's model. The manifest is to the lock what `pyproject.toml` is to `uv.lock`, and `.agentpractices/` plays the part of the environment. `add` and `remove` edit the manifest, relock and sync in one step, so a person or agent never edits the lock or the vendored files directly. It also mirrors uv's `--locked` / `--frozen` split. `--locked` fails if the lock would change. `--frozen` uses the lock as-is without checking the catalogue, so it works offline in CI and worktree hooks.

| Command | uv equivalent | Does |
| --- | --- | --- |
| `init [--agent] [--pr]` | `uv init` | Create the manifest, lock, vendored files and touchpoints |
| `add BP-NNNN [BP-NNNN…] [--mode enforce\|advise] [--bind <rule>=<check>]` | `uv add` | Add to `include`, set mode or bindings, relock, sync. Fails if a dependency or supersession conflicts |
| `add --domain D.SWE.* \| --role reviewer \| --stage verify` | `uv add` (groups) | Widen the selection filters, relock, sync, and print what newly resolved |
| `remove BP-NNNN [--reason <text>]` | `uv remove` | Drop from `include`. If a filter still selects it, adds it to `exclude` with `mode = "off"` and the reason. Then relock and sync |
| `lock [--upgrade] [--upgrade-practice BP-NNNN] [--locked]` | `uv lock` | Resolve the manifest into the lock. Upgrades stay within `[update]` policy unless overridden with `--allow major` |
| `sync [--frozen]` | `uv sync` | Make `.agentpractices/` match the lock exactly: fetch missing files, delete unreferenced ones, verify hashes |
| `check [--locked\|--frozen] [--quiet]` | `uv lock --check` | Validate sync, integrity, bindings and waivers. Exit codes 0/1/2/3 as above. Never writes |
| `update [--level patch\|minor\|major] [--pr]` | `uv lock --upgrade` + PR | Ratchet's entry point: apply catalogue changes per policy. `--pr` opens a branch and PR and never pushes to main |
| `outdated` | `uv tree --outdated` | Locked vs latest catalogue version per practice, with the semver level and any status change |
| `tree [BP-NNNN]` | `uv tree` | Show selection reasons, supersession chains and `related` links |
| `prime --role <r> [--stage <s>]` | — | Print the compact rule context for a session |
| `show BP-NNNN` | — | Print the vendored page |
| `bindings [--check <name>]` | — | List rule → check bindings, optionally for one check |
| `why BP-NNNN` | `uv tree --invert` | Explain why a practice is selected, or why not |
| `waive BP-NNNN <rule> --reason <text> --expires <date>` | — | Add a waiver to the manifest. Approval comes from merging the PR, so the CLI sets `approved_by` from the PR merger, not the agent |

Typical use:

```sh
agentpractices add BP-0042 --bind 2=lint:cli-exit-codes   # adopt one practice
agentpractices add --domain D.SEC.*                      # adopt a whole domain
agentpractices remove BP-0107 --reason "no network services"
agentpractices outdated                                  # what's behind?
agentpractices lock --upgrade-practice BP-0042           # take one update
```

Rules for agents: a bot may run `add`, `remove`, `waive` and `lock` only on a branch, and the result is a high-tier PR. Only Ratchet runs `update`. All roles may run `check`, `sync --frozen`, `prime`, `show`, `bindings`, `why`, `tree` and `outdated`.

## Practice proposal

The lock mechanism should itself become a practice, so every repo that adopts agentpractices inherits the rule to pin it. The prompt below drives the existing `create-practice` skill through its three phases: propose, wait for the owner to assign the ID, then write. It doesn't invent a `BP-NNNN`, and it stops after filing the issue.

Give it to an agent in a clone of madeinoz67/agentpractices that has the `create-practice` skill installed:

```markdown
Use the create-practice skill to propose a new practice. Follow its route exactly:
run the duplicate search first, render the "Propose a practice" issue, show it to
me, and file it only after I say go. Do not assign a BP-NNNN ID. Stop after
filing and wait for the owner to accept the issue.

Before filing:
- Search catalog.json for overlap with practices on governance, version pinning,
  supply chain, prompt injection from fetched content, and agent configuration.
  If one already covers part of this, cite it in `related` and narrow the rules
  below to the local application rather than restating its rule.
- Check taxonomy.json for the best domain. Candidates in order: an Agent
  Engineering workflow domain, then Security & Safety (supply chain). If none
  fits, set "domain": "none" and explain in taxonomy_note.
- Open every source URL and write a one-line note for each from what the page
  says. Drop any source you cannot open.

Draft (JSON input for the skill):
{
  "title": "Pin the practices that govern a project with a manifest and lock file",
  "problem": "Agents that read practices from a live catalogue pick up changes without review, drift between repos, and can be steered by anyone who alters the catalogue. Projects also need to choose how strictly to enforce each practice without editing the shared practice.",
  "domain": "<chosen from taxonomy.json>",
  "type": "procedure",
  "roles": ["orchestrator", "planner", "implementer", "reviewer"],
  "stage": ["plan", "build", "verify", "operate"],
  "rules": [
    "**MUST** declare the practices that govern the repository in a committed manifest.",
    "**MUST** pin each governing practice to an exact version and content hash in a generated lock file, and **MUST NOT** edit the lock by hand.",
    "**MUST** give agents the pinned, vendored copy of each practice at run time, not the live catalogue.",
    "**MUST** fail the merge check when the lock is stale, a hash does not match, or a waiver has expired.",
    "**MUST** treat a changed content hash under an unchanged version as an integrity failure and stop agent work until a person reviews it.",
    "**SHOULD** keep enforcement choices, waivers and role mappings in the project manifest, not in the practice. A project **MAY** tighten a SHOULD rule to MUST, and **MUST NOT** loosen a MUST rule except through a dated waiver.",
    "**SHOULD** apply catalogue updates through pull requests tiered by semver: patch automatically, minor with review, major with a person's decision.",
    "**SHOULD** cite rules as BP-NNNN rule n at the locked version in plans, reviews and pull requests."
  ],
  "related": [],
  "sources": [
    {"title": "RFC 2119: Key words for use in RFCs to Indicate Requirement Levels", "url": "https://www.rfc-editor.org/rfc/rfc2119"},
    {"title": "Semantic Versioning 2.0.0", "url": "https://semver.org/"},
    {"title": "uv: Locking and syncing", "url": "https://docs.astral.sh/uv/concepts/projects/sync/"}
  ]
}

When the issue is accepted and has an ID, scaffold the page with the procedure
section describing: agentpractices init, add/remove, lock, sync, check
--locked/--frozen, and the SessionStart, worktree, review, CI and maintenance
touchpoints. Use the manifest and lock examples from the spec as the Examples
section, with placeholder IDs. Run bun run verify, then open the PR with
Closes #N. Never push to main.
```

A second, smaller change belongs in the contributor guide, not in a new practice: renumbering, inserting or removing rules is a **major** version bump. Projects bind to rule numbers, so a renumber under a minor or patch bump would silently re-point waivers and bindings.

## Open questions

- [ ] **What does the catalogue's `content_hash` cover, and with which algorithm?** The raw Markdown with or without frontmatter? SHA-256? The integrity check depends on this. Recommend the catalogue publishes `hash_alg` at the top level and hashes the exact bytes served at `md_url`.
- [ ] **Should `catalog.json` include each practice's parsed rules** (`[{ n, keyword }]`)? The CLI could then validate manifest references without fetching every page, and site CI would catch a rule missing its keyword.
- [ ] **Where does the CLI live?** A `packages/cli` folder in the agentpractices repo keeps it versioned with the catalogue schema. A separate repo decouples releases.
- [ ] **TOML or YAML for the manifest?** TOML is zero-dependency in Bun. YAML matches the practice frontmatter.
- [ ] **Which domain for the new practice?** The prompt asks the skill to choose from `taxonomy.json`.
- [ ] **Bulk adoption order:** magpie-ctf first, alongside the Orca pilot, then the rest of the repos via `init --agent --pr`.

## Sources

- [agentpractices.dev home](https://agentpractices.dev/) (domains, machine-readable endpoints)
- [catalog.json](https://agentpractices.dev/catalog.json) (entry fields, top-level metadata)
- [Add a practice](https://agentpractices.dev/contributing/add-a-practice/) (ID assignment, status lifecycle, semver rules, review dates)
- [Practice template](https://agentpractices.dev/contributing/practice-template/) (frontmatter fields, section order, MUST/SHOULD/MAY rules)
- [Create-practice skill](https://agentpractices.dev/contributing/create-practice-skill/) (propose → wait → write workflow, JSON draft inputs)
