# Changelog

## 0.1.0-preview

- Replaced the empty/incomplete identity contract with an executable Solidity attestation and scoped access-control registry.
- Separated subject opt-in, issuer verification and resource manager permission; added default deny, revocation, expiration, version/epoch invalidation, pause and two-step administration.
- Added a self-contained English local demo using synthetic accounts and a temporary in-process Ethereum chain.
- Retired biometric-upload and placeholder verification sketches without rewriting repository history.
- Added dependency lockfile, compile tool, automated EVM and HTTP integration tests, security guidance and migration notes.
- No live deployment, production KYC integration, biometric collection, wallet secrets, real currency or token issuance.
