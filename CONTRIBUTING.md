# Contributing Guidelines

Thank you for your interest in contributing to **CLOUD DYNASTY — CREW CREDITS**!

## How to Contribute

1. Fork the repository.
2. Clone your fork:
   ```bash
   git clone https://github.com/<your-username>/crew-credits.git
   cd crew-credits
   ```
3. Create a new branch:
   ```bash
   git checkout -b feat/your-feature-name
   ```
4. Make your changes.
5. Test your changes:
   ```bash
   npm run lint
   npm test
   npm run build
   ```
6. Commit your changes with a clear, descriptive message.
7. Open a Pull Request explaining what changed and why.

## Code Guidelines

- Write clean and readable TypeScript code.
- Follow existing coding conventions (ESM imports with `.js` extensions, `bigint` cent math for financial values, canonical JSON + Ed25519/SHA-256 for protocol events).
- Preserve contributor-owned IP defaults, conflict-of-interest verification guards, and the no-`$0` recognition-only incentive policy.
- Add comments where necessary for non-obvious invariants.
- Update documentation (`README.md`, `FAQ.md`, `docs/openapi.json`) when needed.
- Test thoroughly before submitting changes.

## Reporting Issues

Use GitHub Issues (and the [`.github/ISSUE_TEMPLATE/bug_report.md`](.github/ISSUE_TEMPLATE/bug_report.md) template) to report bugs or suggest features.

Thank you for helping improve this project!
