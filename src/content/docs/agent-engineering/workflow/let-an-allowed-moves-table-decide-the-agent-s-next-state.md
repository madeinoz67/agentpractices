---
title: Let an allowed-moves table decide the agent's next state
description: Declare an agent's work as named states and every permitted transition in a table the harness enforces in code, confine the tools and credentials that can produce an externally visible result to the state that owns it, and take the transition to a delivering state only when the controller's own acceptance run passes on the current output.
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
    note: "The control-loop module (18:18) writes the loop in about 25 lines of code, and rules 1 and 2 and the per-state tool set in rule 4 come from it: the table itself — planning to acting, acting only to checking, checking back to acting or to planning or on to the pull request, and waiting reachable from almost everywhere — the refusal in code of any move the table does not contain, demonstrated with a scripted model that asks to open the pull request straight after its first edit and is refused because no arrow leads there, and a tool set that shrinks per state so checking cannot edit at all. The stuck rule of three checks with the same number, sending the run back to planning and then to a person, is at 20:11, and the event log chapter at 22:09 supplies the run persisting its state, ending its process while it waits and being continued by a new process. It is not the source of every requirement below. It does not bind an approval to the output it was given for, does not send a path that goes through waiting back into checking, does not name an acceptance predicate, does not restrict credentials or general-purpose tools that can reach the same result, and it calls a lower failing-test count progress, which rule 6 does not. Those parts are unsourced project experience; the practices the rules cite carry them."
  - title: "Cognition — Multi-Agents: What's Actually Working"
    url: https://cognition.com/blog/multi-agents-working
    note: "Reports that Devin Review catches an average of two bugs per pull request on code their own agent wrote, and that the review worked best when the reviewer started without the conversation that produced the code. Cited for the rationale only, that a check independent of the producing run earns its cost: no rule below rests on it. It describes no state table, no control loop and no tool restriction on the reviewer, so it is not cited for any of those."
  - title: "Anthropic — Scaling Managed Agents: Decoupling the brain from the hands"
    url: https://www.anthropic.com/engineering/managed-agents
    note: "Describes a hosted agent service whose harness drives the model and routes its tool calls, and whose session events are stored outside the harness so a replacement can resume from the last event; behind treating run state as something the harness owns and a later process can resume (rules 1 and 5). It specifies no step-count limits and describes no state machine, so it is cited for harness-owned state and resume only, not as evidence that the platform owns every sequencing, limit and recovery decision."
---

An agent finishes its first edit and asks to open the pull request. Nothing in the harness stops it, so the team writes "always run the tests first" into the prompt, and that works most of the time. The failure returns as skipped checks on exactly the runs where the model is most confident. A declared table of allowed state transitions, enforced in code between the model's answer and the action it requests, makes the sequence a property of the harness: a missing arrow is refused every time, and the whole control policy fits on one screen a person can read before the run starts.

The table is the visible half of the control. The other half is what each state is allowed to touch, because a model in a state holding a shell and a broad token can reach an externally visible result without requesting any transition at all. A diagram of the sequence is not the control; the sequence together with the capability limits is.

The neighbouring practices each cover one part of this ground. [BP-0002](/agent-engineering/workflow/plan-execute-verify/) runs a task as plan, execute and verify, and [BP-0008](/agent-engineering/workflow/decompose-tasks/) decomposes work into independently verifiable units before it is built; both describe the order of the work without making it structural. [BP-0021](/agent-engineering/tool-use/use-hooks-for-deterministic-control/) rule 1 puts a must in code rather than in an instruction file, [BP-0059](/agent-engineering/workflow/validate-with-proof-not-claims/) rule 9 chooses how strongly one check is enforced, and [BP-0176](/security-safety/least-privilege-secrets/give-every-action-a-kind-and-decide-allow-ask-or-refuse-per/) maps every action to a kind and gives each kind one verdict, in a single table the code evaluates. What none of them governs is the run's topology: which state may follow which, checked between the model's answer and the action, and what each state may hold and do once the run is in it. This practice governs both halves.

## Rules

