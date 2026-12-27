# IDChain v0.1.0-preview

A tested **local developer preview** of identity attestation and resource authorization.

- Compile: Solidity 0.8.39, Cancun target, optimized bytecode.
- Automated checks: 16 passing tests on an actual local EVM and HTTP endpoint.
- Browser smoke test: Chromium registration, issuance, scoped access, expiry denial, and 390 px responsive layout passed.
- Dependency audit at release preparation: zero reported vulnerabilities with lockfile and tested overrides.
- Real-world identity verification remains intentionally out of scope. Use synthetic data only. No live chain, token, payment or production security certification.

Run `npm ci --ignore-scripts`, `npm test`, then `npm start` and open http://127.0.0.1:8787.
