# ZK Proof-of-Reserves — Circuits

Circom + Groth16 circuits on **BN254** (circom's default curve, the one Stellar
Protocol 25 "X-Ray" verifies natively). Two circuits:

| Circuit | What it proves | Public signals |
|---|---|---|
| `solvency.circom` | The whole liabilities book is non-negative, its Merkle-sum root is correct, and `totalLiabilities <= reserves` — all in zero knowledge. | `[rootHash, totalLiabilities, reserves]` |
| `inclusion.circom` | One user's balance was counted in the attested root, in zero knowledge. | `[rootHash, leafCommitment]` |
| `signed_solvency.circom` (UPGRADE 1 + FIX 1) | Solvency **plus** every leaf carries a valid in-circuit Baby-JubJub EdDSA signature by its owner, **and each leaf's signer key `(Ax_i, Ay_i)` is a PUBLIC input** the contract pins against the customer-self-registered key list. Omitting a registered customer yields a valid proof that is **rejected on-chain** (Error #10); forging a signature is unprovable in-circuit. | `[rootHash, totalLiabilities, reserves, epoch, Ax[0..3], Ay[0..3]]` |
| `signed_inclusion.circom` (UPGRADE 1) | Depth-2 inclusion instance matching the signed demo tree. | `[rootHash, leafCommitment]` |
| `risk_solvency.circom` (UPGRADE 3) | Solvency **plus** a **per-leaf** concentration cap (no leaf > `maxConcBps`‱ of the book) and a min collateralization (`reserves >= minCollBps`‱ of liabilities), all in zero knowledge. A violating book is unprovable. **FIX 3 honest scope:** the cap is per-LEAF, not per-customer (a whale can split across leaves); per-customer needs FIX 1's keyed leaves merged in (NOT-YET). | `[rootHash, totalLiabilities, reserves, maxConcBps, minCollBps]` |