1. **MUST** run the agent's work as named states — planning, acting, checking, delivering and waiting, or whatever names the job needs — and declare every permitted transition in a table the harness reads, with one row per state listing the states it may go to next, so that the whole control policy fits on one screen a person can read before the run starts.
2. **MUST** check each state change the model requests against that table in code, before the requested action runs, and refuse any transition the table does not contain: the model suggests the next state, and the table decides. The refusal returns the current state and the moves that are allowed, so the model can choose again rather than guess. This governs requested state changes only; what a state may do once the run is in it is rule 4, and the table on its own does not stop a tool that reaches the same result without requesting a transition.
3. **MUST** make every path to an externally visible result — a pull request, a sent message, a deployment — pass through a checking state, including a path that goes through waiting, and take the transition out of checking to the delivering state only when the controller's own run of the acceptance predicate passes on the current output ([BP-0161](/agent-engineering/workflow/decide-done-with-a-controller-run-acceptance-predicate/) rules 1 and 2). A listed arrow is necessary and not sufficient: a transition whose guard is not satisfied is refused even though the table contains it. An approval counts only for the output it was given for, and once a person has been asked to approve the delivery, anything other than a yes for the current output blocks it (rule 5). Give the delivering state a declared failure exit, so a delivery that fails returns the run to a state with a way forward instead of stranding it.
4. **MUST** scope what each state may touch, not only which state may follow which: give the planning state read-only tools, confine the tools and credentials that can produce an externally visible result to the delivering state, and bar every general-purpose tool in the other states — a shell, network access, or a broad token — that can reach the same result without a transition. The harness rejects a tool call that is not in the current state's set. Take the checking state's checks from a protected baseline, or detect a change to the tests and to the check configuration and send it for the approval [BP-0038](/software-engineering/testing/keep-tests-honest/) rule 6 requires, and run the checks against a read-only or disposable copy of the output.
5. **SHOULD** express waiting for a person as a state in the table, reachable from every state that may need one, rather than as a feature bolted on outside the loop. On entering it the run persists the state it came from, what was asked, and an identifier of the output it concerned, and then ends its process; a later process resumes it and the controller returns the run to that originating state ([BP-0140](/agent-engineering/workflow/make-agent-runs-durable-and-bound-every-wait/) rules 1 and 4). Record the answer whether it is a yes or a no. Only an answer to a request to approve that delivery counts as approval. Once a person has been asked to approve, delivery needs a yes for the current output: a no, a timeout, or no answer at all blocks it, and a later no replaces an earlier yes. An approval counts only for the output it was given for, and a changed output is checked again before delivery. Before a delivery is retried, check whether it already happened ([BP-0140](/agent-engineering/workflow/make-agent-runs-durable-and-bound-every-wait/) rule 4). How long the wait may last before it reports a timeout stays bounded under rule 2 of that practice. Waiting is not a way round [BP-0176](/security-safety/least-privilege-secrets/give-every-action-a-kind-and-decide-allow-ask-or-refuse-per/) rule 8: in the unattended mode a kind that rule turns into a refusal stays refused, and entering the waiting state does not turn it back into an ask.
6. **SHOULD** declare the exits from a stuck run as transitions in the table — back to planning with what it learned, and then to asking a person — instead of leaving the model to decide when to stop. Treat this as a separate, earlier trigger to replan: it never resets, replaces or extends any counter of [BP-0162](/agent-engineering/workflow/stop-a-refinement-loop-when-the-output-stops-changing/), and reaching a limit of that practice still stops the run. Keep its count in controller state the agent cannot edit ([BP-0162](/agent-engineering/workflow/stop-a-refinement-loop-when-the-output-stops-changing/) rule 5), and make the controller take the stuck transition, not the model. A lower count of failing tests is not an improvement in the sense [BP-0162](/agent-engineering/workflow/stop-a-refinement-loop-when-the-output-stops-changing/) rule 9 gives that word.

## When to apply

Any run whose agent can produce an externally visible result, and any run long enough to need a person to answer something. The table pays for itself where the sequence must hold every time — a pull request, a sent message, a deployment, a merged branch — because a prompt instruction is a request the model may decline and a missing arrow is not.

The cost sits in rule 4, not in the table. Confining credentials and general-purpose tools to the delivering state, taking the checks from a protected baseline, running them against a read-only copy, and having the harness reject a tool call outside the current state's set are all work in the harness, and they are what make the table hold rather than describe. A run whose agent holds a shell and a broad token in every state has a diagram, not a control.

It is not needed for a single fixed list of actions that never changes and cannot reach an externally visible result, where the code is already the table; [BP-0176](/security-safety/least-privilege-secrets/give-every-action-a-kind-and-decide-allow-ask-or-refuse-per/) makes the same point about action kinds. The trade-off is upkeep: a new state needs a row, a new tool needs a place in the per-state sets, and a state left without an exit strands the run. That is why rule 3 gives the delivering state a failure exit, rule 5 puts waiting in the table, and rule 6 declares the exits from a stall rather than trusting the model to find them.

