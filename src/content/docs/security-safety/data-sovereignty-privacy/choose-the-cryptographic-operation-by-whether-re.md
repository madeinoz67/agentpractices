---
title: Choose the cryptographic operation by whether re-identification must be possible
description: Pick hashing or encryption by recovery need, deterministic only where joins demand it, and treat key access as a graded capability.
id: BP-0138
domain: D.SEC.DAT
type: guideline
roles: [implementer, reviewer, planner]
stage: [plan, build, operate]
status: draft
version: 1.1.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7]
updated: 2026-11-30
reviewed: 2026-11-30
review_by: 2027-11-30
related: [BP-0067, BP-0033, BP-0063]
superseded_by: null
sources:
  - title: "Palantir Foundry — Cipher: getting started"
    url: https://www.palantir.com/docs/foundry/cipher/getting-started/
    note: Hashing versus encryption, deterministic versus probabilistic algorithms, the key-exposing licence grade, and rate limits (rules 1 to 3 and 6)
  - title: "Palantir Foundry — Cipher: apply operations"
    url: https://www.palantir.com/docs/foundry/cipher/apply-operations/
    note: Preview shows placeholder values, not real output (rule 7)
  - title: "Palantir Foundry — Cipher: marketplace"
    url: https://www.palantir.com/docs/foundry/cipher/cipher-marketplace/
    note: A packaged channel keeps its algorithm and generates a new key at install (rule 5)
---

Hashing and encryption are used interchangeably, so a value that must be recoverable is hashed and cannot be recovered, or a value that should never be recovered is encrypted and can be. Deterministic encryption is chosen for convenience where probabilistic was required. A packaged artefact ships with a live key, and a preview is trusted to show what the operation produced.

The choice is not a matter of taste. It is decided by whether the original value must ever come back, and to whom.

## Rules

1. **MUST** choose hashing when the original value must never be recovered, and encryption when it must be recoverable under permission.
2. **MUST** use deterministic encryption only where joins or aggregation on the ciphertext demand it.
3. **SHOULD** prefer probabilistic encryption for low-cardinality or well-known data.
4. **MUST** treat key access as a graded capability and state which grade exposes raw keys to the user.
5. **MUST** generate the key when an artefact is installed or deployed, and **MUST NOT** distribute an artefact that carries a live key.
6. **MUST** rate-limit and audit per-value decryption, and keep bulk cryptographic work off the interactive path.
7. **MUST NOT** rely on a preview to show the real output of a cryptographic operation.

## When to apply

- An identifier is about to be obfuscated
- Data must be joined or aggregated on a protected value
- A decryption capability is about to be granted
- A protected artefact is packaged or deployed

## Procedure

1. Decide whether the original must ever be recovered. If not, hash; if so, encrypt.
2. Use deterministic encryption only where joins or aggregation on the ciphertext demand it, and prefer probabilistic for low-cardinality data.
3. Grant decryption as a graded capability, and state which grade exposes raw keys.
4. Generate the key at install or deploy time, and never ship a live key in the artefact.
5. Rate-limit and audit per-value decryption, and keep bulk cryptographic work off the interactive path.
6. Do not check a cryptographic result in a preview; test it where the real operation runs.

## Examples

A customer number is replaced by a hash because no workflow needs the original. A payment reference is encrypted because a support workflow must recover it for a specific caller, and that call is rate-limited and logged.

A channel is packaged for another environment. The algorithm travels; the key is generated on install, so the packaged artefact never carries a live secret.

## Anti-patterns

- Encrypting an identifier that must never be recovered.
- Hashing a value that support must recover.
- Deterministic encryption on low-cardinality data by default.
- A packaged artefact with a live key.
- Trusting a preview to show the real output.

## Checklist

- [ ] Hash or encryption is chosen by recovery need
- [ ] Deterministic encryption is used only where joins demand it
- [ ] Key access is a graded, stated capability
- [ ] Keys are generated at install
- [ ] Per-value decryption is rate-limited and audited
- [ ] Previews are not used as proof of output
