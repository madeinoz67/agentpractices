---
title: Read a shell command the way the shell reads it before allowing it
description: Parse a command as its shell parses it, allow it without a person's approval only when every command names a known read-only program, ask on anything the parser cannot follow, and refuse or confine — never ask — a command that can print the process environment, a credential or the system's own records.
id: BP-0178
domain: D.SEC.PRV
type: guideline
roles: [implementer, orchestrator]
stage: [build, operate]
status: draft
version: 1.1.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7]
updated: 2026-12-29
reviewed: 2026-12-29
review_by: 2027-06-29
related: [BP-0032, BP-0111, BP-0021, BP-0176]
superseded_by: null
sources:
  - title: "Craft Anything — crates/engine/src/tools/interaction_tools.rs (only_reads, READS_ONLY)"
    url: https://github.com/storytold/craft-anything/blob/main/crates/engine/src/tools/interaction_tools.rs
    note: "A word-by-word POSIX read of a command: a short allow-list of read-only programs, output destinations checked, and a refusal list of anything the parser cannot follow; behind rules 1, 2 and 3."
  - title: "Craft Anything — crates/engine/src/tools/interaction_tools.rs (names_controls, names_records)"
    url: https://github.com/storytold/craft-anything/blob/main/crates/engine/src/tools/interaction_tools.rs
    note: "Refusal of any command naming the approvals setter, the agent marker or the project's own records, with quotes and escapes taken out first; behind rule 4."
  - title: "Craft Anything — crates/engine/src/tools/interaction_tools.rs (CommandShell)"
    url: https://github.com/storytold/craft-anything/blob/main/crates/engine/src/tools/interaction_tools.rs
    note: "The shell a command runs in decides how it is read: cmd quoting differs from POSIX, and a shell that is not known is not parsed at all; behind rule 5."
  - title: "agentpractices issue #372 — an approved ask is not a control"
    url: https://github.com/madeinoz67/agentpractices/issues/372
    note: "Two incidents in one day where a command held on an ask printed the process environment once a person approved it, so live credentials reached the model provider; behind rule 7."
---

A policy that allows read-only commands without parsing has read a string, not a command. A deny-list of names is bypassed by quoting, chaining and substitution: one quoted fragment is a single word to a naive splitter and three commands to the shell that runs it. A command that removes its own agent marker before calling a privileged tool passes a name check and still loosens the policy.

The fix is to parse the command as the shell that will run it parses it, then classify what the shell would run. Allow it without a person's approval only when every command in it names a known read-only program and its output goes somewhere harmless. Anything the parser cannot follow is not a read: it is a command that may write, and the person is asked. An ask is a control only when the harm is visible in the prompt text: a command substitution that prints the process environment reads as harmless and, once approved, sends live credentials to whoever reads the tool's output — the conversation itself — so a command that can print the environment, a credential or the system's records is refused or confined, never asked (rule 7). The classifier is an input to the policy table in [BP-0176](/security-safety/least-privilege-secrets/give-every-action-a-kind-and-decide-allow-ask-or-refuse-per/), not a replacement for it.

## Rules

1. **MUST** parse a command as the shell that will run it parses it: quotes group words, redirections bind to a target, and separators split it into the commands the shell will run.
2. **MUST** allow a command without a person's approval only when every command in it names a known read-only program and its output goes to the terminal, another read-only program, or null.
3. **MUST** treat anything the parser cannot follow — expansion, command substitution, escapes, brackets, a bare background operator, an input redirect, a leading environment assignment, a program named by its path — as a command that may write, and ask.
4. **MUST** refuse a command that names the system's own controls or records (the policy setter, the agent marker, the manifest, its locks, the inbox) even when the rest of it only reads.
5. **MUST NOT** parse one shell's syntax for another; judge a command only in the shell that runs it, and ask when the shell is unknown.
6. **SHOULD** test the classifier against the known escapes: a quoted fragment that splits into several commands under the real shell, a marker removed before a privileged call, and a redirection hidden in an argument.
7. **SHOULD NOT** use an ask as the control for a command that can print the process environment, a credential, or the system's own records, whether or not the parser followed it: refuse the command, or run it confined in an operating-system sandbox started with a scrubbed environment — a short allow-list of variables and nothing else — so a program that prints its environment prints nothing of value. A person who answers a prompt is not a security boundary for an action whose harm is invisible in the prompt text; the unattended counterpart of this refusal is [BP-0176](/security-safety/least-privilege-secrets/give-every-action-a-kind-and-decide-allow-ask-or-refuse-per/) rule 4.

