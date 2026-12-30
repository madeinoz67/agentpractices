---
title: Let an allowed-moves table decide the agent's next state
description: Declare every permitted state transition in a table the harness enforces in code, so the model proposes its next state and the table decides, and no path reaches an externally visible result without passing through a checking state.
id: BP-0193
domain: D.AGT.WF
type: guideline
roles: [implementer, orchestrator]
stage: [build, operate]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5, R6]
updated: 2026-12-30
reviewed: 2026-12-30
review_by: 2027-06-30
related: [BP-0002, BP-0008, BP-0021, BP-0038, BP-0059, BP-0124, BP-0140, BP-0161, BP-0162, BP-0176]
superseded_by: null
sources:
  - title: "Soheib Kiani — How I Build AI Agents — A Complete Architecture Guide (video)"
    url: https://www.youtube.com/watch?v=vTxnp2LThPs
    note: "The control-loop module (18:18) writes the loop in about 25 lines of code, and it is the source of every rule below: the table itself — planning to acting, acting only to checking, checking back to acting or to planning or on to the pull request, and waiting reachable from almost everywhere — the refusal of any move the table does not contain, demonstrated with a scripted model that asks to open the pull request straight after its first edit and is refused because no arrow leads there, the tool set that shrinks per state so checking cannot edit at all, and the stuck rule of three checks with the same count sending the run back to planning and then to a person (20:11). The event log chapter (22:09) supplies the run persisting its state, ending its process while it waits and being continued by a new process."
  - title: "Cognition — Multi-Agents: What's Actually Working"
    url: https://cognition.com/blog/multi-agents-working
    note: "Reports that Devin Review catches an average of two bugs per pull request on code their own agent wrote, and that the review worked best when the reviewer started without the conversation that produced the code; evidence for separating the checking state from the acting state and for giving the checker a clean context (rules 3 and 4). It does not describe a state table — the table comes from the first source — and it reports a coordinator with one writer rather than claiming the whole loop runs as a state machine."
  - title: "Anthropic — Scaling Managed Agents: Decoupling the brain from the hands"
    url: https://www.anthropic.com/engineering/managed-agents
    note: "Describes a hosted agent service whose harness drives the model and routes its tool calls, and whose session events are stored outside the harness so a replacement can resume from the last event; behind treating run state as something the harness owns and a later process can resume (rules 1 and 5). It specifies no step-count limits and describes no state machine, so it is cited for harness-owned state and resume only, not as evidence that the platform owns every sequencing, limit and recovery decision."
---

An agent finishes its first edit and asks to open the pull request. Nothing in the harness stops it, so the team writes "always run the tests first" into the prompt, and that works most of the time. The failure returns as skipped checks on exactly the runs where the model is most confident. A declared table of allowed state transitions, enforced in code between the model's answer and the action it requests, makes the sequence a property of the harness: a missing arrow is refused every time, and the whole control policy fits on one screen a person can read before the run starts.

The neighbouring practices each cover one part of this ground. [BP-0002](/agent-engineering/workflow/plan-execute-verify/) runs a task as plan, execute and verify, and [BP-0008](/agent-engineering/workflow/decompose-tasks/) decomposes work into independently verifiable units before it is built; both describe the order of the work without making it structural. [BP-0021](/agent-engineering/tool-use/use-hooks-for-deterministic-control/) rule 1 puts a must in code rather than in an instruction file, [BP-0059](/agent-engineering/workflow/validate-with-proof-not-claims/) rule 9 chooses how strongly one check is enforced, and [BP-0176](/security-safety/least-privilege-secrets/give-every-action-a-kind-and-decide-allow-ask-or-refuse-per/) maps every action to a kind and gives each kind one verdict, in a single table the code evaluates. What none of them governs is the run's topology: which state may follow which, checked between the model's answer and the action, and which tools each state may hold. This practice governs that table.

## Rules

1. **MUST** run the agent's work as named states — planning, acting, checking, delivering and waiting, or whatever names the job needs — and declare every permitted transition in a table the harness reads, with one row per state listing the states it may go to next.
2. **MUST** check each state change the model requests against that table in code, before the requested action runs, and refuse any transition the table does not contain: the model suggests the next state, and the table decides. The refusal returns the current state and the moves that are allowed, so the model can choose again rather than guess.
3. **MUST** make every path to an externally visible result — a pull request, a sent message, a deployment — pass through a checking state, enforced by leaving the direct arrow out of the table rather than by instructing the agent to check first. [BP-0059](/agent-engineering/workflow/validate-with-proof-not-claims/) rule 9 owns the ladder of enforcement strength for a single check, and [BP-0161](/agent-engineering/workflow/decide-done-with-a-controller-run-acceptance-predicate/) rule 1 puts the acceptance predicate in the controller; this table is where the sequence itself becomes structural, and the checking state is where that predicate runs.
4. **MUST** scope the tool set per state: give the planning state read-only tools, and give the checking state no tool that can change what it checks. [BP-0124](/agent-engineering/tool-use/give-an-embedded-agent-only-the-state-and-tools-it-needs/) rule 1 gives an embedded agent the smallest tool set its job needs; here the set is chosen per state of the loop, and a checking state holding no write tool makes the weakening [BP-0038](/software-engineering/testing/keep-tests-honest/) forbids impossible rather than forbidden.
5. **SHOULD** express waiting for a person as a state in the table, reachable from every state that may need one, rather than as a feature bolted on outside the loop: on entering it the run persists its state and ends its process, and a later process resumes it ([BP-0140](/agent-engineering/workflow/make-agent-runs-durable-and-bound-every-wait/) rules 1 and 4). How long that wait may last before it reports a timeout stays bounded under rule 2 of that practice, so a durable wait is not an unbounded one.
6. **SHOULD** declare the exits from a stuck run as transitions in the table — back to planning with what it learned, and then to asking a person — instead of leaving the model to decide when to stop. Count the stall with the counters of [BP-0162](/agent-engineering/workflow/stop-a-refinement-loop-when-the-output-stops-changing/) rules 4 and 5, kept in controller state the agent cannot edit, rather than inventing new ones; the progress measure itself is a number that should go down, such as failing tests or open questions, which the checking state produces.

