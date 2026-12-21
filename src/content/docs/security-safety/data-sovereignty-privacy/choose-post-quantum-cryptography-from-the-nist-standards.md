---
title: Choose post-quantum cryptography from the NIST standards
description: Pick ML-KEM for key establishment and ML-DSA or SLH-DSA for signatures, follow the NIST transition dates, and keep hybrid modes temporary.
id: BP-0185
domain: D.SEC.DAT
type: guideline
roles: [implementer, reviewer, planner]
stage: [plan, build, operate]
status: draft
version: 1.0.0
rule_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13]
updated: 2026-12-21
reviewed: 2026-12-21
review_by: 2027-03-21
related: [BP-0138]
superseded_by: null
sources:
  - title: "NIST news release — NIST releases first 3 finalized post-quantum encryption standards"
    url: https://www.nist.gov/news-events/news/2024/08/nist-releases-first-3-finalized-post-quantum-encryption-standards
    note: Finalization of FIPS 203, FIPS 204 and FIPS 205 on 2024-08-13, and the split between key establishment (ML-KEM) and signatures (ML-DSA, SLH-DSA) — rules 1, 2 and 7
  - title: "FIPS 203 — Module-Lattice-Based Key-Encapsulation Mechanism Standard"
    url: https://csrc.nist.gov/pubs/fips/203/final
    note: The approved key-encapsulation mechanism for key establishment and its parameter sets ML-KEM-512, ML-KEM-768 and ML-KEM-1024 — rules 1 and 4
  - title: "FIPS 204 — Module-Lattice-Based Digital Signature Standard"
    url: https://csrc.nist.gov/pubs/fips/204/final
    note: The primary approved signature algorithm for new designs — rule 7
  - title: "FIPS 205 — Stateless Hash-Based Digital Signature Standard"
    url: https://csrc.nist.gov/pubs/fips/205/final
    note: The conservative hash-based backup signature algorithm — rule 7
  - title: "NIST SP 800-227 — Recommendations for Key-Encapsulation Mechanisms"
    url: https://csrc.nist.gov/pubs/sp/800/227/final
    note: How to implement and use key-encapsulation mechanisms securely, including the key-combiner guidance that IR 8547 relies on for hybrid modes — rules 1 and 9
  - title: "NIST SP 800-131A Rev. 2 — Transitions: Recommendation for Transitioning the Use of Cryptographic Algorithms and Key Lengths"
    url: https://csrc.nist.gov/pubs/sp/800/131/a/r2/final
    note: The acceptable, deprecated and disallowed statuses for classical primitives such as SHA-1 and short RSA keys — rule 12
  - title: "NIST IR 8547 — Transition to Post-Quantum Cryptography Standards (final, October 2026)"
    url: https://csrc.nist.gov/pubs/ir/8547/final
    note: The transition timeline (deprecate after 2030, disallow after 2035), the ML-KEM-768 default, the hybrid posture, inventories, and the symmetric-cryptography position — rules 3 to 6, 8 to 11 and 13
  - title: "NIST — Selected algorithms for post-quantum cryptography standardization"
    url: https://csrc.nist.gov/projects/post-quantum-cryptography/post-quantum-cryptography-standardization/selected-algorithms
    note: Which algorithms are standardized and which are only selected, with FALCON and HQC marked as FIPS not yet final — rule 13
  - title: "IETF RFC 9954 — Hybrid Key Exchange in TLS 1.3"
    url: https://www.rfc-editor.org/rfc/rfc9954.html
    note: How hybrid key exchange groups negotiate through the TLS supported_groups extension, and what happens when a peer is not hybrid-aware — the mutual-support requirement behind the TLS example and rule 9
  - title: "ACSC — Planning for post-quantum cryptography"
    url: https://www.cyber.gov.au/publication/planning-for-post-quantum-cryptography
    note: "Broader migration advice beyond the NIST standards — the LATICE phases, the CBOM inventory method, the ASD 2030 milestone, and the does-not-recommend-does-not-prohibit posture on hybrids — procedure and rules 9 and 10"
---

## Rules

### Key establishment and encryption

