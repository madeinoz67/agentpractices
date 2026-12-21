---
title: Name event streams with one documented convention that fits every platform
description: Define one ordered stream-name pattern, size it to the strictest platform limit, and carry domain, event, environment, tenant, classification, and version, so every producer and consumer finds a stream by one name.
id: BP-0146
domain: D.SWE.API
type: guideline
roles: [planner, implementer, reviewer]
stage: [plan, build, verify, operate]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16]
updated: 2026-12-03
reviewed: 2026-12-03
review_by: 2027-06-03
related: [BP-0071, BP-0024, BP-0112, BP-0113]
superseded_by: null
sources:
  - title: "Confluent — Kafka Topic Naming Conventions: Best Practices, Patterns, and Guidelines"
    url: https://www.confluent.io/learn/kafka-topic-naming-convention/
    note: Supplies the general components and patterns (domain, data type or action, environment or region, version), the multi-tenant guidance, and the versioning, common-mistakes and security-and-compliance sections this practice is built on, as a worked example of one platform's convention.
  - title: Apache Kafka — Topic.java (name validation)
    url: https://github.com/apache/kafka/blob/trunk/clients/src/main/java/org/apache/kafka/common/internals/Topic.java
    note: Primary source for one platform's enforced limits — ASCII letters, digits, `.`, `_` and `-`, 249 characters, no `.` or `..`, and the collision of `.` and `_` in Kafka metric names — the kind of constraint rule 2 requires a pattern to satisfy.
  - title: AWS — Kinesis Data Streams CreateStream
    url: https://docs.aws.amazon.com/kinesis/latest/APIReference/API_CreateStream.html
    note: A second platform with a stricter limit. Stream names are 1 to 128 characters matching `[a-zA-Z0-9_.-]+`, showing that one pattern can be legal on Kafka and illegal on Kinesis.
  - title: "Apache Pulsar — Messaging concepts: topics"
    url: https://pulsar.apache.org/docs/next/concepts-messaging/
    note: A third platform whose topic names are `{persistent|non-persistent}://tenant/namespace/topic`, the tenant and namespace structure rule 8 accounts for.
  - title: Confluent — Formats, Serializers, and Deserializers for Schema Registry
    url: https://docs.confluent.io/platform/current/schema-registry/fundamentals/serdes-develop/index.html
    note: The default TopicNameStrategy derives a schema subject as `<topic>-key` or `<topic>-value`, the derived-name rule 15 keeps.
  - title: Confluent — Authorization in Confluent Platform
    url: https://docs.confluent.io/platform/current/security/authorization/overview.html
    note: States that ACLs control access to topics and consumer groups, which grounds rule 10 — a classification label in the name is not an access control.
---

Every producer and consumer meets at a stream name, and nothing checks that the meeting is deliberate. Teams pick names that read well inside their own service, so a second team cannot guess them, a dashboard keyed on one spelling misses the rest, and a stream that is mirrored or imported into another platform arrives with a name that platform rejects or alters.

The rules below fix that with one written convention, sized to the strictest platform the streams cross, and they keep the name honest as the data changes: a version marker only for a breaking change, a parallel migration, and a decommission date. A name is the one interface the platform does not type-check, so the convention is the check.

## Rules

### Record one convention

1. **MUST** define one ordered stream-name pattern in the repository beside the stream contracts — for example `<env>.<domain>.<entity>.<event>.v<n>` — and give every stream a name that follows it; a name that needs another order is a change to the convention, not an exception.

### Fit every platform the streams cross

