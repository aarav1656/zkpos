# ZK Proof-of-Reserves - Pitch Deck Content

One idea per slide. Build each slide from the bullet text.

## Slide 1 - Title
- ZK Proof-of-Reserves on Stellar
- Prove solvency without revealing a single customer balance
- Real Groth16 proofs, verified on-chain by Soroban, testnet Protocol 27

## Slide 2 - Problem
- Stablecoin and RWA issuers ask users to trust monthly PDF attestations
- PDFs are stale, self-declared, and hide omitted customers
- FTX showed self-reported solvency is not solvency

## Slide 3 - Who feels this
- Stablecoin issuers, tokenized treasury and RWA issuers
- Anchors and on and off ramp providers
- Auditors, regulators, and the token holders themselves

## Slide 4 - Insight
- Solvency is a statement that can be proven, not asserted
- Liabilities at most reserves, reserves at most a real controlled balance
- All of it without exposing any individual customer

## Slide 5 - Solution
- Browser builds a Merkle-sum tree and a Groth16 solvency proof
- Soroban contract verifies the proof on-chain and stores an attestation
- The contract binds reserves to the reserve holder live on-chain balance

## Slide 6 - Why it is hard to fake
- Negative balance forgery is unprovable, the circuit range check blocks it
- Over-declared reserves rejected on-chain as unbacked
- Stale roots refused, no replay of an old proof

## Slide 7 - Non-omission
- Customers self-register a Baby-JubJub key on-chain under their own auth
- The signed attestation pins those exact keys, position by position
- Issuer cannot author the set, so it cannot omit a registered customer

## Slide 8 - Customer verification
- Any customer proves their balance is included under the attested root
- The balance never leaves the browser, only the inclusion proof does

## Slide 9 - Product surface
- Public solvency badge and a JSON status endpoint to embed on a site
- Wallet signing with Freighter, reserve holder authorizes the write
- Risk limits and same-token multi-holder reserves as advanced attestations

## Slide 10 - Architecture
- Circom plus Groth16, snarkjs in the browser
- Soroban verifier using BN254 and Poseidon host functions
- Reserve binding via cross-contract balance read plus require_auth

## Slide 11 - Traction and proof
- Deployed and verified on Stellar testnet
- 26 passing contract tests including replay, downgrade, and control cases
- Every cited transaction resolves on stellar.expert

## Slide 12 - Why now and close
- Stellar is pushing real-world assets and stablecoins on-chain
- Reserve transparency is the missing trust layer
- Proof of reserves that actually proves, on Stellar
