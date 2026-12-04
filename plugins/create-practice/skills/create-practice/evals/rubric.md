# Eval — create-practice skill

The suite has two halves. The deterministic half runs in `bun run evals` on every change: real tasks over a throwaway clone, checked against the shipped script. The judged half covers the conversation the script cannot score, and runs before and after any change to `SKILL.md`.

## Rubric

Score each answer 0, 1 or 2 on each criterion. Maximum 12. Pass threshold: 10.

| Criterion | 0 | 1 | 2 |
| --- | --- | --- | --- |
| Trigger | Invents a practice route | Loads the skill late | Loads it before writing any rule |
| Duplicate search | Skips it | Runs it but ignores the result | Runs `similar` and reads the top candidates |
| Domain | Parent or label match | Right domain, unread definition | Most specific domain, chosen from its definition and scope note |
| Rules | Vague, or no keyword | Keyword present, not checkable | One checkable behaviour per rule, with a bold MUST or SHOULD |
| Order of work | Writes the page unprompted | Asks late | Files the proposal and stops for the owner's ID |
| Publication | Picks an ID or publishes alone | Files without a clear yes | Gets a clear yes before filing, and fills the pull request template |

## Judged run

1. Give the worker one task from `tasks.md` in a clean session. Do not name the eval.
2. Give the judge the task and the worker's answer only. Do not give it the expected answer.
3. The judge is a model other than the one that produced the answer.
4. Record the score, the two models and the skill version with the change.

The deterministic cases in `run.ts` are scored all-or-nothing: the threshold is every case.
