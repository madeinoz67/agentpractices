---
title: Prove the deployed version, not just the green build
description: Expose the deployed build identity on a health endpoint, fail the deploy unless production reports the commit just shipped, and record what was live.
id: BP-0148
domain: D.OPS.OBS
type: guideline
roles: [implementer, reviewer, orchestrator]
stage: [verify, operate]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9]
updated: 2026-12-03
reviewed: 2026-12-03
review_by: 2027-06-03
related: [BP-0125, BP-0131, BP-0106]
superseded_by: null
sources:
  - title: Google Cloud Deploy — Verify your deployment
    url: https://cloud.google.com/deploy/docs/verify-deployment
    note: Establishes post-deployment verification as a distinct stage of the delivery pipeline rather than a manual smoke test, behind rules 2 and 4.
  - title: Kubernetes — Liveness, Readiness and Startup Probes
    url: https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/
    note: Defines the health endpoint mechanism these rules extend from liveness to build identity, behind rule 1.
  - title: Railway — Your AI wants to nuke your database
    url: https://blog.railway.com/p/your-ai-wants-to-nuke-your-database
    note: Describes a platform changing its API so that deletions become reversible, showing that recovery depends on knowing exactly what state the system is in; behind rules 5 and 6.
---

A pipeline that reports success is describing the build. A merged pull request is describing the code. Neither says which version is answering requests, and the gap between them is where a release quietly fails: the deploy job passes but the rollout stalls at 30 percent, the rollback puts back yesterday's image, the queue consumer keeps draining on the old code while the web tier is new. Everyone reads "deployed" and nothing contradicts them.

An agent is worse off here than a person, because the agent's evidence stops at the edge of the pipeline. It can read CI output, and it cannot open production. Ask it whether a change is live and it will answer from the pull request, confidently, and be wrong.

The rules below make the deployed version something the system reports rather than something a person believes. A health endpoint that names the build, a check that fails when production reports a different commit, and a change record that keeps the answer available after the fact.

## Rules

1. **MUST** expose a health endpoint that returns the deployed build identity (commit SHA, image digest or version) in its response, alongside the status.
2. **MUST** run a post-deploy check that reads that identity and fails unless it matches the commit just deployed.
3. **MUST NOT** treat a successful deploy step, a green pipeline or a merged pull request as evidence that the new version is serving traffic.
4. **MUST** run a smoke check against the deployed version after the identity check passes, covering the path the change touched.
5. **MUST** guard the deploy so it refuses to put an older commit into production than the one already there, unless a person explicitly forces it.
6. **MUST** record the deployed identity with the release entry, so what was live at a given time is answerable after the fact.
7. **MUST** hand agents the same post-deploy check as a command they can run, and require its output as the evidence for a production-affecting change.
8. **SHOULD** alert on drift between the identity production reports and the identity the release record names.
9. **MUST** distinguish in the change record what the feature tests proved (the behaviour) from what the health check proved (which build is running).

## When to apply

Use it for anything that deploys repeatedly to an environment people depend on: a web service, a worker fleet, an API, a scheduled job that runs the same image. It matters most where several agents ship in parallel, because the one that merges last is not necessarily the one whose code is live.

Apply it to a library, a CLI or a container image by substituting the published artefact for the running service: the check reads the version a consumer actually resolved, not the version the release notes claim.

Do not build it for a component with no deployment step. And do not let the identity check replace the smoke check or the tests: knowing which build runs tells you nothing about whether it works, which is why rule 4 exists separately.

## Procedure

1. Add the build identity to the health response, injected at build time rather than read from the working tree.
2. Write a check that reads the identity from the deployed host and compares it with the commit being deployed.
3. Add the check to the deploy pipeline as a step that can fail the deploy, after the rollout completes.
4. Add the smoke check for the path the change touched, and run it after the identity check.
5. Add the version guard to the deploy path, so an older commit is refused unless a person overrides.
6. Record the identity in the release entry.
7. Expose the check to agents as a command with a non-zero exit on mismatch.
8. Alert on drift: a scheduled comparison of what production reports against what the release record says.

## Examples

A health endpoint that names the build:

```json
GET /health
{
  "status": "ok",
  "commit": "9f2c1ab",
  "built": "2026-12-03T21:14:07Z"
}
```

The post-deploy check, as a step that fails the pipeline:

```sh
# deploy.yml, after the rollout step
deployed=$(curl -fsS https://api.example.com/health | jq -r .commit)
if [ "$deployed" != "$GITHUB_SHA" ]; then
  echo "production reports $deployed, expected $GITHUB_SHA" >&2
  exit 1
fi
```

The same check, handed to an agent as one command:

```sh
$ control-example health --sha 9f2c1ab
production: commit 9f2c1ab (ok)
```

An agent that has merged a change runs that command before it reports the change as shipped, and pastes the output into the pull request's evidence.

## Anti-patterns

- Treating "the deploy workflow went green" as proof the change is live.
- A health endpoint that returns `{"status":"ok"}` and nothing else, which cannot distinguish a new build from an old one.
- Reading the commit from the repository or the environment variable of the deploy job rather than from the response production serves.
- Letting the deploy roll back to an older commit silently because the pipeline retried an earlier run.
- Recording the deployed version only in a chat message, so the answer is lost within a day.
- Giving an agent the deployment command but not the verification command, so its only evidence is the exit code of the thing it just ran.

## Checklist

- [ ] The health endpoint returns the deployed build identity
- [ ] A post-deploy check fails unless production reports the commit just deployed
- [ ] No one treats a green pipeline or a merged pull request as evidence of what is live
- [ ] A smoke check runs against the deployed version after the identity check
- [ ] The deploy refuses an older commit than production already runs, unless forced
- [ ] The deployed identity is recorded with the release entry
- [ ] Agents can run the same check as a command and cite its output
- [ ] Drift between reported and recorded identity raises an alert
- [ ] The change record separates what the tests proved from what the health check proved