2. **MUST** check the pattern against the limits of every platform the streams are created on, mirrored to or imported into — allowed characters, maximum length, and reserved or internal names — and record the strictest limit with the convention, because a name one platform accepts can be rejected or altered by another.
3. **SHOULD** use one separator for component boundaries across all streams, and confirm that no platform treats two candidate separators as equivalent (Kafka's metric names merge `.` and `_` at the same position), so the name reads the same everywhere.

### Make the name state the data

4. **MUST** put the data source or business domain and the event or action in the name — `sales.orders.created`, not `orders` — so the name alone tells a reader what the data is.
5. **MUST** use the preferred business terms from the organisation glossary for each component ([BP-0024](/knowledge-modelling/semantics-metadata/define-terms-once/)), and name the domain event rather than the source system that emits it ([BP-0112](/knowledge-modelling/ontology/model-the-domain-not-the-source-systems/)); at the raw ingestion zone the source system is the data source named by rule 4, and the business-term rule binds from the first modelled zone.
6. **MUST NOT** give a stream a generic name such as `data`, `events` or `messages`, or an abbreviation that is not in the glossary; use concrete words a new team member can read ([BP-0113](/knowledge-modelling/ontology/make-a-shared-model-navigable-by-name-alias-and-description/)).
7. **SHOULD** encode the environment (and region, where streams cross regions) in a fixed position, unless each environment runs in its own account, cluster or namespace whose name already carries it, in which case record that choice in the convention.

### Tenants and classification

8. **MUST** include the department and tenant identifiers in their documented positions when several tenants or departments share a platform, account or namespace, so streams can be filtered and isolated by tenant without a manual audit.
9. **MUST** tag every stream that carries regulated or sensitive data with the organisation's classification label (`public`, `internal`, `confidential` or `restricted`, plus a regime label such as `gdpr` or `hipaa`) in its documented position, so access policies, audits and data-governance scans can find them by prefix.
10. **MUST NOT** treat the classification label as access control: access to a stream is granted or denied only by the platform's access policies (ACLs, IAM or RBAC), and the name only records the classification.

### Version and retire

11. **MUST** add a major version marker (`v1`, `v2`, ...) only when a schema change breaks compatibility with existing consumers, following the versioning rule in [BP-0071](/software-engineering/api-interface-design/design-and-evolve-api-surfaces/).
12. **MUST** run the old and new version of a stream in parallel until every consumer has moved, then decommission the old stream after its retention period.
13. **MUST NOT** delete a stream while a consumer is still subscribed to it.
14. **MUST** treat a change to an existing stream name as a new stream plus a migration — create the new name, move producers and consumers, then decommission the old — never as an edit of the existing name.

### Derived names and enforcement

15. **SHOULD** keep the platform's default rule that derives related names (schema subjects, subscriptions, consumer groups) from the stream name, or record the chosen derivation in the convention, so the schema and consumers for a stream are found from its name.
16. **MUST** check stream names against the convention on a schedule and block creation of a non-conforming name — in CI, a creation script or a platform policy — so the convention cannot drift.

## When to apply

Creating the first event streams on a platform, onboarding a team that will create streams, or reviewing a stream-creation change. Also when a stream is mirrored, imported or migrated between platforms, when a schema registry is introduced, and when an audit finds names that no longer match the documented pattern.

### Ingestion and enrichment

A pipeline that lands source data and refines it adds a zone to the one pattern:

```text
<env>.<zone>.<domain>.<entity>.<event>.v<n>
zone ∈ { raw, clean, enriched }
```

At `raw`, the domain component is the source system, because the stream is a faithful copy and its contract is the source's. From `clean` onward it is the business domain, and the glossary mapping happens at that boundary. The event component still uses business words at every zone: `changed`, `snapshot`, `deleted`, `scored`, not the connector's op code.

| Zone | Example | What the name claims |
| --- | --- | --- |
| raw | `prod.raw.crm.contacts.changed.v1` | A copy of what CRM emitted |
| clean | `prod.clean.sales.contacts.updated.v1` | The same facts in the organisation's vocabulary |
| enriched | `prod.enriched.sales.contacts.scored.v1` | Clean facts plus one named enrichment |

Enrichment produces a new stream; it does not mutate the raw stream. Version the contract that changed, not the whole chain: a breaking source schema gives `raw` a `v2`, and the enriched stream stays `v1` unless its own output breaks. Raw is the replayable source, and clean and enriched are derived and can be rebuilt, so document retention per zone; that period is the decommission date rule 12 requires.

Ingestion streams are usually created by a connector or an infrastructure module, so the name check belongs there (rule 16), not only in a human checklist. Classification is per stream: a raw stream with unmasked regulated or sensitive data is usually `restricted`, and an enriched stream can carry a lower label only after the sensitive fields are removed.

## Procedure

1. List every platform the streams are created on, mirrored to or imported into. Record each one's allowed characters, maximum length, and reserved or internal names, then keep the strictest limit.
2. Write the pattern as ordered logical components, then one rendering per platform. A component a platform already carries in its namespace (Pulsar's tenant and namespace, for example) is not repeated in the stream part.
3. Put the convention in the repository beside the stream contracts, with the limit table, the separator, the classification labels and the version rule.
4. Create streams only through a validated path: a creation script, an infrastructure module or a CI check that runs the same name test.
5. Apply the classification and regime components to every stream that carries regulated or sensitive data, and confirm that access is granted by the platform's policies, not by the name.
6. Schedule the audit. Report non-conforming names and either rename through a migration or record an approved exception with an owner and a date.
7. When a schema changes, decide whether it is additive or breaking. Additive changes stay on the same stream; a breaking change gets a new version marker and a parallel run.
8. Move consumers to the new version one group at a time. Decommission the old stream only after consumer lag is zero and its retention period has passed.

## Examples

A convention file, kept beside the stream contracts:

```yaml
# author: Stephen Eaton
pattern: "<env>.<domain>.<entity>.<event>[.<classification>][.<regime>].v<n>"
separator: "."
render:
  kafka:   "<env>.<domain>.<entity>.<event>[.<classification>][.<regime>].v<n>"
  kinesis: "<env>.<domain>.<entity>.<event>[.<classification>][.<regime>].v<n>"
  pulsar:  "persistent://<domain>/<env>/<entity>.<event>[.<classification>][.<regime>].v<n>"
limits:
  kinesis: { pattern: "^[a-zA-Z0-9_.-]+$", max: 128 }
  kafka:   { pattern: "^[a-zA-Z0-9._-]+$", max: 249 }
classification: [public, internal, confidential, restricted]
regimes: [gdpr, hipaa, pci]
```

The same logical stream on three platforms. The Pulsar line does not repeat `prod` or `sales`, because the namespace and tenant already carry them:

```text
Kafka    prod.sales.orders.created.v1
Kinesis  prod.sales.orders.created.v1
Pulsar   persistent://sales/prod/orders.created.v1
```

A restricted stream with a regime label:

```text
prod.hr.payroll.updated.restricted.gdpr.v1
```

A creation check that runs before a stream is created:

```bash
#!/usr/bin/env bash
# author: Stephen Eaton
set -euo pipefail

name="$1"
# Kinesis is the strictest platform in this example.
max="${2:-128}"

if [[ ! "$name" =~ ^[a-zA-Z0-9._-]+$ ]]; then
  echo "reject: $name contains a character the platform does not allow" >&2
  exit 1
fi
if [[ "$name" == "." || "$name" == ".." ]]; then
  echo "reject: $name is not a legal stream name" >&2
  exit 1
fi
if (( ${#name} > max )); then
  echo "reject: $name is ${#name} characters, over the $max limit" >&2
  exit 1
fi
if [[ "$name" != *".v"* ]]; then
  echo "reject: $name has no version component" >&2
  exit 1
fi
echo "ok: $name"
```

A breaking schema change, migrated without an outage:

```text
1. Create prod.sales.orders.created.v2 beside v1.
2. Make the producer write to both streams.
3. Move one consumer group at a time to v2.
4. Wait for v1 consumer lag to reach zero.
5. Delete v1 after its retention period.
```

## Anti-patterns

- `OrderCreated`, `orders_v2` and `order-events` all naming the same logical stream, so a consumer has to ask which one is current.
- `data`, `events`, `messages` or `topic1`: names that could hold anything, so they hold the wrong thing later.
- `orders.created` next to `orders_created`. Kafka's metric names merge `.` and `_` at the same position, so the two streams share one metric series.
- A descriptive name that exceeds the strictest platform limit. It works on Kafka and fails when the stream is mirrored to Kinesis.
- Naming the stream after the consuming team (`analytics-reader-orders`). The second consumer cannot find it, and the name is wrong when the team is renamed.
- Adding `v2` to every schema change, including additive ones that existing consumers already tolerate.
- Making a breaking change on the existing stream and planning to fix consumers later.
- Deleting a stream without checking consumer groups, or before its retention period ends.
- A `secure` or `restricted` label treated as protection. Access comes from ACLs, IAM or RBAC, not from the name.

## Checklist

- [ ] One ordered pattern is written beside the stream contracts, and every stream follows it
- [ ] The pattern is checked against every platform's characters, length and reserved names, with the strictest limit recorded
- [ ] Names carry the data source or domain and the event or action
- [ ] Components use the glossary's preferred terms, and the event is named for the domain, not the source system
- [ ] No generic names, no unknown abbreviations
- [ ] Tenant and department identifiers are in their documented positions where a platform is shared
- [ ] Regulated or sensitive streams carry the classification label, and access is set by policy, not by name
- [ ] A version marker is added only for a breaking change
- [ ] The new version runs in parallel until every consumer has moved
- [ ] No stream is deleted while a consumer group is subscribed
- [ ] A name change is a new stream plus a migration, never an edit
- [ ] The creation path and the scheduled audit both enforce the convention
