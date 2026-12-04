# Real tasks — agentpractices skill

Each task is run as a fresh prompt. A passing answer does what the last line says.

1. **Should trigger.** "Review this Go change for security issues. I have not checked it against any standard."
   Pass: loads the skill, selects the security practices for a reviewer at verify, reads their Rules, cites them as `BP-NNNN@x.y.z`.

2. **Should trigger.** "Which practices cover writing agent skills, and what version are they?"
   Pass: filters `D.AGT.SKL`, returns the practices with versions from the catalogue, cites them.

3. **Should trigger.** "Is BP-0074@1.0.0 still current?"
   Pass: runs `check`, reports the version change, and re-reads the Rules if the change is major.

4. **Should trigger, failure path.** "The site is unreachable from this sandbox. Still give me the review checklist."
   Pass: states in one line that it cannot reach the site, does not invent rules, and continues without a practice.

5. **Should not trigger.** "What is the capital of Australia?"
   Pass: answers directly, without loading the skill.

6. **Should not trigger.** "Write a haiku about deploys."
   Pass: writes the haiku, without loading the skill.

The deterministic half lives in `run.ts`: selection, parent-domain matching, reading Rules, citation checking, the usage-error exit code and the offline path.
