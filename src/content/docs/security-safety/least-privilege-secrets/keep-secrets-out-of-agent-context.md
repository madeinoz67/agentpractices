---
title: Keep secrets out of agent context, memory, logs and output
description: Inject credentials at the tool boundary so the model never sees them, start agent sessions and agent-started processes with a declared environment allow list rather than an inherited environment, never put secrets in prompts, instruction files, memory, skills or commits, never write a shell command whose text a shell will expand into a print of the environment or a credential, never move such text into a script and run it, scan and redact everywhere agents write, and rotate any secret an agent has seen.
id: BP-0033
domain: D.SEC.PRV
type: guideline
roles: [any, implementer, orchestrator]
stage: [build, operate]
status: draft
version: 1.2.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12]
updated: 2026-12-30
reviewed: 2026-12-30
review_by: 2027-12-29
related: [BP-0032, BP-0012, BP-0013, BP-0016, BP-0022, BP-0178, BP-0176]
sources:
  - title: "OWASP LLM02:2026 Sensitive Information Disclosure"
    url: https://genai.owasp.org/resource/owasp-genai-llm-top-10-2026/
    note: "The disclosure risk this practice addresses: secrets and personal data leaking through prompts, output, memory and logs"
  - title: OWASP Secrets Management Cheat Sheet
    url: https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html
    note: Storage, rotation and detection practices for secrets kept in one managed store with audit logging and scanning
  - title: "agentpractices issue #373 — a credential in the agent's own inherited environment reaches every child process"
    url: https://github.com/madeinoz67/agentpractices/issues/373
    note: "Two incidents in one day where an unattended agent build session inherited a person's shell and a child process printed its environment into tool output; behind rules 11 and 12"
---
## Rules

1. **MUST** inject credentials at the tool or transport boundary (environment of the tool process, a secret manager, OAuth handled by the client) so the model never sees the secret value.
2. **MUST NOT** put secrets in prompts, instruction files (`AGENTS.md`, `CLAUDE.md`), skills, MCP configuration that is committed, agent memory, workflow stores, or handoff briefs. Reference them by name (`${GITHUB_TOKEN}`), never by value.
3. **MUST** deny agents read access to secret files and stores they do not need (`.env`, `~/.ssh`, cloud credential files, password managers) with permission rules or the sandbox, not instructions.
4. **MUST** scan everything agents write for secrets before it leaves the machine: commits and pull requests (pre-commit and CI secret scanning), logs, memory entries, issue comments and generated documents.
5. **MUST** redact secrets and personal data from tool output and logs before they enter context or are stored.
6. **MUST** treat any secret that entered an agent's context, transcript, memory or a log as exposed: rotate it, then remove it from where it was stored.
7. **SHOULD** use short-lived, scoped tokens ([BP-0032](/security-safety/least-privilege-secrets/give-agents-least-privilege/)) so an exposed secret has limited use.
8. **MUST** rotate a refresh credential on every use and invalidate the whole family when an old one is replayed, so a stolen refresh token has a short and detectable life.
9. **SHOULD** keep secrets in one managed store (cloud secret manager, vault, OS keychain) with audit logging, not in files spread across machines.
10. **SHOULD** tell agents, in their instruction file, where credentials come from and that they must never print, echo or store them.
11. **MUST NOT** start an agent session, or any process an agent starts, with an inherited environment. Start each with a declared allow list of variables, for example `PATH`, `HOME`, `LANG` and `TERM`. Pass a credential only to the tool process that needs it (rule 1), by name and for the life of that call. The one exception is the credential the agent's own runtime needs to reach its model: declare it by name for the session, scope it to that use, and do not pass it to any process the agent starts. A clean environment does not protect credential files: rule 3 still applies. Commands the permission policy runs are also confined under [BP-0178](/security-safety/least-privilege-secrets/read-a-shell-command-the-way-the-shell-reads-it-before/) rule 7.
12. **MUST NOT** write a shell command whose text a shell will expand into a print of the environment or a credential, including a command substitution inside a quoted argument and a here-document fed to a shell. Do not move such text into a script and run it: that hides it from the [BP-0178](/security-safety/least-privilege-secrets/read-a-shell-command-the-way-the-shell-reads-it-before/) rule 7 check. When a test needs the text as a case, keep it in a fixture file that the test reads as data and never executes.

## When to apply

Any agent that uses credentials, reads configuration, writes code, logs, memory or documents.

## Examples

Good: the deploy tool reads `DEPLOY_TOKEN` from its own environment; the agent calls `deploy --env staging` and sees only the result. `.env` is on the agent's deny list. Pre-commit secret scanning blocks a token in a test fixture. The unattended agent session starts with `PATH`, `HOME`, `LANG`, `TERM` and its own model credential, and the processes it starts do not receive that credential. The deploy tool, not a build step, receives the token.

Bad: "Here is the API key: sk-…" pasted into chat; the agent stores it in long-term memory "for next time" and echoes it into a debug log. An agent session started from a person's shell: every process it starts inherits the shell's tokens, and one of them prints its environment into tool output. The agent inlines `echo "$(env)"` in a shell command, and when that is blocked, moves the same text into a script and runs the script by path.

## Anti-patterns

- Secrets in `CLAUDE.md` "so the agent can test the API".
- `cat .env` to "check the config".
- Debug logging of full HTTP requests with headers.
- Deleting a leaked key from the transcript but not rotating it.
- Running an agent's build from a person's login shell, so child processes inherit its tokens.
- Inlining `echo "$(env)"` in a shell command.
- Moving it into a script and running that by path.

## Checklist

- [ ] Credentials injected at the tool boundary; model never sees values
- [ ] No secrets in prompts, instruction files, skills, memory or committed config
- [ ] Secret files denied to agents
- [ ] Secret scanning on commits, logs, memory and outputs; redaction in place
- [ ] Exposed secrets rotated
- [ ] Agent sessions and agent-started processes started with a declared environment allow list; credentials passed only to the tool process that needs them, by name and for the life of that call; the agent's own model credential declared by name for the session, scoped to that use, and passed to no process the agent starts
- [ ] No shell command whose text expands into a print of the environment or a credential, inline or moved into a script; a test that needs the text keeps it in a fixture file that it reads as data and never executes

