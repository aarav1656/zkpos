# ZK Proof-of-Reserves — Frontend

A real web app for the proof-of-reserves system. Proofs are generated
**client-side** with snarkjs (WASM) and verified **on-chain** by the deployed
Soroban contract on Stellar testnet. No mocked proofs, no fake tx hashes, no
hardcoded results: every proof is computed in the browser and every write is a
real transaction.

Three views:

- **Issuer** (`/issuer`) — build a liabilities book (canonical sample, inline
  edits, or CSV upload), build the Merkle-sum tree in-browser, generate the
  Groth16 solvency proof with snarkjs, encode it to the Soroban byte layout, and
  submit `submit_attestation`. Shows the real tx hash, ledger, and a Horizon
  confirmation.
- **Solvency board** (`/board`) — reads `get_attestation()` / `epoch_count()`
  (read-only simulation) and shows total liabilities, reserves, solvency ratio,
  timestamp, root hash, and a SOLVENT / INSOLVENT verdict.
- **My inclusion** (`/inclusion`) — a customer enters their own balance; the app
  builds a Merkle-sum inclusion proof in-browser and calls `verify_inclusion`
  against the on-chain root, returning true/false. The balance never leaves the
  tab; only the proof does.

## Deployed contract (live, testnet)

| Item | Value |
|---|---|
| Contract ID | `CAKOITWQ2HEBEWY6A7ZH7N3YY43VJAYFNTJECV333E5B2ZDYOKYU5IB7` |
| Network | Stellar testnet, Protocol 27 |
| RPC | `https://soroban-testnet.stellar.org` |
| Horizon | `https://horizon-testnet.stellar.org` |

Interface: `submit_attestation(proof: BytesN<256>, public_signals: Vec<BytesN<32>>) -> u32`,
`verify_inclusion(proof, public_signals) -> bool`,
`get_attestation() -> Option<Attestation>`, `epoch_count() -> u32`.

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

The board and inclusion views need no key (they use read-only simulation).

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

## Verified click-through

A headless Playwright run drove the full app end-to-end against live testnet:

- Issuer: real in-browser Poseidon tree + real snarkjs Groth16 proving + real
  submit. Tx
  `869002f2d874ff0f2c95456f08cc03f947219443a18cfbc6ad2a05b4c8fd290e`
  (ledger 3383439, stored epoch 2). Confirmed on Horizon `successful: true`.
- Board: read back the attestation — 184,140 liabilities, 189,140 reserves,
  102.71% ratio, SOLVENT.
- Inclusion: `verify_inclusion` returned `true` on-chain for a customer's real
  balance; a wrong balance produced no proof (the ZK guarantee).
- Negative-balance forgery: witness generation fails at the `Num2Bits` range
  check, so no proof and nothing is submitted.

Re-confirm the tx:

```bash
curl -s https://horizon-testnet.stellar.org/transactions/869002f2d874ff0f2c95456f08cc03f947219443a18cfbc6ad2a05b4c8fd290e \
  | python3 -c "import sys,json;d=json.load(sys.stdin);print(d['hash'],d['successful'],d['ledger'])"
```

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
  issuer flow currently signs with a testnet secret key held in the tab. Reads
  need no wallet. Wiring a wallet-kit connector is a drop-in follow-up.
- Stack: Next.js App Router, TypeScript, Tailwind v4, `@stellar/stellar-sdk` v16
  (Protocol 23+ meta), `snarkjs`, `circomlibjs`.
