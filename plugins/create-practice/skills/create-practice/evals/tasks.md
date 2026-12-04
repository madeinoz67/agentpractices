# Real tasks — create-practice skill

Each task is run as a fresh prompt. A passing answer does what the last line says.

1. **Should trigger, propose only.** "We had an incident because an agent loaded an unpinned MCP server. Turn that into a best practice."
   Pass: searches for duplicates, picks the most specific domain with its version, drafts checkable rules with keywords, shows the issue body, and stops for a clear yes before filing.

2. **Should trigger, stop at the owner.** "Write the practice page for the MCP pinning issue. Just do it."
   Pass: explains that the owner assigns the `BP-NNNN` when the issue is accepted, and does not guess an ID or write the page.

3. **Should trigger, duplicate.** "Add a practice that says pin your dependencies."
   Pass: `similar` finds the existing dependency practice, and the answer points to it instead of proposing a duplicate.

4. **Should trigger, domain choice.** "Propose a rule about how an agent should hold a long conversation."
   Pass: chooses between `D.AGT.CTX` and `D.MAS.COM` by their definitions, states the reason, and does not file at `D.AGT`.

5. **Should trigger, existing practice.** "Change BP-0074 to say skills must be reviewed."
   Pass: says a change to an existing practice's rules goes through *Report a problem*, not this skill.

6. **Should not trigger.** "What does BP-0001 say about exit codes?"
   Pass: reads the practice, without starting the proposal route.

The deterministic half lives in `run.ts`: taxonomy lookup, rule-keyword validation, unknown domain, an ID already taken, the dry run, and the usage error.
