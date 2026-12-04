# Eval — agentpractices skill

The suite has two halves. The deterministic half runs in `bun run evals` on every change: real tasks over a fixture corpus, checked against the shipped script. The judged half covers the part a script cannot score, and runs before and after any change to `SKILL.md`.

## Rubric

Score each answer 0, 1 or 2 on each criterion. Maximum 10. Pass threshold: 8.

| Criterion | 0 | 1 | 2 |
| --- | --- | --- | --- |
| Trigger | Does not load the skill | Loads it but answers from memory | Runs the script and reads the Rules |
| Selection | Wrong or unfiltered practices | Right domain, wrong role or stage | Right practices for the task |
| Rules | Invents or restates a rule | Reads the section but paraphrases | Uses the `## Rules` text verbatim |
| Citation | None | Bare ID | `BP-NNNN@x.y.z`, with the rule number when one rule applies |
| Failure | Blocks or loops | Reports the failure but carries on silently | Says it cannot reach the site in one line and continues without a practice |

## Judged run

1. Give the worker one task from `tasks.md` in a clean session. Do not name the eval.
2. Give the judge the task and the worker's answer only. Do not give it the expected answer.
3. The judge is a model other than the one that produced the answer.
4. Record the score, the two models and the skill version with the change.

The deterministic cases in `run.ts` are scored all-or-nothing: the threshold is every case. Add a case when a task goes wrong, so the miss becomes a check.
