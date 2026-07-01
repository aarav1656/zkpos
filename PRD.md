# ZK Proof-of-Reserves for Stellar Stablecoin / RWA Issuers

Product Requirements Document. Built for **Stellar Hacks: Real-World ZK** (single open track, 2-week build, hands-on human judging). Source: https://dorahacks.io/hackathon/stellar-hacks-zk/detail

> Judging note this doc obeys: every claim here maps to a real code path in `ARCHITECTURE.md`. Nothing in this PRD is aspirational unless explicitly tagged `NOT-YET (stretch)`. ZK is load-bearing: the SNARK is the only thing that lets the issuer prove solvency without publishing customer balances.

---

## 1. Problem

Centralised custodians and token issuers repeatedly lied about being solvent, then collapsed. Mt. Gox and FTX both ran fractional or negative internal balances while telling customers funds were 1:1 backed. The standard "proof of reserves" response (publish a Merkle root of liabilities plus a wallet address) has two well-documented holes:

1. **Negative-balance forgery.** A dishonest issuer can insert fake accounts with *negative* balances to shrink the reported total liabilities, faking solvency. This is exactly the attack Vitalik's Merkle-sum-tree proposal was written to close. Source: https://vitalik.ca/general/2022/11/19/proof_of_solvency.html
2. **Privacy vs auditability conflict.** To let every user verify the total, naive schemes leak the full balance list. Issuers refuse to dox their customer book, so audits stay centralised and trust-me.

Stellar's core market is real money: fiat-backed stablecoins (USDC on Stellar), tokenised treasuries / RWAs, and anchors bridging banks to chain. These are precisely the issuers regulators and users demand solvency evidence from. Protocol 25 "X-Ray" shipped native ZK verification host functions (BN254 elliptic-curve ops and Poseidon), making on-chain SNARK verification cheap enough to run in a single transaction. Sources: https://stellar.org/blog/developers/announcing-stellar-x-ray-protocol-25 , https://developers.stellar.org/docs/build/apps/zk

**The gap:** no turnkey, on-chain-verified proof-of-reserves exists for Stellar issuers that (a) mathematically rules out hidden negative balances, (b) proves liabilities ≤ reserves, and (c) keeps individual account balances private, with the proof checked *on-chain* by a Soroban contract rather than asserted in a PDF.

## 2. What we build

A Soroban-verified, Circom+Groth16 proof-of-reserves system. Each attestation epoch the issuer publishes a Merkle-sum-tree commitment of all customer liabilities plus a Groth16 SNARK. A Soroban contract **verifies the SNARK on-chain** and stores the attested root only if the proof checks. The proof certifies, in zero knowledge:

- **Sum correctness** the committed root's total equals the sum of all leaf balances.
- **Non-negativity** every leaf balance is in `[0, 2^64)`, so no negative balance can be smuggled in to fake solvency (the Mt. Gox / FTX fix).
- **Solvency** total liabilities ≤ attested reserves.

No individual balance is revealed. Separately, each user runs a Merkle-sum **inclusion proof** to confirm their own balance was counted in the total that the contract certified solvent.

## 3. Target users

| User | Need | What they do |
|------|------|--------------|
| **Fiat-backed stablecoin issuer** (e.g. an anchor minting a USD token on Stellar) | Prove 1:1 backing to regulators and holders without publishing the customer book | Runs the prover each epoch, submits attestation tx |
| **Tokenised-treasury / RWA issuer** | Prove tokenised T-bill liabilities are fully collateralised by attested reserves | Same issuer flow, reserves figure sourced from custodian attestation |
| **Token holder / customer** | Confirm *my* balance is inside the total that was proven solvent | Runs browser inclusion proof against the on-chain root |
| **Public / auditor / regulator** | Verify the issuer is solvent this epoch, trustlessly | Reads the on-chain attestation; the contract already verified the SNARK |

## 4. User flows

**Flow A — Issuer publishes a solvency attestation.**
1. Issuer exports the liabilities book (account id, balance) for epoch N.
2. Prover builds a Merkle-sum tree (Poseidon), computes `rootHash` and `totalLiabilities`.
3. Prover generates a Groth16 proof for the solvency circuit with public inputs `(rootHash, totalLiabilities, reserves)` and private witnesses `(all balances)`.
4. Issuer calls `publish_attestation(epoch, rootHash, totalLiabilities, reserves, proof)` on the Soroban contract.
5. Contract runs Groth16 verification using Protocol 25 host functions. On success it stores `Attestation{root, totalLiabilities, reserves, ts}`; on failure it panics and nothing is stored. A rejected proof cannot produce a stored attestation.

**Flow B — User verifies inclusion.**
1. User requests their Merkle-sum path from the issuer (or a published path bundle).
2. Browser (WASM) generates a Groth16 inclusion proof: private `(balance, path siblings+sums, indices)`, public `(rootHash, leafCommitment)`.
3. User calls `verify_inclusion(epoch, leafCommitment, proof)`. Contract verifies the inclusion SNARK and asserts `rootHash == storedAttestation.root`. Returns `true` only if the user's balance is provably inside the certified-solvent root.

**Flow C — Public verifies solvency.**
1. Anyone calls `get_attestation(epoch)` (read-only). The presence of a stored attestation is itself proof the contract verified the SNARK, because publish panics on a bad proof. `totalLiabilities ≤ reserves` is enforced inside the circuit, so a stored attestation means "solvent this epoch", with no customer balance ever revealed.

## 5. Scope