All are verified end-to-end with real snarkjs Groth16 proofs (see
[Verified results](#verified-results)). The UPGRADE circuits + their on-chain
verification and real testnet transactions are documented in
[`../ADVANCED-STATUS.md`](../ADVANCED-STATUS.md).

> **Non-omission (FIX 1): customer-verifiable, issuer-uncontrollable.**
> `signed_solvency` verifies each customer's signature inside the SNARK and exposes
> each leaf's signer key as a PUBLIC input. The contract pins those keys against an
> on-chain list each customer self-registered under their own authorization
> (`register_customer_key`), position-by-position. An issuer cannot author the set,
> so a proof over a set missing a registered customer is **rejected on-chain**
> (Error #10, demonstrated on testnet). Forgery remains unprovable in-circuit. This
> supersedes the earlier issuer-published-`pubkeyHash` scheme (which the issuer
> could author to omit a customer) and the on-chain-ed25519 / bulletin-board tier.
> Caveat: a malicious single-contributor Groth16 setup could forge proofs.

---

## Merkle-sum tree construction

Independent MIT implementation of Vitalik's proof-of-solvency / Summa design,
using circomlib's BN254 Poseidon. Templates live in `lib/merkle_sum.circom`.

```
acctCommit_i = Poseidon(acctId_i, salt_i)          # hides account identity
leaf.hash    = Poseidon(acctCommit_i, balance_i)   leaf.sum = balance_i
parent.hash  = Poseidon(Lh, Ls, Rh, Rs)            parent.sum = Ls + Rs
root         = (rootHash, totalLiabilities)
```

Carrying the running **sum** into the same commitment as the hash structure is
what defeats the naive-Merkle negative-balance attack. Each leaf is also
range-checked with `Num2Bits(64)`, so a field-negative balance (the Mt.Gox /
FTX forgery) is unrepresentable.

### The three solvency guarantees (all enforced as constraints)

1. **Non-negativity** — `Num2Bits(balanceBits)` on every leaf forces
   `balance ∈ [0, 2^64)`. `solvency.circom:44`.
2. **Sum correctness** — the circuit recomputes the Merkle-sum root from the
   private balances and asserts `computedRoot === rootHash` and
   `computedSum === totalLiabilities`. `solvency.circom:64-65`.
3. **Solvency** — `LessEqThan(cmpBits)` asserts `totalLiabilities <= reserves`,
   with `reserves` independently range-checked so it cannot be a field-wrapped
   value. `solvency.circom:88`.

`balanceBits = 64` and `depth = 4` keep the widest quantity
(`totalLiabilities < 2^(64+4)`) far below the ~254-bit BN254 field, so the sum
additions cannot overflow.

---

## Parameters

Demo instantiation (bottom of each circuit file):

```circom
component main = Solvency(4, 64);    // depth 4 => up to 16 accounts, 64-bit balances
component main = Inclusion(4, 64);
```

`DEPTH` and `balanceBits` are template parameters — change the `main`
instantiation to resize the tree (e.g. `Solvency(3,64)` for 8 accounts).

---

## Constraint counts (`snarkjs r1cs info`)

| Circuit | Constraints | Public inputs | ptau | Prove time |
|---|---:|---:|---|---:|
| `solvency`  | **20,511** | 3 | 2^15 | ~1 s |
| `inclusion` | **3,550**  | 2 | 2^15 | <1 s |
| `signed_solvency` (UP1+FIX1, depth 2, 4 in-circuit EdDSA sigs) | ~34,300 | 12 | **2^16** | ~2 s |
| `signed_inclusion` (UP1, depth 2) | **2,066** | 2 | 2^15 | <1 s |
| `risk_solvency` (UP3, depth 4, 16 leaves) | **22,094** | 5 | 2^15 | 1.11 s |

`signed_solvency` needs the larger **2^16** Hermez ptau
(`powersOfTau28_hez_final_16.ptau`, ~72 MB) because in-circuit Baby-JubJub EdDSA is
~8.5k constraints per signature; the others fit the 2^15 ptau.

---

## Powers of tau

Single shared **BN254 Perpetual Powers of Tau (Hermez)** phase-1 ceremony:

```
powersOfTau28_hez_final_15.ptau     (2^15 = 32,768 constraints, ~37 MB)
```

Power 15 is the smallest Hermez ptau that fits the larger circuit (`solvency`,
20,511 constraints); it also covers `inclusion` (3,550, which alone would only
need 2^12). Using the public Hermez phase-1 removes half the trusted-setup
concern — only the per-circuit phase-2 is project-specific.

Downloaded from `https://storage.googleapis.com/zkevm/ptau/powersOfTau28_hez_final_15.ptau`.

---

## Build / prove / verify

Toolchain uses **absolute paths** (this machine's nvm PATH loader is broken):

- circom `2.2.3` — `/Users/kamal/.cargo/bin/circom`
- node `v23.10.0` — `/Users/kamal/.nvm/versions/node/v23.10.0/bin/node`
- snarkjs `0.7.6` — invoked as `<node> /Users/kamal/.nvm/versions/node/v23.10.0/bin/snarkjs`
- circomlib `2.0.5`, circomlibjs `0.1.7` — installed locally in `node_modules/`

### One-shot

```bash
bash scripts/build.sh     # compile + fetch ptau + groth16 phase-2 + export vkeys (idempotent)
bash scripts/prove.sh     # gen inputs + prove + verify + 2 negative tests
```

### What each step runs (BN254, no -p flag)

```bash
CIRCOM=/Users/kamal/.cargo/bin/circom
NODE=/Users/kamal/.nvm/versions/node/v23.10.0/bin/node
SNARKJS="$NODE /Users/kamal/.nvm/versions/node/v23.10.0/bin/snarkjs"

# 1. compile
$CIRCOM circuits/solvency.circom  --r1cs --wasm --sym -o build/

# 2. phase-2 setup (single contributor, DISCLOSED non-ceremony)
$SNARKJS groth16 setup build/solvency.r1cs ptau/powersOfTau28_hez_final_15.ptau build/solvency_0000.zkey
$SNARKJS zkey contribute build/solvency_0000.zkey circuit-keys/solvency_final.zkey -e="..."
$SNARKJS zkey export verificationkey circuit-keys/solvency_final.zkey circuit-keys/vk_solvency.json

# 3. prove + verify
$NODE scripts/gen_input.js
$SNARKJS wtns calculate build/solvency_js/solvency.wasm build/inputs/solvency_input.json build/proofs/solvency.wtns
$SNARKJS groth16 prove circuit-keys/solvency_final.zkey build/proofs/solvency.wtns \
         build/proofs/solvency_proof.json build/proofs/solvency_public.json
$SNARKJS groth16 verify circuit-keys/vk_solvency.json \
         build/proofs/solvency_public.json build/proofs/solvency_proof.json   # -> OK!
```

---

## Public signals layout (contract-facing — DO NOT REORDER)

`snarkjs` writes `public.json` as a flat JSON array in this exact order. The
Soroban verifier contract must read the signals in the same order.

### `solvency` — `public.json` = `[rootHash, totalLiabilities, reserves]`

| Index | Signal | Type / meaning |
|---|---|---|
| 0 | `rootHash` | BN254 Fr — Merkle-sum root hash |
| 1 | `totalLiabilities` | BN254 Fr — sum carried in the root (≤ 2^68 for these params) |
| 2 | `reserves` | BN254 Fr — attested reserve figure |

Example (real, from `build/proofs/solvency_public.json`):

```json
[
 "18476080664104167364283550003171561992385021811003715219434465972790703878135",
 "184140",
 "189140"
]
```

### `inclusion` — `public.json` = `[rootHash, leafCommitment]`

| Index | Signal | Type / meaning |
|---|---|---|
| 0 | `rootHash` | BN254 Fr — must equal the stored attestation root |
| 1 | `leafCommitment` | BN254 Fr — `Poseidon(acctCommit, balance)` |

### `signed_solvency` (FIX 1) — `public.json` = `[rootHash, totalLiabilities, reserves, epoch, Ax[0..3], Ay[0..3]]`

| Index | Signal | Type / meaning |
|---|---|---|
| 0 | `rootHash` | BN254 Fr — signed Merkle-sum root hash |
| 1 | `totalLiabilities` | BN254 Fr — sum carried in the root |
| 2 | `reserves` | BN254 Fr — attested reserve figure |
| 3 | `epoch` | BN254 Fr — freshness epoch (must strictly increase on-chain, FIX 4) |
| 4..7 | `Ax[0..3]` | BN254 Fr — signer Baby-JubJub public-key x per leaf |
| 8..11 | `Ay[0..3]` | BN254 Fr — signer Baby-JubJub public-key y per leaf |

The contract (`submit_signed_attestation`) pins `Ax[i] = signal 4+i` and
`Ay[i] = signal 8+i` against the customer-self-registered ordered key list.

`nPublic`: solvency = 3, inclusion = 2, signed_solvency = 12, risk_solvency = 5.
`curve: bn128`, `protocol: groth16` (confirmed in `circuit-keys/vk_*.json`).

---

## Verified results

Captured in `logs/prove_run.log`. `SUMMARY: pass=4 fail=0`.

| # | Case | Input | Expectation | Result |
|---|---|---|---|---|
| 1 | Solvency, valid + solvent | `solvency_input.json` | proof VERIFIES | `snarkJS: OK!` ✅ |
| 2 | Inclusion, valid path | `inclusion_input.json` | proof VERIFIES | `snarkJS: OK!` ✅ |
| 3 | **Insolvent** book | `solvency_insolvent.json` (`reserves = total − 1`) | REJECTED | `Assert Failed ... Solvency line: 88` (LessEqThan) ✅ |
| 4 | **Negative balance** | `solvency_negbalance.json` (leaf = `p − 100`) | REJECTED | `Assert Failed ... Num2Bits line: 38` (range check) ✅ |

Both negative cases fail at **witness calculation** because the violated
constraint is unsatisfiable — no proof can be produced, which is the security
property we want. The tree in the negative-balance case is internally
consistent (root and sum recomputed with the negative leaf), so the ONLY thing
rejecting it is the per-leaf range proof.

---

## Trusted-setup caveat (honest disclosure)

The Groth16 phase-2 here is a **single-contributor setup**, run by
`scripts/build.sh` with inline entropy for reproducibility. **This is NOT a
production-safe ceremony.** Whoever ran the phase-2 could, in principle, forge
proofs. A production deployment requires a multi-party phase-2 ceremony
(multiple independent contributors, published transcript). This is the same
disclosure Nethermind ships for their non-ceremony CRS, and is tracked as
`NOT-YET` in `PRD.md`.

The BN254 **phase-1** (`powersOfTau28_hez_final_15.ptau`) IS the public
Perpetual Powers of Tau ceremony, so only the per-circuit phase-2 is the
project's own single-contributor step.

### Assets + omission (now addressed on-chain — see `UPGRADES-STATUS.md`)
- **Proof of assets.** `reserves` is no longer trusted: it is bound on-chain to a
  real token balance (M4) AND the reserve holder must **authorize** each
  attestation, proving control of that account (UPGRADE 2, Soroban `require_auth`).
- **Account omission.** Each customer signs their `(balance, nonce, leaf_commitment)`
  leaf with their ed25519 (Stellar) key; the contract re-verifies those signatures
  on-chain and publishes the signed-leaf registry (UPGRADE 1). An issuer that omits
  an account can be caught: the omitted user's signed claim verifies on-chain while
  their leaf is provably absent from the attested root. This does not make the
  circuit change — the signature binds the user's key into `acctCommit` off-circuit
  and is verified on-chain, not in the SNARK. **Honest caveat:** omission is
  *detectable by the victim*, not unilaterally preventable — it needs users to keep
  their signed claim and check each epoch (the bulletin-board assumption, same as
  Vitalik/Summa). The stronger in-circuit-signature variant is documented NOT-YET.

---

## Files

```
circuits/
  solvency.circom          # issuer: whole-tree solvency proof
  inclusion.circom         # user: membership in the attested root
  lib/merkle_sum.circom    # Merkle-sum tree + inclusion-level templates (MIT)
  README.md                # this file
scripts/
  build.sh                 # compile + ptau + groth16 phase-2 + export vkeys
  prove.sh                 # gen inputs + prove + verify + negative tests
  gen_input.js             # builds the JS Merkle-sum tree, emits witness inputs
circuit-keys/              # vk_*.json + *_final.zkey (committed for the demo)
build/                     # r1cs, wasm, witnesses, proofs (generated)
ptau/                      # powersOfTau28_hez_final_15.ptau (downloaded)
logs/prove_run.log         # captured proof + negative-test output
```
