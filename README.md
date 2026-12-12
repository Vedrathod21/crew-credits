# CLOUD DYNASTY — CREW CREDITS

**Protocol Foundation v0.1 (Proof of Concept)**

> Beyond Boundaries. Beyond Time.  
> Built on Vision. United by Purpose. Defined by Infinity.

## Overview

CREW CREDITS is a universal contribution ownership, verification, recognition and reward ecosystem.  
This repository contains the **first engineering milestone** defined in the Master Technical Blueprint:

- Decentralized identity (DID-style + Ed25519)
- Signed, hash-chained protocol events
- Project & contribution registry
- Evidence hashing
- Independent multi-reviewer verification
- Double-entry financial ledger (Cash + Platform Credits)

**Status:** Verified PoC — unit tests pass, end-to-end demo succeeds.  
**Not production-ready.** Consensus mechanism, fiat payment bridge and legal validation remain open gates.

## Brand

- **Organization:** Cloud Dynasty  
- **Tagline:** Beyond Boundaries. Beyond Time.  
- **Project:** CREW CREDITS — Every Contribution Recorded. Every Contributor Recognized. Every Reward Accountable.

## Quick Start

```bash
# From the project root
python -m venv .venv
source .venv/bin/activate   # or Windows equivalent
pip install -r requirements.txt
pip install -e .

# Run the live demo
python demo.py

# Run the full test suite
pytest tests/ -v --cov=crew_credits
```

## Package Layout

```
crew-credits-poc/
├── src/crew_credits/
│   ├── identity.py       # DID + Ed25519 key management
│   ├── events.py         # Signed event protocol + hash chain
│   ├── contribution.py   # Projects, contributions, evidence
│   ├── verification.py   # Independent multi-reviewer engine
│   ├── ledger.py         # Double-entry cash & credit ledger
│   └── node.py           # Simulated node (FULL type for PoC)
├── tests/
│   └── test_protocol.py  # Comprehensive automated tests
├── demo.py               # End-to-end interactive demo
├── requirements.txt
└── README.md
```

## Verified Behaviours

| Capability                        | Status   |
|-----------------------------------|----------|
| Identity creation & signing       | ✅ Pass  |
| Signature verification / tamper   | ✅ Pass  |
| Event hash-chain integrity        | ✅ Pass  |
| Contribution + evidence hashing   | ✅ Pass  |
| Conflict-of-interest rejection    | ✅ Pass  |
| Multi-reviewer approval threshold | ✅ Pass  |
| Double-entry ledger balance       | ✅ Pass  |
| Full lifecycle (submit→verify→reward) | ✅ Pass |

## Architecture Mapping (Blueprint → PoC)

| Blueprint Layer / Module          | PoC Implementation          |
|-----------------------------------|-----------------------------|
| Layer 1 — Identity                | `identity.py`               |
| Layer 4 — Event / Consensus       | `events.py` (chain only)    |
| Module 5 — Contribution Registry  | `contribution.py`           |
| Module 6 — Evidence Registry      | `contribution.py`           |
| Module 7 — Verification Engine    | `verification.py`           |
| Module 15 — Financial Ledger      | `ledger.py`                 |
| Node types                        | `node.py` (FULL aggregate)  |

## Next Gates (from Blueprint §30)

1. **Consensus Selection** — evaluate candidates for security, finality, cost, decentralization.  
2. **Fiat Payment Bridge** — compliant integration with regulated payment providers.  
3. **Legal Validation** — jurisdiction-specific analysis of copyright, inventorship, royalties, data protection.

## License & Notice

This is a research / architecture proof-of-concept under Cloud Dynasty.  
It does **not** constitute legal, financial or production advice.  
Patent inventorship, copyright ownership and contractual rights remain subject to applicable law and valid agreements.

---

**CLOUD DYNASTY**  
*One Vision. Infinite Expertise. Unified Execution.*
