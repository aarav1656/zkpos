# ZK Proof-of-Reserves - Frontend

A real web app for the proof-of-reserves system. Proofs are generated
**client-side** with snarkjs (WASM) and verified **on-chain** by the deployed
Soroban contract on Stellar testnet. No mocked proofs, no fake tx hashes, no
hardcoded results: every proof is computed in the browser and every write is a
real transaction.

Four views:

- **Issuer** (`/issuer`) - build a liabilities book (canonical sample, inline
  edits, or CSV upload), build the Merkle-sum tree in-browser, generate the
  Groth16 solvency proof with snarkjs, encode it to the Soroban byte layout, and
  submit `submit_attestation`. Shows the real tx hash, ledger, and a Horizon
  confirmation.
- **Solvency board** (`/board`) - reads `get_attestation()` / `epoch_count()`
  (read-only simulation) and shows total liabilities, reserves, solvency ratio,
  timestamp, root hash, reserve-control status, signed non-omission status, and
  a SOLVENT / INSOLVENT verdict.
- **Advanced** (`/advanced`) - reads the fixed advanced contract state and shows
  verified evidence for customer self-registration, `submit_signed_attestation`,
  risk limits, and same-unit reserve aggregation. Rejection paths are labeled as
  simulation traps or no-witness cases, not fake tx hashes.
- **My inclusion** (`/inclusion`) - a customer enters their own balance; the app
  builds a Merkle-sum inclusion proof in-browser and calls `verify_inclusion`
  against the on-chain root, returning true/false. The balance never leaves the
  tab; only the proof does.

## Deployed contract (live, testnet)

| Item | Value |
|---|---|
| Contract ID | `CDGNPPPT4YSTUTZ4NFNKMWJXUEVHU5CPDR57EI644LBLKUQX2LOLYHTK` |
| Network | Stellar testnet, Protocol 27 |
| RPC | `https://soroban-testnet.stellar.org` |
| Horizon | `https://horizon-testnet.stellar.org` |

Base interface: `submit_attestation(proof: BytesN<256>, public_signals: Vec<BytesN<32>>) -> u32`,
`verify_inclusion(proof, public_signals) -> bool`,
`get_attestation() -> Option<Attestation>`, `epoch_count() -> u32`.

Advanced reads used by `/advanced`: `registered_key_count`, `registered_keys`,
`signed_epoch`, `get_risk_attestation`, `reserve_legs`, `aggregate_reserves`,
and `get_multi_attestation`.

## Prerequisites

This machine's nvm PATH loader is broken, so use absolute paths:

```bash
NODE=/Users/kamal/.nvm/versions/node/v23.10.0/bin/node
NPM=/Users/kamal/.nvm/versions/node/v23.10.0/lib/node_modules/npm/bin/npm-cli.js
```

## Install

Always install with `--ignore-scripts` (supply-chain hygiene):

```bash
cd frontend
$NODE $NPM install --ignore-scripts
```

The proving artifacts (`*.wasm`, `*.zkey`) and the canonical `sample-book.json`
are already committed under `public/` (copied from the circuits build). If you
rebuild the circuits, re-copy:

```bash
cp ../build/solvency_js/solvency.wasm    public/circuits/solvency.wasm
cp ../build/inclusion_js/inclusion.wasm  public/circuits/inclusion.wasm
cp ../circuit-keys/solvency_final.zkey   public/circuits/solvency_final.zkey
cp ../circuit-keys/inclusion_final.zkey  public/circuits/inclusion_final.zkey
```

## Issuer signing key

Submitting an attestation is a real transaction and must be signed by a funded
testnet account. The signing key is held **server-side only** and NEVER reaches
the browser bundle: the `/api/submit-attestation` route handler reads
`ISSUER_SECRET` from `frontend/.env.local` and signs there. The browser only
computes the proof and posts the proof + public signals to that route.

Put the secret in `frontend/.env.local` (gitignored, non-`NEXT_PUBLIC_` so it is
never inlined into the client bundle). Never hardcode it, never paste it into a
UI field, never use a mainnet key:

```bash
# frontend/.env.local
ISSUER_SECRET=<funded testnet secret, e.g. from `stellar keys show zk-deployer`>
```

The board, advanced, and inclusion views need no key. They use read-only
simulation. Advanced write paths are shown from verified testnet evidence and
the reproduction scripts because customer registration and multi-leg control
require the relevant customer or reserve-holder authorizations.

## Run

```bash
# put ISSUER_SECRET in frontend/.env.local first (see above)
export PATH=/Users/kamal/.nvm/versions/node/v23.10.0/bin:$PATH
node ./node_modules/next/dist/bin/next dev -p 3007
# open http://localhost:3007
```

Typecheck:

```bash
$NODE ./node_modules/typescript/bin/tsc --noEmit
```

## Advanced evidence shown in the UI

- Customer self-registration set: four real `register_customer_key` txs
  (`ad1de0c...`, `7909650...`, `37adc52...`, `f2ba9d3...`).
- Honest in-circuit signed solvency: real `submit_signed_attestation` tx
  `cec46e6cfdba18d6bfefdb61633d017aa6a0be66ff38e90cae231f87ae6ee7ef`.
- Omission attempt: rejected during Soroban simulation with `Error #10`
  (`RegisteredSetMismatch`). No ledger tx exists because nothing is stored.
- Replay attempt: rejected with `Error #14` (`StaleEpoch`).
- Same-unit reserve aggregation: real `set_reserve_legs` tx
  `b124a9c3bfde87442a7be394cd567047b5096f062d79334782d2f37f39684cd3`
  and real `submit_multi_attestation` tx
  `f8631c7019f91980fc4411868f7832bb815bcf7bff5583f69074a39f0e85ac4a`.
- Non-1:1 reserve scale: rejected with `Error #13` (`BadReserveLeg`).

## How the private data stays private

Balances are only ever used as snarkjs witness inputs in the browser. What leaves
the tab is the 256-byte Groth16 proof plus the public signals (`rootHash`,
`totalLiabilities`, `reserves` for solvency; `rootHash`, `leafCommitment` for
inclusion). The byte encoding (`lib/convert.ts`) matches the on-chain
`from_bytes` layout exactly (G1 = `x||y`, G2 imaginary-component-first, proof =
`A||B||C`).

## Notes and scope

- Depth-4 tree (up to 16 accounts), matching the deployed circuits. The issuer
  view reproduces the exact on-chain root when using the canonical sample book.
- `NOT-YET`: browser wallet signing via Freighter / Stellar Wallets Kit. The
  issuer flow signs with a server-side `ISSUER_SECRET` in `.env.local`. Reads
  need no wallet. Wiring a wallet-kit connector is a drop-in follow-up.
- Multi-reserve is same-unit only. Non-1:1 scales are deliberately rejected.
- Risk concentration is per leaf, not per customer.
- Stack: Next.js App Router, TypeScript, Tailwind v4, `@stellar/stellar-sdk` v16
  (Protocol 23+ meta), `snarkjs`, `circomlibjs`.
