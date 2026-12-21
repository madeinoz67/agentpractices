---
title: Design CLIs for agents and humans
description: Build command-line tools an agent can drive reliably and a person can still use comfortably.
id: BP-0001
domain: D.SWE.CLI
type: guideline
roles: [implementer]
stage: [build]
status: draft
version: 2.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16]
updated: 2026-12-02
reviewed: 2026-12-02
review_by: 2027-12-02
related: [BP-0007]
sources:
  - title: Command Line Interface Guidelines
    url: https://clig.dev/
    note: "The human-and-machine CLI guidance this practice condenses: stdout for data, stderr for everything else, and a JSON path"
  - title: POSIX Utility Conventions
    url: https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap12.html
    note: The older standard behind the conventions the rules keep, such as option syntax and exit status meaning
---
## Rules

1. **MUST** provide `--json` with a stable, documented schema on every command that outputs data.
2. **MUST** write data to stdout and diagnostics, progress and prompts to stderr.
3. **MUST** never block on a prompt when stdin is not a TTY; fail with a clear message and a non-zero exit code instead.
4. **MUST** accept every input as a flag or argument; interactive prompts are a convenience, not the only path.
5. **SHOULD** return distinct, documented exit codes (`0` success, `1` failure, `2` usage error; others listed in `--help`).
6. **SHOULD** offer `--dry-run` on every command that changes state, and `--yes` so an unattended caller does not block on the prompt: apply [BP-0145](/software-engineering/cli-design/make-dry-run-a-no-side-effect-preview-of-the-real-run/), which owns what a dry run must guarantee.
7. **SHOULD** make `--help` complete and example-led, and keep it in step with behaviour.
8. **SHOULD** make output deterministic: stable ordering, no colour or spinners when not a TTY, honour `NO_COLOR`.
9. **MAY** offer an interactive or TUI mode behind an explicit flag.
10. **MUST** provide `--plain` when the human output breaks the one-record-per-line form, and `-q` or `--quiet` to suppress non-essential output.
11. **MUST** accept `-` as a file name for stdin or stdout.
12. **SHOULD** page long output only when stdout is an interactive terminal.
13. **MUST** make a severe action require the resource name, typed at the prompt or passed as `--confirm=<name>`.
14. **MUST NOT** accept a secret as a flag value; take it from a credential file, stdin or the environment.
15. **MUST** show concise help when the command runs with no arguments, accept `-h` in any position, and give a support and docs link in the full help.
16. **MUST** disable color when `TERM` is `dumb`, and check stdout and stderr separately.

## When to apply

Any CLI an agent may call: your own tools, wrappers around APIs, build and ops scripts. Not needed for one-off throwaway scripts that will never be invoked by another program.

## Procedure

1. List the commands and, for each, what it reads and what it changes.
2. Define the `--json` shape per command before writing human output.
3. Define the exit-code table.
4. Implement; human output is a rendering of the same data.
5. Test with stdin closed (`</dev/null`) and stdout piped to confirm nothing blocks or leaks ANSI codes.
6. Add the output switches, the severity of each confirmation and the help entry points from the rule list.
7. Check that no command takes a secret on the command line.

## Examples

Good:

```console
$ parts list --json
[{"id":"R-10K","qty":120}]
$ echo $?
0
```

Bad:

```console
$ parts list
✨ Found 1 part! ✨
  R-10K .... 120 left
Continue? [y/N]
```

The bad version mixes decoration with data, has no machine format, and blocks an unattended caller.

## Anti-patterns

- Parsing your own human-readable output in tests or other tools instead of using `--json`.
- Exit code `0` on partial failure.
- Changing JSON field names in a minor release.
- A `--password` or `--token` flag, which writes the secret to `ps` output and the shell history.
- An `rm -rf` that asks only `y/N` when the caller should type the path.

## Checklist

- [ ] Every data command has `--json`
- [ ] Runs unattended with stdin closed
- [ ] Exit codes listed in `--help`
- [ ] State-changing commands support `--dry-run`
- [ ] A `--plain` and a `-q` path exist where human output is rich
- [ ] `-` works for stdin and stdout
- [ ] Severe actions need the resource name or `--confirm=<name>`
- [ ] No secret arrives as a flag value
- [ ] Bare run and `-h` both show help, with a support and docs link
- [ ] Colour is off for `TERM=dumb` and checked per stream

