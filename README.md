# 🚀 CLOUD DYNASTY — CREW CREDITS

> *Beyond Boundaries. Beyond Time.*  
> *Built on Vision, United by Purpose, Defined by Infinity.*

## 📌 What is this project?

**CLOUD DYNASTY — CREW CREDITS** is a universal contribution ownership, independent verification, verifiable film end-credit, and four-part double-entry reward platform built with TypeScript, Node.js, and Express. It helps creators, production studios, engineering teams, and node operators record evidence-backed work, include every node-owner in verifiable end-credits, preserve contributor-owned IP defaults, and distribute real cash and platform credits instead of a `$0` recognition-only economy.

---

## 🎯 Problem Statement

Many creators, technical contributors, and infrastructure operators face challenges such as:

- **Missing or disputed credits**: Genuine contributors and node operators are omitted from official production end-credits without verifiable evidence.
- **Unfair IP loss**: Rights are silently assumed to belong to platforms or studios without explicit signed agreements.
- **$0 recognition-only economies**: Contributors and patent/IP creators receive symbolic points without real cash or contractually defined credit/royalty incentives.
- **Biased verification & opaque accounting**: Self-reviews, missing audit trails, floating-point rounding errors, and unguarded duplicate payouts erode trust.

---

## ✨ Features

- **Layer 1 Decentralized Identity (`Ed25519`)**: Create DIDs, sign payloads, rotate keys while preserving verification history, and revoke compromised keys.
- **Verifiable Film & Project End-Credits**: Generates SHA-256-digested official credit rolls grouped by department, including **every cluster node-owner's name** alongside verified crew contributors.
- **Cash & Credits Economy Guard (No `$0` Economy)**: Rejects `$0` recognition-only incentive packages (`POST /api/v1/ledger/incentive-package`) and audits verified contributors, IP/patent claimants, and node-owners for missing cash/credit backing.
- **Four-Part Integer-Cent Double-Entry Ledger**: Strictly separates Cash Rewards, Platform Credits, Royalties, and Revenue Sharing using `bigint` cent math, overpayment caps, idempotency keys, and compensating reversals.
- **Independent Verification & Appeals**: Enforces conflict-of-interest checks (contributors cannot review themselves; prior reviewers cannot act as final arbiters).
- **Contributor-Owned IP & Multi-Party Agreements**: Records copyright, patent-related disclosures, and Ed25519-signed royalty/license contracts.
- **Multi-Node Hash-Chained Replication**: Synchronizes signed canonical-JSON events across `FULL`, `AUDIT`, and `LEDGER` peer nodes and rejects forged payloads.
- **Advisory Heuristic Intelligence & Cloud Dynasty UI**: Scans for duplicate evidence hashes, duplicate titles, unverified rewards, and `$0` recognition gaps inside a Cloud Dynasty Celestial Sovereignty web interface.

---

## 🛠️ Tech Stack

- **Runtime**: Node.js 22+ (ESM / `NodeNext`)
- **Language**: TypeScript 7 (`strict`)
- **Backend Framework**: Express 5 (`server.ts`, `src/app.ts`)
- **Cryptography & Persistence**: Built-in `node:crypto` (Ed25519, SHA-256), path-confined JSON checkpoints (`.data/`), PostgreSQL reference migration (`migrations/001_initial_schema.sql`)
- **API Documentation**: OpenAPI 3.1 (`docs/openapi.json` served at `/api/v1/openapi.json`)
- **Frontend**: Vanilla HTML/CSS/JS with Cloud Dynasty design tokens (`Cormorant Garamond`, `Instrument Serif`, `Manrope`, `Space Grotesk`, `IBM Plex Mono`)
- **Testing & Tooling**: `tsx`, `node:test`, `tsc --noEmit`

---

## 📥 Installation

```bash
# 1. Clone the repository
git clone https://github.com/Vedrathod21/crew-credits.git
cd crew-credits

# 2. Install dependencies
npm install

# 3. Copy environment template (optional)
cp .env.example .env

# 4. Run type-check and test suite
npm run lint
npm test
```

---

## 🚀 How to Use

### Start the Development Server

```bash
npm run dev
```

Open **`http://localhost:3000`** in your browser to explore the **Cloud Dynasty — Crew Credits** dashboard.

### Build & Run for Production

```bash
npm run build
npm start
```

### Key Interactive Workflows

