---
title: Disclose tools progressively with a small core set
description: Start with a small core toolset and let the agent discover and enable the rest, announcing the change to the tool list.
id: BP-0171
domain: D.AGT.TOOL
type: pattern
roles: [implementer, orchestrator]
stage: [build, operate]
status: adopted
version: 1.0.1
rule_ids: [R1, R2, R3, R4, R5, R6]
updated: 2026-12-14
reviewed: 2026-12-14
review_by: 2027-06-14
related: [BP-0062, BP-0124, BP-0073]
superseded_by: null
sources:
  - title: "Craft Anything — crates/mcp/src/lib.rs (list_toolsets, enable_toolset)"
    url: https://github.com/storytold/craft-anything/blob/main/crates/mcp/src/lib.rs
    note: "Only the Essentials toolset is listed at first; list_toolsets and enable_toolset are meta-tools in that list; enabling sends notifications/tools/list_changed; behind rules 1 to 4."
  - title: "Craft Anything — docs/tools.md"
    url: https://github.com/storytold/craft-anything/blob/main/docs/tools.md
    note: "315 engine tools in 17 toolsets, with the core toolset holding 37; behind the scale the practice addresses."
  - title: "Craft Anything — crates/setup/src/skill.md"
    url: https://github.com/storytold/craft-anything/blob/main/crates/setup/src/skill.md
    note: "Tells the agent that only a small core toolset is listed at first, to call list_toolsets and enable_toolset, and to trust the live tool list and its schemas over the skill file; behind rules 2 and 4."
---

A tool list is a prompt. Loading every tool up front spends context and attention on tools the task will not use, and makes the model choose among hundreds of similar names. Trimming the list permanently means the agent cannot reach what it needs when the work changes, so the choice becomes all the tools or too few.

The resolution is disclosure over time. List a small core that is always present, including the tools to find more and to add them. Let the agent enable a toolset when the work calls for it, and tell the client the list changed so it refreshes. Scoping tools by role ([BP-0062](/agent-engineering/tool-use/scope-sub-agent-tools-and-mcp/), [BP-0124](/agent-engineering/tool-use/give-an-embedded-agent-only-the-state-and-tools-it-needs/)) decides who may use what; this practice decides when the list becomes visible at all.

## Rules

1. **MUST** list a small core toolset at the start of a connection: the discovery and enablement tools, plus the few operations most tasks use.
2. **MUST** provide a discovery tool that lists the available toolsets with their purpose and size, and an enablement tool that adds one to the current connection.
3. **MUST** announce the change to the tool list when a toolset is enabled, so the client refreshes instead of holding a stale list.
4. **MUST** put the discovery and enablement tools inside the core set; an agent that cannot find the rest is limited to the core.
5. **SHOULD** name each toolset by the kind of work it covers, and say in one line when to enable it.
6. **SHOULD** keep a deliberate escape hatch, such as a start flag, for a client that wants every tool at once, and prefer the small list by default.

## When to apply

Use it when a tool server, plugin system or generated API exposes more tools than one task can use: dozens to hundreds of operations, several domains behind one connection, or tools that only apply to a particular kind of target. It is the delivery mechanism that makes role scoping ([BP-0062](/agent-engineering/tool-use/scope-sub-agent-tools-and-mcp/)) and a single core ([BP-0073](/agent-engineering/tool-use/build-clis-and-mcp-servers-from-one-core/)) practical at that scale.

It is not worth the machinery for a server with a handful of tools, where a flat list is simpler and costs little. The trade-off is a discovery round trip and a tool list that moves: every client must refresh on the change notification, and a client that caches the list without honouring it will miss tools the agent just enabled.

## Procedure

1. Choose the core: orientation calls, the discovery and enablement tools, and the few operations nearly every task needs. Keep it small enough to read.
2. Group the rest into toolsets by the kind of work each covers, not by implementation detail.
3. Publish the discovery tool with, for each set, its id, its purpose, its size and one line on when to enable it.
4. Make enablement add the set to the current connection only, and send the tool-list-changed notification in the same step.
5. Say in the agent's instructions that the core is not the whole list, and name the discovery call.
6. Keep an explicit start flag for an all-tools client, and leave it off by default.

## Examples

A first list that can find the rest:

```json
[
  { "name": "list_toolsets", "description": "Show the tool groups, what each covers and when to enable it." },
  { "name": "enable_toolset", "description": "Add one tool group to this connection; the tool list then changes." },
  { "name": "read_file", "description": "Read a file by path." }
]
```

What discovery returns:

```json
{
  "toolsets": [
    { "id": "core", "tools": 37, "when": "always" },
    { "id": "native", "tools": 84, "when": "ELF, PE or Mach-O targets" },
    { "id": "android", "tools": 41, "when": "APK or DEX targets" }
  ]
}
```

The enable call, followed by the notification that makes the client refresh:

```text
enable_toolset { "toolset": "android" }
→ notifications/tools/list_changed
```

_Worked example: Craft Anything._ `crates/mcp/src/lib.rs` lists only the Essentials toolset at first and puts `list_toolsets` and `enable_toolset` in that list; enabling a set pushes its tools onto the connection and sends `notifications/tools/list_changed`. `docs/tools.md` counts 315 engine tools across 17 toolsets, with the core toolset holding 37. The shipped skill (`crates/setup/src/skill.md`) tells the agent that only a small core set is listed at first, to call `list_toolsets` and `enable_toolset` for the rest, and to trust the live tool list and its schemas over the skill file. A start flag, `--all-tools`, exists for a client that wants everything at once.

## Anti-patterns

- Listing every tool at connect "just in case", which spends the context the practice exists to save.
- A hard split with no discovery tool, so the agent is stuck with the core.
- Enabling a toolset without announcing the change, so the client keeps a stale list.
- Naming toolsets after implementation modules rather than the work they do.
- Turning on all tools for every client because one client failed to refresh.

## Checklist

- [ ] The connection starts with a small core that includes discovery and enablement
- [ ] Discovery lists each toolset with its purpose, size and when to enable it
- [ ] Enablement adds one set to the connection and announces the list change
- [ ] The core is sufficient to find and enable every other set
- [ ] Toolsets are named by work and carry a one-line when-to-enable
- [ ] An all-tools escape hatch exists and is off by default