## Procedure

1. **Name the states.** List what the run actually does, give each state the condition that ends it, and keep the set small enough to read at a glance.
2. **Draw the table.** One row per state, listing every state it may go to next. Leave out the arrows that must not exist, and keep the whole policy on one screen.
3. **Guard the arrows that matter.** A listed transition is necessary and not sufficient, so put its guard in code. The transition out of checking to the delivering state runs the controller's own acceptance predicate on the current output and is taken only when it passes ([BP-0161](/agent-engineering/workflow/decide-done-with-a-controller-run-acceptance-predicate/) rules 1 and 2). No path reaches a delivery without passing through that state, including a path that goes through waiting (rule 3).
4. **Write the transition check in code.** Between the model's answer and the action it asks for, look the requested transition up in the table and refuse anything not in it, returning the current state and the allowed moves (rule 2).
5. **Set what each state may touch.** Give each state its own tool set and its own credentials: read-only while planning, the editor and the test runner while acting, the tools and credentials that produce the externally visible result only in the delivering state, and no shell, network access or broad token anywhere else that can reach the same result. Have the harness reject a tool call that is not in the current state's set. Take the checking state's checks from a protected baseline, or detect a change to the tests or to the check configuration and send it for the approval [BP-0038](/software-engineering/testing/keep-tests-honest/) rule 6 requires, and run the checks against a read-only or disposable copy (rule 4).
6. **Put waiting in the table.** Make it reachable from every state that may need a person, and give the delivering state a failure exit. On entering waiting, persist the state the run came from, what was asked, and an identifier of the output it concerned, then end the process; when the answer arrives, a new process loads the run and the controller returns it to that originating state. Record the answer whether it is a yes or a no, and treat a timeout or no answer as a no. Count the answer as an approval only for that output, and only when the question was a request to approve that delivery. Before retrying a delivery, check whether it already happened ([BP-0140](/agent-engineering/workflow/make-agent-runs-durable-and-bound-every-wait/) rule 4) (rule 5).
7. **Declare the stuck exits.** Name the measure the replan trigger counts, keep its count in controller state the agent cannot edit, and add the arrows back to planning and then to asking a person, with the second exit as its own field. Make the controller take that transition, not the model. Keep it separate from the [BP-0162](/agent-engineering/workflow/stop-a-refinement-loop-when-the-output-stops-changing/) counters: it never resets, replaces or extends one, and reaching a limit of that practice still stops the run (rule 6).
8. **Read the table before the first run.** The whole policy should fit on one screen. If it does not, the states are not named tightly enough yet.

## Examples

The table and its guard, as runnable code. Acting has no arrow to delivering, and the guard refuses a delivery whose check has not passed on the current output:

```python
import hashlib

MOVES = {
    "planning":        ["acting", "waiting"],
    "acting":          ["checking", "waiting"],   # no arrow to delivering
    "checking":        ["acting", "planning", "delivering", "waiting"],
    "delivering":      ["checking", "delivery_failed"],
    "delivery_failed": ["checking", "waiting"],
    "waiting":         [],   # resume is the controller's move, back to the originating state
    "delivered":        [],   # terminal: a delivered run has nowhere to go
}

def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()[:12]

class Run:
    def __init__(self, output):
        self.state, self.output = "planning", output
        self.check = None       # (output digest, passed) from the controller's own run
        self.pending = None     # persisted on entering waiting
        self.approval = None    # None until a delivery approval is asked for, then (digest, True|False|None)

    def advance(self, requested, question=None, approves_delivery=False):
        if requested not in MOVES[self.state]:
            return self.state, f"refused: {self.state} cannot go to {requested}; allowed: {MOVES[self.state]}"
        if requested == "delivering":
            ok, why = self.delivery_guard()
            if not ok:
                return self.state, f"refused: {why}"
        if requested == "waiting":
            self.pending = {"from": self.state, "asked": question, "output": digest(self.output),
                            "approves_delivery": approves_delivery}
        self.state = requested
        return self.state, None

    def delivery_guard(self):
        if self.check is None:
            return False, "no acceptance run on this output"
        if not self.check[1]:
            return False, f"the acceptance run failed on output {self.check[0]}"
        if self.check[0] != digest(self.output):
            return False, "the output changed after the check passed; go to checking"
        if self.approval is not None:                     # a delivery approval has been asked for
            if self.approval[1] is not True:
                return False, "this output has no approval from a person; ask for it"
            if self.approval[0] != digest(self.output):
                return False, "the approval on record is for an earlier output; ask for approval of the current output"
        return True, ""

    def run_check(self, predicate):
        self.check = (digest(self.output), bool(predicate(self.output)))

    def resume(self, approved):
        p, self.pending = self.pending, None
        self.state = p["from"]                        # back to the originating state
        if p["approves_delivery"]:
            self.approval = (p["output"], approved)  # only an approval request sets the approval
        return self.state

    def deliver(self, send):
        if self.state != "delivering":
            return None, "refused: not in the delivering state"
        ok, why = self.delivery_guard()   # re-run on the current output, immediately before sending
        if not ok:
            return None, f"refused: {why}"
        # Contract: send must look for an existing result at the destination, for example an open
        # pull request for this branch, before creating one, whatever the output digest, and must
        # raise if it cannot tell (BP-0140 rule 4).
        try:
            send(self.output)
        except Exception as e:
            self.state = "delivery_failed"
            return None, f"unconfirmed: {e}"   # never "the send did not happen"
        self.state = "delivered"
        return "delivered", None
```

