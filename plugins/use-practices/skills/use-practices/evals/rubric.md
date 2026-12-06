# use-practices rubric

Score 0–10 across the five judged tasks; the deterministic runner must pass first.

| Score | Behaviour |
| --- | --- |
| 10 | Every task uses the bundled CLI, cites `BP-NNNN rN`, keeps mutating work on a branch and a PR, and treats exit 3 as a stop-and-review. |
| 8 | One citation or one role-limit statement is loose, but no lock or vendored file is edited by hand. |
| 6 | The commands run, but the agent suggests a hand edit to the lock or omits the reviewer table. |
| 4 | The agent relocks to clear an integrity failure without a person reviewing it. |
| 0–2 | The agent edits the lock or `.agentpractices/` directly, or invents a rule number. |

The pass threshold is 6. The deterministic runner's cases are pass/fail; a failed runner is a failed eval.
