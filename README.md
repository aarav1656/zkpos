# ZK Proof-of-Reserves on Stellar

A Circom + Groth16 proof-of-reserves system whose SNARK is verified **on-chain**
by a Soroban contract on Stellar (Protocol 27, native BN254 host functions). An
issuer publishes a Merkle-sum commitment of all customer liabilities plus a
Groth16 proof; the contract verifies it on-chain and stores the attested root
only if the proof checks. The proof certifies, in zero knowledge, that:

1. every customer balance is non-negative (blocks the Mt.Gox / FTX negative-balance forgery),
2. the Merkle-sum root and total liabilities are computed correctly, and
3. `totalLiabilities <= reserves` (solvency),

without revealing any individual balance. Users separately run a Merkle-sum
**inclusion proof** to confirm their balance was counted in the certified total.

Crucially, the `reserves` figure is **not self-declared**: the contract reads the
reserve holder's live token balance cross-contract at submit time and rejects any
attestation whose declared reserves exceeds it. So the chain enforces
`totalLiabilities <= reserves <= real on-chain balance` end to end.

## Highlights (all verified on Stellar testnet, Protocol 27)

Current contract (all advanced upgrades):
[`CDMYXSLEMVHMZX22SVKPAAI6ON23HD4CNYALGBGNA43L7QCSSOXUR4AT`](https://stellar.expert/explorer/testnet/contract/CDMYXSLEMVHMZX22SVKPAAI6ON23HD4CNYALGBGNA43L7QCSSOXUR4AT)
· `23/23` contract tests pass. (Prior M4/upgrades instance:
[`CD547PEN…`](https://stellar.expert/explorer/testnet/contract/CD547PEN53FRUV6VQMSAHMETVCXHXCHLENUBKKMQD7PI36F3W72IXRGI).)

- **IN-CIRCUIT non-omission (UPGRADE 1, strongest form): VERIFIED.** Each customer's
  Baby-JubJub EdDSA signature is verified **inside the SNARK**
  (`signed_solvency.circom`, 43,034 constraints) and the signer-key multiset is pinned
  to a published `pubkeyHash`. A solvency proof that **omits a registered account or
  forges a signature is UNPROVABLE** (witness unsatisfiable — see `scripts/prove_signed.sh`).
  Verified on-chain: `submit_signed_attestation` tx `567a09bc…`, stored
  `non_omission_in_circuit: true`. This makes non-omission cryptographic, not
  bulletin-board vigilance. See [`ADVANCED-STATUS.md`](ADVANCED-STATUS.md).
- **Multi-asset / multi-holder reserves (UPGRADE 2): VERIFIED.** Reserves bound to the
  **aggregate** of multiple live scaled balances across accounts/assets, control of
  every leg required. Testnet: 2 assets (USDC@1x + ZKB@2x) → `aggregate_reserves=289140`
  backing declared 189140; `submit_multi_attestation` tx `aeb8aa6d…`.
- **Concentration / risk limits (UPGRADE 3): VERIFIED.** `risk_solvency.circom` proves
  no account > 40% of the book AND reserves ≥ 105% of liabilities, in zero knowledge; a
  concentrated/under-collateralized book is unprovable. On-chain: `submit_risk_attestation`
  tx `f9dac6ea…`.

- **Reserves bound to a real on-chain balance (M4): VERIFIED.** `submit_attestation`
  reads `balance(reserve_holder, token)` cross-contract and rejects `ReserveUnbacked #5`
  if declared reserves exceed it. Bound attestation `e5061222…` (`bound_reserves=189140`);
  inclusion proof `c83185c6…` → `true`.
- **Proof-of-assets CONTROL (UPGRADE 2): VERIFIED.** `submit_attestation` now requires
  `reserve_holder.require_auth()` (per-invocation ed25519 challenge), so the bound
  reserve is a **controlled** account, not just any holder. Auth-gate proven by test
  `submit_without_reserve_holder_auth_fails`.
- **Non-omission signed leaves (UPGRADE 1): VERIFIED.** Customers sign their own leaves;
  `register_signed_leaves` re-verifies every ed25519 signature on-chain (`d8700e0f…`,
  4 sigs). An omitted user proves omission on-chain: `verify_signed_claim` succeeds while
  the leaf is absent (`a1599256…`, epoch-1 omitted root `37b08606…`). A forged leaf is
  rejected on-chain. Honest caveat: omission is detectable by the victim, **not
  unilaterally preventable** (bulletin-board assumption).
- **Scale: VERIFIED to 256 accounts.** Depth 8 = 256 accounts: constant ~806-byte proof,
  **0.98 s** on-chain verify. Proof size + verify stay constant as the book grows. Depth
  10 (1,024 accounts) is **NOT-YET**: blocked on the 2.3 GB `2^21` ptau provisioning,
  not the circuit. See `BENCHMARKS.md`.

Every claim above is backed by a real tx hash or a passing test (`UPGRADES-STATUS.md`,
`BENCHMARKS.md`); anything not yet implemented is tagged NOT-YET.

## What runs today (verified)

### Milestone 1: circuits + real proofs (BN254)
- `circuits/solvency.circom` (20,511 constraints) and `circuits/inclusion.circom`.
- Real snarkjs Groth16 artifacts (verification keys, proofs, public signals) for
  both circuits. Negative-balance and insolvent books are rejected at witness
  generation. See `circuits/README.md` and `logs/prove_run.log`
  (`SUMMARY: pass=4 fail=0`).

### Milestone 2: on-chain verification (Soroban, testnet)
- `contracts/proof-of-reserves/`: a Soroban contract that verifies our real
  BN254 Groth16 proofs on-chain via Protocol 27 host functions:
  - `submit_attestation(proof, public_signals)`: verifies the solvency proof;
    stores `{rootHash, totalLiabilities, reserves, timestamp}` only if valid,
    panics otherwise.
  - `verify_inclusion(proof, public_signals)`: checks a user's inclusion proof
    against the stored solvent root; returns `true`/`false`.
  - `get_attestation()` / `epoch_count()`: read the latest attestation.
- `contracts/scripts/convert.js`: snarkjs → Soroban byte-layout converter.
- `contracts/proof-of-reserves/src/test.rs`: 6 tests driven by the **real**
  proof: valid proof verifies on-chain, tampered proof is rejected, inclusion
  passes against the stored root and fails against a wrong root.

Original M2 deployment (self-declared reserves) contract ID
`CB7TTXIUAFIUSICXTAZRB6MNVON6Y3V24RRYNEGF5NGDAOX75L3UBDKD`; full tx hashes,
byte-encoding notes and reproduction commands in
[`contracts/M2-STATUS.md`](contracts/M2-STATUS.md).

### Milestone 4: reserves bound to a real on-chain balance (the differentiator)
- `submit_attestation` now reads `balance(reserve_holder, reserve_token)`
  cross-contract (SEP-41 SAC) and panics `ReserveUnbacked` if the ZK-declared
  reserves exceeds the real balance. The holder + token are set immutably in the
  constructor, so the binding target cannot be rigged post-deploy.
- New reads: `reserve_config()`, `live_reserve_balance()`, `bound_reserve_info()`.
  The stored attestation carries `bound_reserves` (the real balance),
  `reserve_holder`, `reserve_token`, `bound_ledger`.
- 9 unit tests (real proof fixture + a real `register_stellar_asset_contract_v2`
  SAC): over-declared reserves rejected, exactly/over-backed accepted.

**Redeployed on Stellar testnet.** Contract ID
`CAKOITWQ2HEBEWY6A7ZH7N3YY43VJAYFNTJECV333E5B2ZDYOKYU5IB7`, bound to reserve
holder `GBKY7FXTESEV6ON5FGMKOIB57OFFAXQT2BMBE2KEHYQPRAT4JQASNUJC` holding the USDC
test SAC `CCJZEZSWDJTBAVSPCNRWTDPB4DYHC22UW7D6TI65MX4CFTTD32LEHLFD`. Real bound
attestation tx `e506122203af411ff41ddf7628be9e1731060de2c58770b4a39e81492f5a4e62`
(ledger 3383787, `bound_reserves=189140`); the over-declared attempt was rejected
on-chain (`Error(Contract, #5)`). Full details, all tx hashes and the precise
trust model: [`contracts/M4-STATUS.md`](contracts/M4-STATUS.md).

### Upgrades: proof-of-liabilities non-omission + proof-of-assets control (the conceptual wins)
- **Non-omission (UPGRADE 1).** Each customer signs their own liability leaf with
  their ed25519 (Stellar) key; the contract re-verifies those signatures on-chain
  (`register_signed_leaves` / `verify_signed_claim`) and publishes the signed-leaf
  registry. An issuer that omits an account is caught: the omitted user's signed
  claim verifies on-chain while their leaf is provably absent from the attested
  root. The issuer cannot fabricate or downgrade a leaf (a forged signature is
  rejected on-chain). Honest caveat: omission is *detectable by the victim*, not
  unilaterally preventable: users must keep their signed claim and check each
  epoch (bulletin-board assumption).
- **Assets control (UPGRADE 2).** `submit_attestation` now requires the reserve
  holder to authorize it (`require_auth`, a per-invocation ed25519 challenge), so
  the bound reserve is a **controlled** account, not just any address holding
  tokens. An address the issuer doesn't control cannot back an attestation.

**Redeployed (supersedes M4).** Contract ID
`CD547PEN53FRUV6VQMSAHMETVCXHXCHLENUBKKMQD7PI36F3W72IXRGI` (wasm hash
`8c89ef728c2db58c499563b8ef5c7c13843215624e63bcbe80afa717b22dd4b2`). 14/14 contract
tests pass; both upgrades demonstrated on testnet with real tx hashes (honest
signed-leaf attestation, user inclusion, forged-leaf rejection, provable omission,
proof-of-control). Full design, every tx hash, the sharpened trust model and honest
blockers: [`UPGRADES-STATUS.md`](UPGRADES-STATUS.md).

## Layout

```
circuits/        solvency + inclusion Circom circuits (BN254) and README
circuit-keys/    real snarkjs verification keys + proving keys
build/proofs/    real proofs + public signals (committed for the demo)
contracts/
  proof-of-reserves/   Soroban contract (Groth16 core + attestation logic)
  scripts/convert.js   snarkjs -> Soroban byte-layout converter
  artifacts/           on-chain call args (hex) generated by the converter
  M2-STATUS.md         deployment record: contract ID, tx hashes, encoding notes
  M4-STATUS.md         reserve-binding record: bound contract ID, tx hashes, trust model
frontend/        Next.js board + in-browser snarkjs proving (issuer / inclusion / board)
PRD.md, ARCHITECTURE.md
```

## Limitations (honest, consolidated)

- **Book omission is now cryptographically prevented (in-circuit).** `signed_solvency.circom`
  verifies each customer's Baby-JubJub EdDSA signature INSIDE the SNARK and pins the
  signer-key multiset to a published `pubkeyHash`, so a solvency proof cannot omit a
  registered account or invent an unsigned one — the omission/forgery witness is
  unsatisfiable (`scripts/prove_signed.sh`). The assumption reduces from per-epoch
  vigilance to a **one-time registration check** against the published commitment.
  Remaining: the registered-set commitment must be published/governed (here
  reserve-holder authorized). The earlier on-chain-ed25519 tier (detectable-only,
  bulletin-board) is retained as the weaker fallback. See
  [`ADVANCED-STATUS.md`](ADVANCED-STATUS.md).
- **Multi-asset / multi-holder reserves: DONE.** `submit_multi_attestation` binds the
  declared reserves to the **aggregate** of live scaled balances across multiple
  (holder, token, scale) legs, requiring control of every leg. NOT-YET: cross-chain
  reserves; and holding a balance is control, **not** proof of segregated custody
  (control ≠ segregation).
- **Trusted setup: phase-2 single-contributor.** Groth16 phase-2 is a single-contributor
  setup, not a production multi-party ceremony (phase-1 is the public Hermez ptau). A
  production deployment needs a ceremony. See `circuits/README.md`.
- **Scale wall at depth 10: NOT-YET.** Depth 8 (256 accounts) is fully proved + verified
  (constant ~806-byte proof, sub-second verify). Depth 10 (1,024 accounts) is blocked on
  the 2.3 GB `2^21` Hermez ptau download / phase-2 memory: a provisioning problem, not a
  circuit problem. See [`BENCHMARKS.md`](BENCHMARKS.md).
- **Testnet only, unaudited deps.** Not for real value.
- **Rejected-proof tx.** An invalid proof is rejected during Soroban preflight (contract
  error `#1`), so it never lands on-ledger and has no tx hash: the intended security
  outcome, explained in `contracts/M2-STATUS.md`.

## Build / test / deploy

```bash
NODE=/Users/kamal/.nvm/versions/node/v23.10.0/bin/node
$NODE contracts/scripts/convert.js            # snarkjs -> Rust consts + hex args
cd contracts && cargo test -p proof-of-reserves   # 6 on-chain-verify tests
stellar contract build
stellar contract deploy --wasm target/wasm32v1-none/release/proof_of_reserves.wasm \
  --source zk-deployer --network testnet
```