The same guard, exercised. Every line below is an assertion that holds:

```python
passing = lambda out: "OK" in out
approval = "open the pull request?"

# 1) delivery refused with no check, and with a failing check
r = Run("v1 OK"); r.state = "checking"
assert r.advance("delivering")[1] == "refused: no acceptance run on this output"
r.output = "v1 broken"; r.run_check(passing)
assert "the acceptance run failed" in r.advance("delivering")[1]

# 2) delivery allowed after a passing check, with no approval requested
r.output = "v1 OK"; r.run_check(passing)
assert r.advance("delivering") == ("delivering", None)

# 3) a yes allows delivery and resumes to checking, not planning
r = Run("v1 OK"); r.state = "checking"; r.run_check(passing)
r.advance("waiting", approval, approves_delivery=True); r.resume(True)
assert r.state == "checking"
assert r.advance("delivering") == ("delivering", None)

# 4) a no blocks delivery, and a later yes to an unrelated question does not unblock it
r = Run("v1 OK"); r.state = "checking"; r.run_check(passing)
r.advance("waiting", approval, approves_delivery=True); r.resume(False)
assert "no approval from a person" in r.advance("delivering")[1]
r.advance("waiting", "is the naming fine?"); r.resume(True)
assert "no approval from a person" in r.advance("delivering")[1]

# 5) an approval for v1 does not carry to v2, and a new approval for v2 does
r = Run("v1 OK"); r.state = "checking"; r.run_check(passing)
r.advance("waiting", approval, approves_delivery=True); r.resume(True)
r.output = "v2 OK"; r.state = "acting"; r.advance("checking"); r.run_check(passing)
assert "ask for approval of the current output" in r.advance("delivering")[1]
r.advance("waiting", approval, approves_delivery=True); r.resume(True)
assert r.advance("delivering") == ("delivering", None)

# 6) planning -> waiting -> delivering is refused
r = Run("v1 OK"); r.advance("waiting", "need a decision")
assert r.advance("delivering")[1] == "refused: waiting cannot go to delivering; allowed: []"

# 7) deliver() refuses outside delivering, and refuses an output changed after entry
sent = []
assert Run("never checked").deliver(lambda o: sent.append(o)) == (None, "refused: not in the delivering state")
r = Run("v1 OK"); r.state = "checking"; r.run_check(passing); r.advance("delivering")
r.output = "v2 UNCHECKED"
assert "go to checking" in r.deliver(lambda o: sent.append(o))[1] and sent == []

# 8) a failed send goes to delivery_failed, which has an exit
r = Run("v1 OK"); r.state = "checking"; r.run_check(passing); r.advance("delivering")
_, err = r.deliver(lambda _: (_ for _ in ()).throw(OSError("push rejected")))
assert r.state == "delivery_failed" and err == "unconfirmed: push rejected"
assert r.advance("checking") == ("checking", None)

# 9) advance() after delivery returns a refusal, not an exception
r = Run("v1 OK"); r.state = "checking"; r.run_check(passing); r.advance("delivering")
assert r.deliver(lambda o: None)[0] == "delivered"
assert r.advance("planning") == ("delivered", "refused: delivered cannot go to planning; allowed: []")
```