1. **Run Live Demo**: Executes the multi-node pilot film lifecycle (DID creation, 3 node-owner bindings, SHA-256 evidence, 2-of-2 verification, patent disclosure, cash + credits + royalty payouts, and peer replication).
2. **Bind Node Owners (`07 · Governance`)**: Assign any DID to a cluster node so their name is cryptographically included in official end-credits.
3. **Issue Cash + Credits Incentives (`06 · Ledger`)**: Post non-zero cash and platform-credit packages (`$0` packages are blocked with HTTP `400`).
4. **Inspect End-Credits & Export**: View official credit rolls in **03 · Credits**, download the OpenAPI 3.1 spec, or export the signed JSON state bundle.

---

## 🏗️ Project Architecture

The project follows a modular architecture:

- **Input Layer**: Express 5 REST router (`/api/v1/*` and `/api/*`), JSON schema validation, Ed25519 signature inputs, SHA-256 evidence uploads, and the Cloud Dynasty dashboard (`public/index.html`).
- **Processing Layer**: `IdentityManager` (`identity.ts`), `OrganizationRegistry` (`organization.ts`), `ContributionRegistry` (`contribution.ts`), `VerificationEngine` (`verification.ts`), and `NodeCluster` (`node.ts`) managing signed hash-chained `EventStore` replication (`events.ts`).
- **Logic Layer**: `OwnershipRegistry` (`ownership.ts`), `FinancialLedger` (`ledger.ts` with `bigint` double-entry accounting and `$0` recognition-only guards), `generateOfficialCreditRoll` (`credits.ts`), `GovernanceAndDisputeEngine` (`governance.ts`), `INDUSTRY_TEMPLATES` (`templates.ts`), and `analyzeNodeIntelligence` (`intelligence.ts`).
- **Output Layer**: SHA-256-digested film & node-owner credit rolls, balanced multi-currency journal statements, OpenAPI 3.1 specification (`docs/openapi.json`), PostgreSQL reference schema (`migrations/001_initial_schema.sql`), and local checkpoint files (`persistence.ts`).

---

## 💡 Why use this project?

- **Verifiable Trust Without Central Overreach**: Every action is a signed, hash-chained protocol event replicated across independent Audit and Ledger peers.
- **Protects Creators & Node Operators Equally**: Both artistic/technical contributors and infrastructure node-owners receive verifiable end-credit attribution and real cash/credits incentives.
- **Audit-Grade Financial Math**: Eliminates floating-point drift, blocks overpayments, prevents duplicate settlements via idempotency keys, and enforces strict debit/credit balance per currency.
- **Clear Scope Honesty**: Separates implemented proof-of-concept capabilities from open external production gates (consensus selection, regulated fiat payment rails, and jurisdictional legal review).

---

## ❓ Frequently Asked Questions (FAQ)

### What is this project?
**CLOUD DYNASTY — CREW CREDITS** is a proof-of-concept platform for recording contributions, verifying evidence independently, preserving contributor-owned IP defaults, crediting node-owners in official film end-credits, and accounting for cash, platform credits, royalties, and revenue sharing.

### Is this project free?
Yes, the source code is freely inspectable for research, learning, and local development. See the License section below for current repository status.

### How can I install it?
Ensure Node.js 22+ is installed, run `npm install`, and start the server with `npm run dev`. See [Installation](#-installation) or [`FAQ.md`](FAQ.md) for more details.

### Can developers contribute?
Yes! Contributions, bug reports, security reviews, and documentation improvements are welcome. Please read [`CONTRIBUTING.md`](CONTRIBUTING.md) before opening a Pull Request.

### Is it suitable for beginners?
Yes. Each protocol domain lives in a clean, well-typed module under `src/crew_credits/` with a runnable end-to-end `demo.ts` and readable tests in `tests/`.

---

## 🤝 Contributing

Contributions are welcome! Please review [`CONTRIBUTING.md`](CONTRIBUTING.md) for workflow steps and code guidelines, and check [`AUTHOR/ABOUT.md`](AUTHOR/ABOUT.md) to learn more about the author.

---

## 🐛 Issues and Feedback

Found a bug or unexpected behavior? Open an issue using our structured template at [`.github/ISSUE_TEMPLATE/bug_report.md`](.github/ISSUE_TEMPLATE/bug_report.md).

---

## 📄 License

This repository is currently marked `"private": true` in `package.json` as an active **Cloud Dynasty** architecture & protocol proof-of-concept (no separate open-source `LICENSE` file is bundled yet). It does not constitute legal, financial, or production compliance advice.

---

## ⭐ Support

If you find **CLOUD DYNASTY — CREW CREDITS** helpful, star the repository on GitHub, share feedback via Issues, or collaborate with the maintainer (`vedrathod2003@gmail.com`).
