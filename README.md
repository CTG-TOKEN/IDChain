# IDChain

**v0.1.0-preview · local-first Ethereum identity attestation and access control**

IDChain models the distinction between an opted-in wallet, an issuer-attested credential and a limited resource permission. The original 2023 concept is preserved in Git history; this preview replaces the incomplete contract and non-executable biometric/web snippets with an actual compiled Solidity contract and a working local browser demo.

**This is an experimental developer preview, not production identity verification, a government registry, a KYC service, or an audited security product. It never requests biometrics, identity documents, wallet secrets or real funds.**

## Quick start

Requirements: Node.js 22.13+ (tested with Node 24), npm, and internet access only to install public packages. No Ethereum account, API key, browser extension, paid service or public blockchain is required.

```sh
npm ci --ignore-scripts
npm run compile
npm test
npm start
```

Open **http://127.0.0.1:8787**. The app binds only to localhost. To change the port, run `PORT=8790 npm start` (Unix shell). There is no live deployment.

1. Click **Register** as the synthetic subject. The wallet opts in but is not verified.
2. Click **Verify (demo)** as the seeded trusted issuer. A temporary credential is issued.
3. Click **Grant access** as the resource manager. Access becomes true for the demo resource only.
4. Advance simulation time, revoke access, disable the issuer, withdraw the wallet or pause the registry. Observe the contract returning false.
5. Reset to a fresh in-memory chain.

The controls impersonate role-separated synthetic test accounts deliberately. They do **not** locate, identify or authenticate people, and they are never meant to be exposed as an internet-facing service.

![Local demo after successful synthetic access grant](demo-preview.png)

## Architecture

| Layer | Implementation |
|---|---|
| Contract | `IdentityVerification.sol`, pinned Solidity compiler, no external contract imports |
| Contract lifecycle | `registerUser`, `issueIdentity`, `verifyIdentity`, `grantAccess`, `checkAccess`, `requestAccess`, revocation and expiry |
| Authority | Two-step admin transfer; explicit trusted issuers; per-resource managers; emergency pause |
| Invalidations | Issuer and resource epochs, credential versions, absolute expiry; stale grants cannot revive after reissue or role rotation |
| Runtime | `chain.mjs`: in-process Hardhat simulated Ethereum network (chain ID 31337), ethers client |
| UI | `demo.mjs`, `index.html`, `ui.mjs`, `style.css`: local HTTP interface with fixed demo actions, no external requests |
| Verification | `compile.mjs`, `test.mjs`, `ui-test.mjs`: compiler, real EVM contract tests, local HTTP workflow tests |

The subject's wallet opts in; the administrator trusts an issuer; the issuer issues an expiring credential only for opted-in wallets; a resource manager grants an expiring permission no longer than that credential. Access is false by default and stays separate from enrollment or proof. Revocation and expiry work without a cleanup transaction. Credential reissue and issuer/resource epoch changes invalidate stale permissions.

## Privacy and security boundaries

- Never upload fingerprint or face images, identity documents, biometrics, personal attributes or hashes of them to any chain or this app. A hash is not anonymization.
- An attestation is an issuer assertion, not a proof of legal identity. A real verification process would require a separately designed lawful, minimally disclosed off-chain workflow and independently reviewed issuer policy; this project intentionally does not implement one.
- Wallets, events, timestamps, role relationships and resource identifiers are public on a public blockchain. They can be linkable and are not deletable. Do not deploy this demo with real people or use identifiers derived from personal data. Withdrawal revokes current authorization; it cannot erase a ledger's history.
- Administrators, issuers and managers are trusted. A compromised trusted key can create wrongful assertions or permissions within its scope. The demo has no key recovery, multi-signature governance, production credential issuance process, or real-world identity assurance.
- A downstream service must authenticate the requester and check current access at request time. A wallet address or a cached `true` is not authorization, and the contract does not protect an off-chain resource by itself.
- The demo uses deterministic test accounts. Their keys are publicly known; never fund them or reuse them elsewhere. The HTTP server is for local demonstration only.
- The original CTG token concept is intentionally separate: this release does not issue, transfer, sell, deploy or claim a token. No funds are handled.

See [SECURITY.md](SECURITY.md) for the threat model and limitations.

## Verification

Run `npm test`: 15 contract scenarios plus 1 local HTTP end-to-end scenario (16 tests total), covering default deny, role boundaries, scope, expirations, revocation, stale grants, withdrawal, pause and admin rotation. A separate local Chromium smoke check exercises the actual UI. npm audit is a point-in-time dependency advisory check, not a formal security audit. Direct and transitive dependencies are locked; two security overrides are regression tested for this preview.

The retired legacy filenames remain as non-executable migration notes so the previous project history is not overwritten or hidden; use the documented entry points above.

## License

MIT, copyright CTG-TOKEN. See [LICENSE](LICENSE).
