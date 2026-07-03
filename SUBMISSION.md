# ZK Proof-of-Reserves - Submission

Fill the bracketed fields before submitting. Everything else is written and accurate to the code.

- Project name: ZK Proof-of-Reserves on Stellar
- Track: Stellar Real-World ZK
- Team: [YOUR NAME / HANDLE]
- Live demo video: [VIDEO LINK]
- Repo: [REPO LINK]
- Network: Stellar testnet, Protocol 27

## Tagline

Reserves you can prove, not just promise. On-chain solvency for Stellar issuers, with zero customer data exposed.

## One-line pitch

An issuer proves it is solvent on Stellar without revealing a single customer balance, using a zero knowledge proof generated in the browser and verified on-chain by a Soroban contract, with the reserves figure bound to a real, controlled on-chain balance.

## What it is

A proof-of-reserves system for stablecoin, tokenized treasury, and real-world asset issuers on Stellar. Instead of a monthly PDF that is stale, self declared, and can silently omit customers, the issuer publishes a live cryptographic attestation that anyone can verify on-chain. The private customer book never leaves the issuer's browser.

## The problem

Reserve transparency today is a trust-me PDF. It is out of date the moment it is signed, the issuer declares its own numbers, and nothing stops it from leaving customers out of the book. After FTX, the market learned that self reported solvency is not solvency. Stellar is becoming a home for stablecoins and RWAs, and that ecosystem is missing a real trust layer.

## Who it is for

Stablecoin issuers, tokenized treasury and RWA issuers, anchors, on and off ramp providers, auditors, regulators, and the token holders who want to verify inclusion themselves.

## How it works

1. The issuer loads a private liabilities book in the browser. Balances are private witnesses and never leave the tab.
2. The browser builds a Merkle-sum tree with Poseidon over BN254, then generates a Groth16 solvency proof with snarkjs. Only the root, total, and reserves leave, wrapped in the proof.
3. The reserve holder signs the submission with Freighter. A Soroban contract verifies the Groth16 proof on-chain using BN254 host functions and stores the attestation only if it holds.
4. At verification the contract reads the reserve holder's live on-chain balance cross-contract and rejects any attestation where declared reserves exceed the real balance. Final chain: liabilities at most reserves, reserves at most a real controlled balance.
5. Customers self register a Baby-JubJub key on-chain. The signed attestation pins those keys, position by position, so the issuer cannot omit a registered customer.
6. Any customer proves their own balance is included under the certified root, in the browser, without revealing the balance.

## Standout and advanced features

- Reserve binding to a live, controlled on-chain balance, via a cross-contract read plus require_auth. Most proof-of-reserves entries stop at reserves at least liabilities with a self declared number.
- In-circuit non-omission pinned to customer self-registered keys. The issuer never authors the set, so it cannot silently drop a customer.
- Refusals are first class and tested: negative balance forgery is unprovable, over-declared reserves are rejected as unbacked, stale roots are refused, and a weaker attestation cannot downgrade a stronger one.
- Risk limits proven in zero knowledge: concentration cap and minimum collateralization enforced against a contract policy floor.
- Same-token multi-holder reserves that aggregate several controlled accounts, with arbitrary token inflation explicitly rejected.
- Product surface: a public solvency badge page and a JSON status endpoint an issuer can embed on its own site, backed by the live attestation.
- Real wallet signing with Freighter through Stellar Wallets Kit.

## Why it wins against competitors

The field around proof-of-reserves either simulates proving, self declares assets, or leaves reserves unbound. This project does the hard combination at once: real in-browser proving, real on-chain verification on Stellar, reserves bound to a controlled balance, and non-omission that the issuer cannot fake. It also ships the product wrapper competitors skip, a badge and an endpoint, so an issuer could actually adopt it.

## Architecture

```
   Issuer browser (private)                 Stellar testnet (public)
   liabilities book (secret)                Soroban PoR contract
        v                                     verify Groth16 (BN254 host fns)
   Merkle-sum tree (Poseidon)                 reserves >= liabilities
        v                                     reserves <= live balance (cross-contract)
   Groth16 proof (snarkjs) --- proof --->     pin customer keys (non-omission)
   root, total, reserves only                 refuse stale / unbacked / forged
        +--- Freighter signs (reserve holder authorizes) ---+
   Reserve token account --- balance read ---> contract
```

## Proof it is real

- Authoritative contract: CDGNPPPT4YSTUTZ4NFNKMWJXUEVHU5CPDR57EI644LBLKUQX2LOLYHTK
- Contract tests: 26 passing, including replay, downgrade, control, and non-omission cases
- Every cited transaction resolves on stellar.expert
- Stack: Circom plus Groth16, snarkjs in the browser, Soroban verifier with BN254 and Poseidon

## Honest limitations

- Groth16 phase two is single contributor and disclosed; production needs an MPC ceremony.
- Multi-holder reserves are same token; oracle priced cross-asset is the next step.
- Concentration cap is per leaf; per-customer needs keyed risk leaves.

## Try it

1. Start the frontend in projects/zk-proof-of-reserves/frontend.
2. Open the issuer console, generate a proof, connect the reserve-holder wallet, submit.
3. Open the board and the badge, and verify the transaction on stellar.expert.
