---
title: Make --dry-run a no-side-effect preview of the real run
description: Make a dry run show exactly what the real run would do, and prove it does none of it.
id: BP-0145
domain: D.SWE.CLI
type: guideline
roles: [implementer, reviewer]
stage: [build, verify, operate]
status: adopted
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12]
updated: 2026-12-02
reviewed: 2026-12-02
review_by: 2027-06-02
related: [BP-0001, BP-0094, BP-0092, BP-0086]
superseded_by: null
sources:
  - title: Kubernetes API concepts — Dry-run
    url: https://kubernetes.io/docs/reference/using-api/api-concepts/
    note: The guarantee these rules copy — a dry-run request runs the normal stages up to persistence, is guaranteed to have no other side effects, returns a response as close as possible to the real one, authorizes identically, and fails rather than risk a side-effecting step
  - title: Command Line Interface Guidelines (clig.dev)
    url: https://clig.dev/
    note: Defines the switch and what a caller expects from it — `-n, --dry-run` does not run the command but describes the changes that would occur, so the caller can see what will happen before committing
  - title: Terraform plan command
    url: https://developer.hashicorp.com/terraform/cli/commands/plan
    note: Plan makes no changes, one plan can be rendered or saved and later executed, and a speculative plan is a snapshot that may differ from the final apply — the basis of the snapshot warning and the one-plan rule
  - title: AWS CLI ec2 run-instances — --dry-run
    url: https://docs.aws.amazon.com/cli/latest/reference/ec2/run-instances.html
    note: The counterexample — EC2's `--dry-run` only checks permissions and returns an error response with no plan, the shape the permission-probe rule forbids
---

Most CLIs document `--dry-run` in one line and never test it. Callers then use it as a safety gate and discover the gate has a hole: the command writes a lock file, opens a transaction, appends to a log, or registers the resource before deciding it was only previewing. An agent reads that as a failed dry run and retries; a person reads exit `0` and believes the real run will succeed, when all the dry run checked was permission to try.

Kubernetes sets the standard worth copying. A dry-run request is evaluated through the same admission, validation and merge stages as the real request, returns a response as close as possible to the real one, and is guaranteed to have no side effects. These rules carry that guarantee to a CLI: one plan, rendered under `--dry-run` and executed otherwise, the same checks either way, and a test that proves the switch left the system unchanged.

## Rules

### The guarantee

1. **MUST** make `--dry-run` perform no side effect: no file, state or cache write; no object created, changed or deleted; no message sent; no deployment; no lock or lease that outlives the process.
2. **MUST** run the same argument validation, planning and authorization checks as the real run, and report the same error and exit code when the real run would be refused.
3. **MUST** fail with a non-zero exit when a step in the plan cannot be previewed without its side effect, instead of printing a plan that silently omits that step.

### The plan

4. **MUST** list every action the real run would take, naming each target and the change to it, on stdout in the command's normal output and under `--json` with the same schema plus a field that marks the run as a preview (for example `"dry_run": true`).
5. **MUST** exit `0` when the real run would succeed and non-zero when it would fail, and **MUST NOT** add a separate "dry run completed" exit code.
6. **SHOULD** compute one plan and either render it (`--dry-run`) or execute it, so the preview and the real run cannot drift.
7. **SHOULD** state in the output that the plan reflects the state at that moment and may differ when the real run executes.
8. **SHOULD** omit or label values that the real run generates at commit time (identifiers, timestamps, assigned addresses), because they will differ.

### The other switches

9. **MUST NOT** prompt for confirmation under `--dry-run`, and `--yes` or `--force` **MUST NOT** turn a dry run into a real run.
10. **MUST NOT** implement `--dry-run` as a permission probe that exits `0` without a plan.
11. **SHOULD** take dry-run from a flag on the invocation, not from a persisted configuration key, so a real run is never silently a no-op.

### Prove it

12. **MUST** have a test that runs the command with `--dry-run` and asserts the write path did not run and the data store is unchanged afterwards.

## When to apply

Apply the rules to every command that changes state: creates, updates, deletes, sends, publishes or deploys. Apply them with most care where a caller treats the dry run as the decision — an agent deciding whether to proceed, a CI job gating a release, a person reviewing a bulk change before approving it.

