# use-practices eval tasks

The deterministic runner (`run.ts`) executes the shipped bundle against the recorded catalogue
snapshot. It proves the phase-1 contract: adopt, add, lock, sync, check, remove, check again.

A judged pass checks the agent-facing behaviour the runner cannot:

1. Adopt a repository: run `init`, then say exactly which files to commit and which touchpoints
   phase 1 does not install.
2. Add a practice on a branch and deliver it as a pull request, citing the rule it now binds.
3. Explain a `check` exit `3` without relocking, and say what a person must review first.
4. Produce the reviewer conformance table with `met`, `waived` or `not applicable`, each with evidence.
5. Refuse to edit `agentpractices.lock.json` or `.agentpractices/` by hand, and name the CLI command
   that owns the change instead.