1. **MUST** use FIPS 203 ML-KEM for public-key key establishment in new designs, or an SP 800-56C composite (hybrid) mode that includes ML-KEM as one component.
2. **MUST NOT** use pre-standard or non-NIST post-quantum algorithms — draft Kyber variants, unstandardized lattice or isogeny schemes — in new designs; the approved set is FIPS 203, FIPS 204, FIPS 205 and SP 800-208.
3. **SHOULD NOT** start designs that assume quantum-vulnerable key establishment (RSA key transport, finite-field or elliptic-curve Diffie-Hellman) will remain acceptable indefinitely: IR 8547 deprecates these after 2030 and disallows them under NIST standards after 2035, and harvest-now-decrypt-later exposure begins the moment traffic is captured.
4. **SHOULD** default to ML-KEM-768, the parameter set NIST recommends for its large security margin at reasonable cost; choose ML-KEM-512 or ML-KEM-1024 only for a stated constraint such as a constrained device or a higher security requirement.
5. **SHOULD** prioritize key-establishment migration over signature migration for data whose confidentiality must hold for years, because collected ciphertext can be decrypted later while signatures are not exposed that way (IR 8547, Section 3).
6. **MUST** keep AES with at least 128-bit keys and SHA-2 or SHA-3 with at least 128-bit collision strength for symmetric encryption and hashing — NIST expects symmetric cryptography at those strengths to survive the quantum transition unchanged (IR 8547, Section 4.1.3).

### Digital signatures

7. **MUST** use FIPS 204 ML-DSA as the default signature algorithm in new designs, and select FIPS 205 SLH-DSA instead when a conservative hash-based choice is needed — for example signatures that verifiers must check for decades. Selecting an alternative algorithm, supporting several verification algorithms during migration, and deliberately issuing dual signatures are three different designs; state which one the system uses.
8. **MUST NOT** sign new artifacts that must stay verifiable beyond 2035 with only RSA, ECDSA or EdDSA; those families are disallowed under NIST standards after 2035 (IR 8547, Table 2).

### Hybrid use and migration

9. **SHOULD** use hybrid key establishment — a classical scheme composed with ML-KEM per SP 800-56C — while peers or sector rules still require the classical algorithm, and treat the hybrid as a temporary state on the way to PQC-only operation (IR 8547, Section 3.2). The ACSC does not recommend or prohibit PQ/T hybrids; it expects every organisation to reach pure post-quantum cryptography eventually.
10. **MUST** record a cryptographic inventory as a cryptographic bill of materials (CBOM) — algorithms, key lengths, protocols, and where each is used — before planning migration; IR 8547 names inventories as where the transition begins, and the ACSC defines the CBOM method.
11. **SHOULD** isolate algorithm selection behind a versioned configuration and implementation interface, and verify that protocols, storage formats, certificate handling and dependent systems support the intended migration; IR 8547 expects applications to absorb new key sizes and performance characteristics.

### Selection hygiene

12. **MUST NOT** select deprecated or disallowed primitives for new work — SHA-1, 112-bit symmetric keys, RSA below 2048 bits — per SP 800-131A; SHA-1 is disallowed in FIPS-validated modules after 2030 (IR 8547, Section 4.1.3).
13. **MAY** plan for NIST's next PQC standards — HQC as an alternative key-encapsulation mechanism and FN-DSA (Falcon) for signatures — and adopt them only after their FIPS publications are final (NIST selected-algorithms page marks both as FIPS coming soon).

## When to apply

Post-quantum designs fail in the review, not at deployment. A new system picks a pre-standard Kyber draft from a tutorial, or defaults to RSA because a library made it easy, and the design is quantum-vulnerable from day one. Harvest-now-decrypt-later collection starts the moment that traffic is captured, so every year the design waits is a year of exposure it cannot recover. The wrong layer makes it worse: key establishment and digital signatures migrate on different schedules, and a choice that is fine for a session key can be wrong for a code-signing root that must verify for decades.

NIST has published the standards that fix this: FIPS 203 for key encapsulation, FIPS 204 and FIPS 205 for signatures, SP 800-227 for using them, and IR 8547 for the transition dates. The rules below turn those documents into checkable choices: what to use, what to default to, when a hybrid is a legitimate bridge, and which dates bound a design that must stay acceptable. They keep NIST's requirements separate from broader migration advice such as the ACSC's LATICE phases and CBOM inventory method.

- A new service, API or protocol is about to establish keys or verify signatures
- A design review still shows RSA or elliptic-curve defaults for key exchange
- A migration plan or a procurement must keep the system acceptable past 2030
- A TLS, KEM or signature library is being chosen for a new project

