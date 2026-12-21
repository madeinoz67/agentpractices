---
title: Require a machine-checkable seam in generated output
description: Require generated artefacts to expose a versioned, machine-checkable seam instead of accepting a build as proof.
id: BP-0165
domain: D.SWE.TST
type: guideline
roles: [planner, implementer]
stage: [plan, build]
status: adopted
version: 1.0.1
rule_ids: [R1, R2, R3, R4, R5, R6]
updated: 2026-12-14
reviewed: 2026-12-14
review_by: 2027-06-14
related: [BP-0059, BP-0058, BP-0161, BP-0164]
superseded_by: null
sources:
  - title: "Craft Anything — crates/ai/src/rebuild/kinds/screenshot.rs"
    url: https://github.com/storytold/craft-anything/blob/main/crates/ai/src/rebuild/kinds/screenshot.rs
    note: "The brief asks for a --screenshot <file.png> option, and a build without it or with a blank picture does not pass; behind rules 1 and 4."
  - title: "Craft Anything — crates/ai/src/rebuild/kinds/self_test.rs"
    url: https://github.com/storytold/craft-anything/blob/main/crates/ai/src/rebuild/kinds/self_test.rs
    note: "The versioned --self-test <file.json> report with move, act and hud steps, where a missing step fails as not tested; behind rules 2, 3 and 6."
  - title: "Craft Anything — crates/ai/src/rebuild/kinds/mechanics.rs"
    url: https://github.com/storytold/craft-anything/blob/main/crates/ai/src/rebuild/kinds/mechanics.rs
    note: "mechanics.json requires each value's source or an estimated flag, and the check says reading the sheet does not verify runtime behaviour; behind rule 5 and the self-report caveat."
---

A generated artefact is accepted because it builds. Nothing starts it and observes what it does, so the controller cannot tell a working program from one that compiles, draws an empty window, or returns zero. The build exit code is a check, but it is a check of the wrong thing, and a loop judged by it rewards code that never runs.

The brief has to require a seam. Before the agent starts, it is told to expose a command that starts the artefact without interaction, drives it or measures it, and writes a result the controller can read. The format is defined and versioned, the required steps are named, and a missing or blank result fails. The controller runs the seam itself. What it must not do is treat the agent's self-test as an independent oracle: a test written by the producer is a constrained self-report, useful evidence but not a second opinion.

## Rules

1. **MUST** require, in the brief for any generated artefact that runs or draws, a declared machine-checkable seam: a command that starts it with no interaction and writes a result file the controller can read.
2. **MUST** define the seam's file format in the brief, version it, and fail the artefact when a required field or step is missing.
3. **MUST** name the core behaviours the seam must report, and treat a required step that is not reported as failed ("not tested"), never as skipped.
4. **SHOULD** require a visual artefact to save a non-blank picture to a named file, and fail a blank or missing picture.
5. **SHOULD** require claimed internal values to carry provenance (a source, or marked estimated) in a machine-readable file the controller reads.
6. **MUST NOT** treat a self-test written by the producing agent as an independent oracle; run it under the controller, and record in the result that it is a constrained self-report.

## When to apply

Use it when a controller must judge generated software that a test suite cannot reach from outside: an app or game produced from a reference, a generated CLI, a prototype judged by how it behaves. It belongs in the brief, before the build, because a seam added after the fact is usually a shim that tests the shim.

It does not apply to a library whose public API is already the seam, or to work judged by an independent oracle the controller owns. It is not a substitute for that oracle; it is the minimum that lets the controller see anything at all.

The trade-off is implementation cost and a contract to maintain. Version the format and keep the required steps small. A seam that is expensive to build will be skipped, and a seam with no version will drift from its checker.

## Procedure

1. Write the seam into the brief before the agent builds: the option or command, the output path, and what it must do.
2. Define the result format and its version. Name the required steps and what each proves.
3. Have the controller run the seam headlessly, with a timeout, after the artefact is delivered.
4. Fail on a missing file, a missing required step, a blank picture, or an unreadable report.
5. Where the artefact claims internal values, read a machine-readable file that gives each value a source or marks it estimated.
6. Record in the result that a self-written test is a constrained self-report, and keep an independent check where one exists.

## Examples

A brief clause that asks for a screenshot seam:

```text
Give the program a --screenshot <file.png> option: start without taking focus,
render a few frames, save the window to that path, and exit. A build without
the option, or with a blank picture, does not pass.
```

A self-test report with the required steps:

```json
{
  "version": 1,
  "steps": [
    { "step": "move", "passed": true, "detail": "walked 3.1 m forward" },
    { "step": "act", "passed": true, "detail": "fired 5 shots, 2 hit" },
    { "step": "hud", "passed": true, "detail": "health and ammo are drawn" }
  ]
}
```

A values file that carries provenance:

```json
{
  "version": 1,
  "values": [
    { "name": "walk speed", "value": 4.5, "unit": "m/s", "source": "function 0x140012a0" },
    { "name": "crouch", "value": "hold", "estimated": true }
  ]
}
```

_Worked example: Craft Anything._ Every app and game brief carries `SCREENSHOT_CONTRACT` in `crates/ai/src/rebuild/kinds/screenshot.rs`, and `ScreenshotCheck` runs the delivered program with `--screenshot` and fails a blank image. Every game brief also carries `SELF_TEST_CONTRACT` in `kinds/self_test.rs`: a versioned report whose required steps are `move`, `act` and `hud`, where a step the game did not test is failed as "not tested". `kinds/mechanics.rs` reads `mechanics.json`, requires each value to have a source or an `estimated` flag, and says plainly that reading the sheet does not verify runtime behaviour — the self-report caveat in rule 6.

## Anti-patterns

- Accepting "it builds" as the only evidence that a generated program works.
- Adding the seam after the build, as a wrapper that exercises the wrapper instead of the artefact.
- Accepting a free-form test report with no version and no required steps.
- Treating a blank screenshot as a pass because the command exited zero.
- Counting the producer's self-test as an independent oracle.

## Checklist

- [ ] The brief requires a non-interactive command that writes a readable result
- [ ] The result format is defined and versioned in the brief
- [ ] Required behaviours are named, and an unreported step fails as not tested
- [ ] A visual artefact must save a non-blank picture, and a blank one fails
- [ ] Claimed values carry provenance or an estimated flag
- [ ] A self-written test is run by the controller and recorded as a constrained self-report