### IN scope (buildable in 2 weeks, will be demoed live)
- `solvency.circom` Merkle-sum-tree circuit: sum correctness + per-leaf non-negativity range proof + `liabilities ≤ reserves`. Fixed tree depth (demo: 8 to 16 leaves, i.e. depth 3 to 4).
- `inclusion.circom` Merkle-sum inclusion + leaf range proof.
- Groth16 trusted setup (phase-2 per circuit) scripted with snarkjs; verification keys exported.
- Soroban `proof_of_reserves` contract: on-chain Groth16 verification (ported from the official soroban-examples verifier), `publish_attestation`, `get_attestation`, `verify_inclusion`.
- CLI prover (Node + snarkjs) that ingests a CSV liabilities book, builds the tree, produces proofs, and submits the tx via the Stellar CLI / JS SDK.
- Minimal web page: issuer "publish" button + user "check my inclusion" flow with browser WASM proving.
- Real end-to-end test on Stellar **Testnet** (Protocol 25+) with a real deployed contract and real proofs. No mocked proofs, no fake tx hashes.

### NOT-YET (stretch, explicitly out of the 2-week commitment)
- `NOT-YET` Proof of *assets* (proving control of the reserve wallets / signature over reserves). We consume an **attested** reserves figure as a public input; on-chain proof-of-assets is future work.
- `NOT-YET` Multi-asset reserves (per-asset sub-trees). Demo is single-asset.
- `NOT-YET` Large-book scalability (recursive/aggregated proofs for millions of accounts). Demo tree is small; the circuit design generalises but proving cost is not optimised.
- `NOT-YET` Decentralised trusted-setup ceremony. Hackathon uses a single-contributor phase-2 setup, disclosed as not production-safe (same disclosure Nethermind ships).
- `NOT-YET` Nullifier-based anti-double-count across epochs, oracle-fed reserves.

## 6. Non-goals
- Not a privacy-payments / mixer system (that is Nethermind's stellar-private-payments; we reuse tooling, not the use case).
- Not proving the *honesty of the input book*: like all PoR schemes, if the issuer omits liabilities entirely from the tree, no PoR catches it. We close negative-balance forgery and privacy, not omission. This limitation is stated plainly in the README and matches Vitalik's own caveat.
- Not a new curve or proving system. We use Circom + Groth16 on the curve Stellar verifies natively.

## 7. Demo script (3-minute video)
1. **0:00–0:30 Hook.** "FTX said it was solvent. It wasn't. Here's an issuer proving solvency on Stellar without showing you a single customer balance." Show the collapse framing.
2. **0:30–1:15 Issuer publishes.** Run the CLI on a real CSV book (with one deliberately negative balance). Circuit rejects it (non-negativity constraint fails) proving the FTX attack is blocked. Fix the book, re-run, proof generates, submit `publish_attestation` on Testnet. Show the real tx in the explorer.
3. **1:15–2:00 On-chain verification.** Show the contract stored the attestation only after verifying the Groth16 proof with Protocol 25 host functions. Attempt to submit a tampered proof, contract panics, nothing stored.
4. **2:00–2:40 User inclusion.** In the browser, a customer generates a WASM inclusion proof and calls `verify_inclusion`, gets `true` against the on-chain root. Individual balances never appear anywhere.
5. **2:40–3:00 Why it matters.** Solvency proven, privacy preserved, negative-balance forgery impossible, all verified on Stellar.

## 8. Why this wins
- **ZK is genuinely load-bearing.** Remove the SNARK and the system cannot exist: the only way to prove `sum ≤ reserves` and all-leaves-non-negative *without* revealing balances is the proof. It is not ZK-on-a-slide.
- **Directly on Stellar's real-money thesis.** Stellar is where fiat stablecoins and tokenised RWAs actually live. Solvency proof is the single most demanded audit primitive for those exact issuers. This is "Real-World ZK" in the literal sense.
- **On-chain verified, cheaply.** Uses Protocol 25 X-Ray Groth16 verification (single-transaction), the exact capability this hackathon exists to showcase.
- **Scoped honestly.** Everything claimed runs on Testnet with real proofs; stretch goals are tagged, so the doc matches the code, avoiding the #1 judging red flag.
- **Fixes a named, famous failure.** Non-negativity range proofs close the Mt. Gox / FTX negative-balance forgery, a concrete, legible security story judges immediately understand.

## 9. Success criteria
- A real Soroban contract on Testnet that verifies a real snarkjs-generated Groth16 proof and stores an attestation.
- A liabilities book with a hidden negative balance is provably rejected by the circuit.
- A user inclusion proof returns `true` on-chain against the stored root.
- README, PRD, and ARCHITECTURE describe only what the deployed code does; stretch items are tagged `NOT-YET`.

## References
- Stellar Hacks: Real-World ZK: https://dorahacks.io/hackathon/stellar-hacks-zk/detail
- Vitalik, "Having a safe CEX: proof of solvency and beyond": https://vitalik.ca/general/2022/11/19/proof_of_solvency.html
- SNARKed Merkle Sum Tree (Ethereum Research): https://ethresear.ch/t/snarked-merkle-sum-tree-a-practical-proof-of-solvency-protocol-based-on-vitaliks-proposal/14405
- Summa proof-of-solvency: https://github.com/summa-dev/summa-solvency , https://github.com/summa-dev/circuits-circom
- Stellar X-Ray (Protocol 25): https://stellar.org/blog/developers/announcing-stellar-x-ray-protocol-25
- ZK on Stellar docs: https://developers.stellar.org/docs/build/apps/zk
- Nethermind stellar-private-payments: https://github.com/NethermindEth/stellar-private-payments
- soroban-examples groth16_verifier: https://github.com/stellar/soroban-examples/tree/main/groth16_verifier