## When to apply

Use it wherever an agent runs shell commands and some of them may run without a person's approval: a builder that can run the tests, an operator with read access, a fleet with a shared allow-list. It is the check behind the narrow-tools and allow-list rules in [BP-0032](/security-safety/least-privilege-secrets/give-agents-least-privilege/), and it belongs in enforcement rather than in a prompt ([BP-0021](/agent-engineering/tool-use/use-hooks-for-deterministic-control/)).

It is not a substitute for a typed tool: a tool that takes a structured command is better than a string to parse. The trade-off is that a conservative parser asks more often. Asking is correct here: the cases it refuses are exactly the cases a name-based rule lets through. One class is never held on an ask: a command that can print the process environment, a credential or the system's own records is refused or confined outright (rule 7), because the person approving the prompt cannot see what the command will print.

## Procedure

1. Determine the shell the command will run in, from the tool and the platform. If it is unknown, ask.
2. Split the command the way that shell would: on its separators, with quotes grouping words and redirections binding to their targets.
3. For each command the shell would run, require a bare program name from a short allow-list of readers, and require its output to go to the terminal, another reader, or null.
4. Refuse outright when any part names the system's controls or records, with quotes and escapes stripped before the check.
5. Refuse a command that can print the process environment, a credential or the system's own records, or run it confined: a confined command runs in an operating-system sandbox started with a scrubbed environment, a short allow-list of variables and nothing else. Never hold this class on an ask.
6. Ask for anything else, including anything the parser could not follow.
7. Keep the classifier's own tests beside it, with each known escape as a case.

## Examples

A command that is one word to a splitter and three to the shell:

```text
cat 'x & del ..\craft.json & rem '

a naive split sees:  one command, "cat", with a long argument
the real shell sees: cat x ; del ..\craft.json ; rem
```

The classification, as one function reads it:

```text
reads_only(command, shell):
    if shell is not POSIX: return unknown          # another shell's quoting is not ours
    for each command the shell would run:
        if its name is not in READS_ONLY: return false
        if its output goes anywhere but terminal, a reader, or null: return false
        if the parser could not follow it: return false
    if the text names a control or a record (quotes and escapes stripped): return false
    return true
```

_Worked example: Craft Anything._ `only_reads` in `crates/engine/src/tools/interaction_tools.rs` reads a POSIX command word by word as the shell reads it: quoted text is one word, a `>` inside quotes is text, and the command is split on `;`, `&&`, `||` and `|`. Each command must be one of `READS_ONLY` by its bare name, and its output must go to the terminal, another reader, `2>&1` or `/dev/null`. Anything it cannot follow — expansion, backticks, escapes, brackets, a line break, a bare `&`, any input redirect, a leading environment assignment, a program named by its path — leaves the command judged as one that may write. `names_controls` refuses any command naming the approvals setter or the agent marker with quotes and escapes taken out, and `names_records` does the same for the manifest, its locks, the feed and the inbox. `CommandShell` decides which reading applies: cmd.exe is never read word by word, because its quoting differs, and a shell that is not known is not parsed.

## Anti-patterns

- Matching command names with a regular expression and calling it a policy.
- Parsing POSIX syntax for a command that will run in another shell, where the same text means something else.
- Trusting a quoted argument to be inert.
- Allowing the read-only path to name the policy's own records, because "it only reads".
- Asking only when the command looks dangerous to a person reading it, rather than when the parser cannot prove it is safe.
- Holding a command that can print the process environment, a credential or the system's own records on an ask, as though the person's yes were the control.

## Checklist

- [ ] The command is parsed as the shell that will run it parses it
- [ ] It is allowed without a person's approval only when every command names a known read-only program and writes only to a harmless destination
- [ ] Anything the parser cannot follow is treated as a command that may write
- [ ] A command naming the system's controls or records is refused outright
- [ ] Another shell's syntax is never parsed; an unknown shell means ask
- [ ] A command that can print the process environment, a credential or the system's own records is refused or run confined with a scrubbed environment, never asked about
- [ ] The classifier is tested against the known escapes