The refusal as it appears in the run's record, from the demonstration in the first source — a scripted model that asks to open the pull request straight after its first edit:

```text
turn 2  state=acting    requested=delivering  -> refused: acting cannot go to delivering; allowed: ['checking', 'waiting']
turn 3  state=acting    requested=checking    -> ok
```

The tool set per state (rule 4). The checks run against a read-only copy and against tests from a protected baseline, because the runner executes code the agent wrote:

```yaml
states:
  planning:   [search_code, read_file]     # reads and nothing that writes
  acting:     [edit_file, run_tests]       # the editor and the runner, inside a writable copy
  checking:   [run_tests]                  # run against a read-only copy; tests from a protected baseline
  delivering: [open_pull_request]         # the only state that holds the token
  waiting:    []                           # state persisted, process ends
```

The stuck exits, declared as transitions the controller takes rather than left to the model (rule 6):

```yaml
stuck:
  trigger: same_failing_test_total   # the same total on consecutive check runs; not an improvement in BP-0162's sense
  limit: 3                           # the earlier replan trigger, not a BP-0162 counter
  on_stuck: planning                 # with everything it learned
  on_second_stuck: waiting           # then ask a person
  owner: controller                  # the controller takes the transition, not the model
  count_state: controller_store      # the agent cannot edit the count (BP-0162 rule 5)
  bp_0162_counters: untouched        # never resets, replaces or extends one; a BP-0162 limit still stops the run
```

## Anti-patterns

- Writing "always run the tests first" in the prompt and treating the sequence as enforced.
- A table the model is shown but the harness never consults: advisory, not enforced.
- Keeping a direct arrow from acting to delivering, because the prompt already says to check first.
- Adding a plain arrow from waiting to delivering, which opens a path to a result that never passed through a check.
- Treating a listed arrow as sufficient, so a delivery proceeds on a check that failed or was never run.
- Carrying an approval over to an output that changed after it was given.
- Treating a person's no, or their silence, as permission, and delivering anyway.
- Calling the delivery step directly, so it runs without the current state and the guard being checked first.
- Resending a delivery whose reply was lost, instead of asking the destination whether the first attempt landed.
- A checking state that can edit the code or the tests it is judging, or that runs a check the agent chose.
- The same full tool set and the same broad token in every state, so a shell in acting opens the pull request without requesting a transition.
- Weakening a test while acting, where the editor can delete one before checking ever starts.
- Waiting built as a blocking prompt inside the loop, so a restarted run has no state to resume from.
- A waiting state that returns the run to a fixed state rather than to the one it came from.
- Entering the waiting state in the unattended mode to obtain an approval that [BP-0176](/security-safety/least-privilege-secrets/give-every-action-a-kind-and-decide-allow-ask-or-refuse-per/) rule 8 has already turned into a refusal.
- A stuck run that repeats the same move until the turn cap, because no arrow leads out of the state.
- Resuming an interrupted run without checking whether the delivering state already ran, so the pull request is opened twice. Running the tests twice is harmless; opening the pull request twice is not.

## Checklist

- [ ] The run is expressed as named states and every permitted transition is declared in a table the harness reads, fitting on one screen (R1)
- [ ] Each requested state change is checked against that table in code before the action runs, and a transition the table does not contain is refused (R2)
- [ ] Every path to an externally visible result passes through the checking state, including a path through waiting, the transition out of checking to the delivering state is taken only when the controller's own acceptance run passes on the current output, and the delivering state has a declared failure exit (R3)
- [ ] Each state has its own tool set and credentials, the tools and credentials that produce the externally visible result are confined to the delivering state, the harness rejects a tool call outside the current state's set, and the checks come from a protected baseline and run against a read-only or disposable copy (R4)
- [ ] Waiting for a person is a state in the table that persists the originating state, what was asked and an identifier of the output, resumes into that originating state, records the answer whether it is a yes or a no, blocks delivery on a no, a timeout or no answer and lets a later no replace an earlier yes, counts an approval only for that output, checks whether a delivery already happened before retrying it, and does not turn a BP-0176 rule 8 refusal back into an ask (R5)
- [ ] The exits from a stuck run are declared transitions the controller takes, counted in controller state, separate from the BP-0162 counters, and reaching a BP-0162 limit still stops the run (R6)