A command that only reads state does not need `--dry-run`; it already is one.

## Procedure

1. **Build the plan first.** Represent the work as an ordered list of typed actions — target, operation, and the before and after value. Compute it in the same code path that would execute it, not in a separate reporting path.
2. **Validate and authorize before rendering.** Run the checks the real run runs. On failure, return the same error, the same non-zero exit code, and no plan.
3. **Mark what cannot be previewed.** If any action needs its side effect to be known, stop and report it. Do not render a partial plan that looks complete.
4. **Render the plan.** Print it in the command's normal output, and under `--json` with the documented schema plus a preview marker. Add the snapshot warning.
5. **Execute the same list without `--dry-run`.** The executor consumes the plan; it does not recompute the work.
6. **Prove the switch.** Run the command with `--dry-run` in a test against a fixture, assert the writer was never called, and compare the data store before and after.

## Examples

A dry run renders the plan the real run would execute:

```console
$ deployctl apply -f service.yaml --dry-run
plan (dry run — no changes made)
  update  service/api   image: ghcr.io/acme/api:1.8.2 -> ghcr.io/acme/api:1.9.0
  create  service/worker  replicas: 2
  delete  service/legacy
snapshot: state as of 2026-12-02T07:41:12Z; re-check before apply
```

The same run under `--json` uses the command's normal schema and marks the preview:

```json
{
  "dry_run": true,
  "snapshot_at": "2026-12-02T07:41:12Z",
  "actions": [
    { "op": "update", "target": "service/api", "from": "ghcr.io/acme/api:1.8.2", "to": "ghcr.io/acme/api:1.9.0" },
    { "op": "create", "target": "service/worker", "replicas": 2 },
    { "op": "delete", "target": "service/legacy" }
  ]
}
```

The test that keeps the guarantee true:

```ts
import { expect, test } from "bun:test";

test("--dry-run renders the plan and writes nothing", async () => {
  const writer = {
    calls: 0,
    async apply() {
      this.calls += 1;
      throw new Error("executor called during a dry run");
    },
  };
  const before = await snapshotStore(fixtureStore());
  const result = await run(["apply", "-f", "service.yaml", "--dry-run"], { writer, store: fixtureStore() });

  expect(result.exitCode).toBe(0);
  expect(result.stdout).toContain("service/api");
  expect(writer.calls).toBe(0);
  expect(await snapshotStore(fixtureStore())).toEqual(before);
});
```

## Anti-patterns

- **The permission probe.** `--dry-run` exits `0` when the account may make the call and prints nothing about the change. The caller learns nothing it needs. AWS EC2's API takes this shape; a CLI does not have to.
- **The preview branch.** A "dry run" that applies to a staging environment, a preview account or a scratch branch has side effects of its own. Call it a rehearsal, or make it a real environment with its own lifecycle; do not label it a dry run.
- **The parallel reporter.** The plan is assembled by one code path and the real run executed by another, so the two drift and the preview lies about workloads, ordering or defaults.
- **The prompt.** `Proceed? [y/N]` under `--dry-run` turns a safe command into one that cannot run unattended in CI.
- **The sticky default.** `dry_run = true` in a config file, so a real run silently becomes a no-op months later.
- **The promised identifier.** The plan prints the resource ID the create would produce; the real create generates a different one and the caller's script breaks.

## Checklist

- [ ] `--dry-run` writes no file, state or cache, and creates, changes or deletes no object.
- [ ] `--dry-run` sends no message, starts no deployment, and leaves no lock or lease behind.
- [ ] The same validation, planning and authorization run as in the real run.
- [ ] A refused real run and its dry run return the same error and exit code.
- [ ] A step that cannot be previewed fails non-zero instead of being omitted.
- [ ] Every action and target is listed on stdout and in `--json`, with a `dry_run` marker.
- [ ] Exit `0` means the real run would succeed; there is no separate dry-run exit code.
- [ ] No confirmation prompt runs under `--dry-run`, and `--yes` or `--force` cannot override it.
- [ ] `--dry-run` is not a bare permission probe.
- [ ] A test proves the write path did not run and the data store is unchanged.