## When to apply

Any run whose agent can produce an externally visible result, and any run long enough to need a person to answer something. The table pays for itself where the sequence must hold every time — a pull request, a sent message, a deployment, a merged branch — because a prompt instruction is a request the model may decline and a missing arrow is not.

It is not needed for a single fixed list of actions that never changes, where the code is already the table; [BP-0176](/security-safety/least-privilege-secrets/give-every-action-a-kind-and-decide-allow-ask-or-refuse-per/) makes the same point about action kinds. The trade-off is upkeep: a new state needs a row, and a state left without an exit strands the run. That is why rule 5 puts waiting in the table and rule 6 declares the exits from a stall rather than trusting the model to find them.

## Procedure

1. **Name the states.** List what the run actually does, give each state the condition that ends it, and keep the set small enough to read at a glance.
2. **Draw the table.** One row per state, listing every state it may go to next. Start from the example below rather than from a blank page.
3. **Leave out the arrows that must not exist.** Every path to an externally visible result passes through the checking state, so there is no arrow from acting to delivering (rule 3). Deleting the arrow is the enforcement; there is nothing else to switch on.
4. **Write the check in code.** Between the model's answer and the action it asks for, look the requested transition up in the table and refuse anything not in it, returning the current state and the allowed moves (rule 2).
5. **Set the tool set per state.** Give each state only its own tools: read-only while planning, the editor and the test runner while acting, nothing that writes while checking (rule 4).
6. **Put waiting in the table.** Make it reachable from every state that may need a person. On entering it, persist the run's state and end the process; when the answer arrives, a new process loads the run and continues from that state (rule 5).
7. **Declare the stuck exits.** Name the progress number that should go down, count repeated identical results with the counters of [BP-0162](/agent-engineering/workflow/stop-a-refinement-loop-when-the-output-stops-changing/) rules 4 and 5, and add the arrows back to planning and then to waiting (rule 6).
8. **Read the table before the first run.** The whole policy should fit on one screen. If it does not, the states are not named tightly enough yet.

## Examples

The table, and the refusal it produces. Acting has no arrow to delivering — that absence is rule 3, not a line of instruction anywhere:

```python
MOVES = {
    "planning":   ["acting", "waiting"],
    "acting":     ["checking", "waiting"],   # no arrow to delivering: the check cannot be skipped
    "checking":   ["acting", "planning", "delivering", "waiting"],
    "delivering": [],
    "waiting":    ["planning"],
}

def advance(state, requested):
    if requested not in MOVES[state]:
        return state, f"refused: {state} cannot go to {requested}; allowed: {MOVES[state]}"
    return requested, None
```

The refusal as it appears in the run's record, from the demonstration in the first source — a scripted model that asks to open the pull request straight after its first edit:

```text
turn 2  state=acting    requested=delivering  -> refused: acting cannot go to delivering; allowed: ['checking', 'waiting']
turn 3  state=acting    requested=checking    -> ok
```

The tool set per state (rule 4):

```yaml
states:
  planning:   [search_code, read_file]     # reads and nothing that writes
  acting:     [edit_file, run_tests]       # the editor and the runner
  checking:   [run_tests]                  # no tool that can change what it checks
  delivering: [open_pull_request]
  waiting:    []                           # state persisted, process ends
```

The stuck exits, declared as transitions rather than left to the model (rule 6):

```yaml
stuck:
  measure: failing_tests     # a number that should go down
  same_count_limit: 3        # three checks with the same number is stuck
  on_stuck: planning         # with everything it learned; waiting if it stalls again
```

## Anti-patterns

- Writing "always run the tests first" in the prompt and treating the sequence as enforced.
- A table the model is shown but the harness never consults: advisory, not enforced.
- Keeping a direct arrow from acting to delivering, because the prompt already says to check first.
- A checking state that can edit the code or the tests it is judging.
- The same full tool set in every state, so planning can write and checking can fix.
- Waiting built as a blocking prompt inside the loop, so a restarted run has no state to resume from.
- A stuck run that repeats the same move until the turn cap, because no arrow leads out of the state.
- Resuming an interrupted run without checking whether the delivering state already ran, so the pull request is opened twice. Running the tests twice is harmless; opening the pull request twice is not.

## Checklist

- [ ] The run is expressed as named states and every permitted transition is declared in a table the harness reads (R1)
- [ ] Each requested state change is checked against that table in code before the action runs, and a transition the table does not contain is refused (R2)
- [ ] No path to an externally visible result bypasses the checking state — the direct arrow is absent from the table (R3)
- [ ] Each state has its own tool set: planning cannot write, and checking cannot change what it checks (R4)
- [ ] Waiting for a person is a state in the table, with the run's state persisted and its process ended while it waits (R5)
- [ ] The exits from a stuck run are declared transitions in the table, counted with the stall counters of BP-0162 (R6)
