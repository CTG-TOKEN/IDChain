# Security policy and threat model

This repository is a local-only, unaudited experimental prototype. Do not use it to identify people, authenticate production users, handle real funds, apply access decisions with legal consequences, or deploy it to a public chain.

## Assets and trust boundaries

- Contract state: enrolled wallet addresses, issuer assertions and expiry, specific resource permissions, roles and lifecycle events. Public chain metadata is observable by anyone and may be linkable.
- Trusted role keys: admin, issuers and resource managers. The demo seeds public test wallets and holds no real secrets. It uses a single administrator for simplicity, not a production governance design.
- Access to any off-chain resource requires separate authentication, fresh contract lookup and domain policy. A role holder's assertion is not identity proof.
- No external verification provider, government lookup, biometric image, identity document, personal attribute, token, or payment is accepted.

## Behavior covered by the tests

- Default deny on every unregistered, unverified, ungranted, expired or revoked identity.
- Role isolation: only active issuers issue, only the resource manager grants scoped rights, only specifically authorized actors revoke.
- Issuer epoch and resource epoch rotation prevent stale grants or attestations reappearing on reactivation; credential version binds permissions to issuance.
- Subject withdrawal blocks issuance until fresh opt-in. The administrator can pause checks and new credentials or grants, while revocation remains available.
- Admin transfer requires proposed successor acceptance; zero address and unrelated callers are rejected.
- Local HTTP actions are fixed, serialized, same-origin JSON only, Host-checked and size-limited. No remote provider, arbitrary calldata, file upload or ID inputs exist.

## Known limitations

- The contract has no external audit, formal verification, fuzzing campaign or production incident response. Tests and npm audit do not prove absence of defects.
- Public keys, wallet events, timestamps and opaque service IDs may be personal data when linkable. Even revocation and withdrawal cannot delete historical events. Do not use real-world subjects with this preview.
- A trusted issuer may issue a false assertion; governance, key custody, issuer accreditation, real evidence and recovery require separate design. Single-admin control is a central trust assumption. Use independently reviewed multisig and least-privilege governance in any future production design.
- A resource manager can grant wrong permissions to valid identities; intentional role trust is not proof of correctness. Existing access after pause/resume is valid unless expired/revoked/rotated.
- A local malicious process or browser extension could access the demo; there is no user login because it only operates synthetic role accounts. Never bind it to a public interface.
- The npm lockfile pins dev-only tooling. Security overrides for zod and tmp address dependency advisories; the supported local workflow is regression-tested with them. Re-evaluate upstream compatibility and run tests after dependency changes.

## Reporting

Open a private GitHub security advisory in this repository where available. Otherwise, report a minimal non-sensitive description to the maintainer; do not include personal data, credentials, actual exploit payloads or real identity records in a public issue.
