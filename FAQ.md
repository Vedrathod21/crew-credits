# 🧑‍🔬 Frequently Asked Questions (FAQ) — CLOUD DYNASTY CREW CREDITS

---

## General Questions

### What is CLOUD DYNASTY — CREW CREDITS?
**CLOUD DYNASTY — CREW CREDITS** is a universal contribution ownership, independent verification, verifiable film/project end-credit, and four-part double-entry reward ecosystem. It ensures that genuine contributors and node-owners receive permanent, evidence-backed recognition along with real cash, platform credits, royalties, and revenue-share accounting — rather than a `$0` recognition-only economy.

### Why was this project created?
It was created to solve credit omission, unfair IP forfeiture, opaque payout accounting, and `$0` recognition-only exploitation across film, media, software, research, and collaborative industries.

### Who can use this project?
Film crews, production studios, independent creators, software/AI engineers, research teams, node operators, and open-source developers studying decentralized verification and double-entry reward architectures.

---

## Installation Questions

### How do I install this project?
1. Clone the repository: `git clone https://github.com/Vedrathod21/crew-credits.git`
2. Move into the project directory: `cd crew-credits`
3. Install dependencies: `npm install`
4. Start the local server: `npm run dev` (opens on `http://localhost:3000`)

### What are the requirements?
- **Node.js** `22.x` or newer
- **npm** `10.x` or newer (or `bun`)
- No external database or API keys are required to run the in-memory + local checkpoint proof-of-concept; an optional PostgreSQL schema is provided in `migrations/001_initial_schema.sql`.

---

## Technical Questions

### Which technologies are used?
- **Backend & Protocol**: TypeScript (ESM), Node.js `node:crypto` (Ed25519 signatures & SHA-256 hash chaining), Express 5
- **Accounting**: `bigint` integer-cent double-entry ledger across Cash, Platform Credits, Royalties, and Revenue Sharing
- **Frontend**: HTML5, CSS3 (Cloud Dynasty Celestial Sovereignty design tokens), Vanilla TypeScript/JavaScript UI
- **API & Testing**: OpenAPI 3.1 (`docs/openapi.json`), `tsx`, `node:test`, and `tsc --noEmit`

### Can I modify the source code?
Yes. All protocol engines live modularly under `src/crew_credits/` (`identity.ts`, `organization.ts`, `events.ts`, `contribution.ts`, `verification.ts`, `ownership.ts`, `credits.ts`, `ledger.ts`, `governance.ts`, `intelligence.ts`, `persistence.ts`, `node.ts`), and the Express router lives in `src/app.ts`.

### Does it support APIs?
Yes. Every capability is exposed over versioned JSON REST endpoints under `/api/v1/` (and `/api/`), including `/api/v1/health`, `/api/v1/state`, `/api/v1/credits/roll/:projectId`, `/api/v1/ledger/incentive-package`, `/api/v1/cluster/nodes/:nodeId/owner`, `/api/v1/intelligence`, and `/api/v1/openapi.json`.

---

## Contribution Questions

### How can I contribute?
Fork the repository, create a feature branch, make clean changes, verify with `npm run lint` and `npm test`, and submit a Pull Request. Full instructions are in [`CONTRIBUTING.md`](CONTRIBUTING.md).

### How can I report bugs?
Use the GitHub Issue template at [`.github/ISSUE_TEMPLATE/bug_report.md`](.github/ISSUE_TEMPLATE/bug_report.md) and include clear reproduction steps, environment details, and error logs.

---

## Support

For questions, collaborations, or architecture feedback:
- **Author**: Rathod Ved Manishkumar ([`AUTHOR/ABOUT.md`](AUTHOR/ABOUT.md))
- **Email**: `vedrathod2003@gmail.com`
- **GitHub**: [https://github.com/Vedrathod21](https://github.com/Vedrathod21)