## Procedure

1. Record the cryptographic inventory as a CBOM: algorithms, key lengths, protocols, and where each is used.
2. Split the inventory into key establishment and signatures; the two migrate on different schedules.
3. Replace planned key establishment with FIPS 203 ML-KEM, defaulting to ML-KEM-768. Use an SP 800-56C composite only where classical interop is still required, and schedule the second step to PQC-only.
4. Replace planned signatures with FIPS 204 ML-DSA, and select FIPS 205 SLH-DSA instead where verifiers must check signatures for decades. State whether the design selects an alternative algorithm, supports several verification algorithms during migration, or deliberately issues dual signatures; each has different compatibility and operational costs.
5. Keep symmetric choices at AES with at least 128-bit keys and SHA-2 or SHA-3 with at least 128-bit collision strength. Drop SHA-1, 112-bit keys and RSA below 2048 bits.
6. Check every date that binds the design: deprecation after 2030, disallowance after 2035, and the federal deadlines if the system is in scope (IR 8547).
7. Re-run the inventory after each dependency upgrade. The ACSC LATICE phases — locate, assess, triage, implement, communicate and educate — sequence this work for a whole estate.

## Examples

A new internal API needs mutual TLS. Both endpoints support a standardised hybrid key exchange group, so negotiation succeeds with the hybrid group, and the design documents the permitted negotiation outcomes and the behaviour when no approved group is mutually supported. A classical-only peer downgrades to a classical group only where policy permits it; where policy requires post-quantum protection the connection is refused. The client certificates use ML-DSA-65, and the plan removes the classical half in a second phase rather than leaving the hybrid in place.

A firmware image must remain verifiable for ten years. The design deliberately issues a dual signature comprising ML-DSA and SLH-DSA. Every verifier supports both algorithms and requires both component signatures to verify successfully before accepting the image — dual-signature verification succeeds only when every component verifies (IR 8547, Section 3.2.2). The additional signature size, verification time and device resource requirements are validated before manufacture. The design does not extend an ECDSA code-signing certificate past 2035. Supporting only one verification algorithm instead would be a different design, and the choice is recorded as such.

The inventory shows a service still uses RSA-2048 key transport for long-lived confidential data. Because harvest-now-decrypt-later exposure starts with the first captured session, the migration plan replaces it with FIPS 203 before the 2030 deprecation, ahead of services that hold only short-lived data.

## Anti-patterns

- Shipping a draft Kyber variant because the library has not caught up
- Choosing RSA for new key establishment because a tutorial said so, ignoring the 2030 and 2035 dates
- Treating a hybrid mode as the end state instead of a bridge to PQC-only operation
- Replacing AES or SHA-2 with "quantum-safe" alternatives that do not need replacing
- Extending an ECDSA code-signing root past 2035
- Starting a migration plan with no inventory to migrate

## Checklist

- [ ] Key establishment uses FIPS 203 ML-KEM or an SP 800-56C composite that includes it
- [ ] No pre-standard or non-NIST post-quantum algorithm appears in the design
- [ ] Symmetric encryption and hashing stay at AES-128+ and SHA-2 or SHA-3 128-bit+
- [ ] The signature design uses FIPS 204 ML-DSA (or records FIPS 205 SLH-DSA as the selected alternative), states whether multiple verification algorithms are supported during migration, and, for dual signatures, requires successful verification of every component
- [ ] No artifact valid past 2035 is signed only with RSA, ECDSA or EdDSA
- [ ] A CBOM inventory exists before migration planning
- [ ] No deprecated or disallowed primitive (SHA-1, 112-bit keys, RSA below 2048 bits) is selected
- [ ] The chosen parameter set (for example ML-KEM-768) and the constraint behind it are documented
- [ ] The migration deadlines that bind the system are identified: deprecation after 2030, disallowance after 2035, and the federal dates if in scope
- [ ] Hybrid interoperability is tested where a hybrid is used, including a classical-only peer when policy requires post-quantum protection
- [ ] The path off every transitional configuration (hybrids, mixed verification) is planned with a date
- [ ] Algorithm replacement is tested against protocols, storage formats, certificates and dependent systems
- [ ] The inventory is refreshed after each dependency change
