# Advanced upgrades: in-circuit non-omission, multi-asset reserves, risk limits

Three upgrades layered on the deployed+verified proof-of-reserves contract. Each
is real: real circom/Groth16 circuits on BN254, real proofs, real Soroban code
unit-tested against real token balances, and real Stellar testnet transactions
(every hash re-queryable on Horizon, `successful=true`).

Headline: **liabilities non-omission is now enforced INSIDE the SNARK** (UPGRADE 1),
not by user vigilance. A solvency proof that omits a registered customer or forges
a customer signature is cryptographically **unprovable** (the witness is
unsatisfiable, so no proof can exist). Demonstrated below and reproducible.

## Authoritative deployment (Stellar testnet, Protocol 27)

All four attestation paths live in one contract instance:

| Item | Value |
|---|---|
| Contract ID (all upgrades) | `CDMYXSLEMVHMZX22SVKPAAI6ON23HD4CNYALGBGNA43L7QCSSOXUR4AT` |
| Wasm hash | `be043d5fb820280f97734064e87ee058870b7d1fa19b6273a3a461f5f48a7242` |
| Reserve holder (immutable) | `zk-reserve` = `GBKY7FXTESEV6ON5FGMKOIB57OFFAXQT2BMBE2KEHYQPRAT4JQASNUJC` |
| Primary reserve token (SAC) | `CCJZEZSWDJTBAVSPCNRWTDPB4DYHC22UW7D6TI65MX4CFTTD32LEHLFD` (USDC test asset) |
| Second reserve asset (SAC) | `CAX6VF6A25HVRCKHOGKE6DWIDHTNYINSYKA54H6Y7FKJR6JPSZ2DLRN4` (`ZKB`, for the multi-asset demo) |
| Issuer / deployer | `zk-deployer` = `GBZK7Z6DMDBVFOURA76RXRQKPIHXTJFGN6CVRMU3J6ZE55YCZBHG3XG2` |
| Explorer | https://stellar.expert/explorer/testnet/contract/CDMYXSLEMVHMZX22SVKPAAI6ON23HD4CNYALGBGNA43L7QCSSOXUR4AT |

### Every transaction (all `successful=true` on Horizon)

| Action | Tx hash | Ledger |
|---|---|---|
| Upload wasm | `099b67092e249813d16ea52c4a2d3ac7b8cf4e7f68ea5612ea752258b7796337` | 3394847 |
| Deploy instance (binds holder + token) | `29be621d51cd118801361285b667101dbabc36af43c12bebebc7768ec13f6975` | 3394849 |
| **UP1** `set_registered_set` (publish registered key-set commitment) | `f0917047eb511c6fdef796a291bc130ddd74c8ceba7e1aa13edf488ac344798b` | 3394854 |
| **UP1** `submit_signed_attestation` (in-circuit EdDSA proof verified on-chain) | `567a09bc26db29f1fe00a6b0567b6a7997d9772978bf1d9d8eb0c63c06383c3d` | 3394856 |
| **UP3** `submit_risk_attestation` (concentration + collateral proof) | `f9dac6eab954988fc0a325753d0e49832ea570790339a4804aecaba1898541ff` | 3394858 |
| **UP2** mint 50000 `ZKB` to zk-reserve (second reserve asset) | `bae98633789be86f17af29a457b250b0181c2a6208b94ca4bbd217be8b458b44` | 3394865 |
| **UP2** `set_reserve_legs` (2 legs: USDC@1x + ZKB@2x) | `c6d49ee562642e3a2a66c789341776b51ae9a25180010b14fc4c13db064356f8` | 3394871 |
| **UP2** `submit_multi_attestation` (reserves bound to aggregate) | `aeb8aa6de0968ed01753479f91e5c4e955e740997951639ab4b9a96614c591c6` | 3394872 |

Earlier proof-of-life instances (same code, subsets): in-circuit EdDSA first
landed on `CA4DMATQ5T3TCYL6S4BIMA6VPTEI3ZCKPGIZNU7JQ64XSYNVBQXACCRC`
(`submit_signed_attestation` tx `ea81bd3b712ebd7288e0c210eac2e136cf6b75b97aa7dee6dcf203d7a9536686`);
signed+risk on `CBRHU24BADK5RA4FGGZDPXAUFC3RYN7RWY72MHR74SAQ74NZLTGQX3PE`. The
instance above is authoritative.

### Contract test suite

`cargo test -p proof-of-reserves` → **23 passed, 0 failed** (14 prior + 9 new):
4 in-circuit EdDSA, 2 risk-limit, 3 multi-asset.

## Circuits: constraints + proving times

Machine: circom 2.2.3, snarkjs 0.7.6, node v23.10.0 (BN254). Prove = `groth16 prove`
wall time on a warm zkey.

| Circuit | Constraints | ptau | Public signals | Prove time |
|---|---:|---|---|---:|
| `signed_solvency` (UP1, depth 2, 4 in-circuit EdDSA sigs) | **43,034** | 2^16 Hermez | `[root, total, reserves, pubkeyHash, epoch]` | 2.29 s |
| `signed_inclusion` (UP1, depth 2) | 2,066 | 2^15 Hermez | `[root, leafCommitment]` | <1 s |
| `risk_solvency` (UP3, depth 4, 16 accounts) | **22,094** | 2^15 Hermez | `[root, total, reserves, maxConcBps, minCollBps]` | 1.11 s |
| `solvency` (base, depth 4) | 20,511 | 2^15 Hermez | `[root, total, reserves]` | ~1 s |

`signed_solvency` needed the larger **2^16** Hermez ptau
(`powersOfTau28_hez_final_16.ptau`, ~72 MB) because in-circuit Baby-JubJub EdDSA
is ~8.5k constraints per signature. The base circuits + `risk_solvency` fit the
existing 2^15 ptau.

---

## UPGRADE 1 (HIGHEST VALUE) — IN-CIRCUIT EdDSA non-omission

### Design

Move signature verification INTO the SNARK. Each customer signs, with a
circuit-friendly **Baby-JubJub** EdDSA key, the message `M = Poseidon(epoch,
balance, nonce)`. `circuits/lib/signed_solvency_tpl.circom` then proves, for a
tree of `n` leaves, all in zero knowledge:

1. **Every leaf is signed** — `EdDSAPoseidonVerifier(enabled=1)` per leaf. No
   unsigned or forged leaf can appear in the tree (the witness becomes
   unsatisfiable).
2. **The signer-key multiset is pinned** — `Poseidon(Ax_0,Ay_0,…,Ax_{n-1},Ay_{n-1})
   === pubkeyHash`, a PUBLIC input. Combined with a published `pubkeyHash` (the
   registered-customer-set commitment), the tree must be built over EXACTLY the
   registered customers.
3. Plus the base solvency guarantees: per-leaf non-negativity (`Num2Bits`),
   Merkle-sum correctness, and `totalLiabilities <= reserves`.
4. `acctCommit = Poseidon(Ax, Ay, nonce)`, `leaf = Poseidon(acctCommit, balance)` —
   the signer's key is bound into the very leaf.

So a solvency proof **cannot** omit a registered account (the key multiset would
no longer hash to the published `pubkeyHash`) nor include an account nobody signed
for (the EdDSA check fails). Completeness is enforced by the proof, checkable by
anyone against one public value.

### On-chain

`submit_signed_attestation(proof, [root, total, reserves, pubkeyHash, epoch])`:
verifies the Groth16 proof on-chain, then requires `pubkeyHash == registered_set`
(the commitment published once via `set_registered_set`, reserve-holder
authorized), then binds reserves to the live balance and requires holder control
(UP2 `require_auth`). The stored attestation carries `non_omission_in_circuit =
true`.

Testnet result (`get_attestation` after tx `567a09bc…`): `non_omission_in_circuit:
true`, `control_proven: true`, `reserves = 0x7530 = 30000`, `total_liabilities =
0x6d60 = 28000`, root `246090276dcf…`, registered set commitment
`12f1e2a3134735f63679a95463e6238908083047585534013da3b44d6e3f8e6d`.

### Negative test — omission and forgery are UNPROVABLE (the crux)

`scripts/prove_signed.sh` (captured in `logs/signed_prove_run.log`):

```
POSITIVE: honest signed book (4 in-circuit EdDSA sigs)  -> snarkJS: OK!  VERIFIED
POSITIVE: user C inclusion vs signed root               -> snarkJS: OK!  VERIFIED
NEGATIVE: OMISSION (drop registered user C, keep published pubkeyHash)
          -> Assert Failed. SignedSolvency line 135  (the pubkeyHash pin)
          -> REJECTED: no witness exists, so no proof can be produced
NEGATIVE: FORGERY (flip a bit of user C's signature)
          -> Assert Failed. EdDSAPoseidonVerifier ForceEqualIfEnabled
          -> REJECTED: no witness exists, so no proof can be produced
SIGNED SUMMARY: pass=4 fail=0
```

The omission attempt fails at the `pubkeyHash` pin: even substituting a *validly
signed* non-registered account cannot match the published registered-set
commitment. The forgery fails inside `EdDSAPoseidonVerifier`. Both are constraint
failures at witness generation, i.e. **no proof exists** — the strongest possible
sense of "unprovable".

### Trust model (now sharpened)

Non-omission is no longer a bulletin-board/user-vigilance property. It reduces to a
**one-time registration** assumption: the registered-key-set commitment
`pubkeyHash` is published on-chain (`registered_set`), and each customer confirms —
once — that their Baby-JubJub key is a member of the committed set. Given that, the
SNARK guarantees every registered customer is in the attested root, with no
per-epoch vigilance. Remaining honest caveats: the registered-set commitment must
be public and governance-published (here reserve-holder authorized); and Groth16
phase-2 is single-contributor (production needs an MPC ceremony).

The prior on-chain-ed25519 scheme (Stellar-key signatures re-checked by the
contract, `register_signed_leaves`/`verify_signed_claim`) is retained and still
passes its tests; it is the weaker, vigilance-based tier. UPGRADE 1 here is the
cryptographic tier that supersedes it.

---

## UPGRADE 2 — Multi-asset / multi-holder reserves

### Design

Generalize the reserve binding from one (holder, token) to a list of legs. New
Soroban types + methods (no circuit change — the single `reserves` public signal
is bound to the aggregate):

- `ReserveLeg { holder, token, scale_num, scale_den }` — contribution =
  `balance(holder, token) * scale_num / scale_den`, a per-asset price/units factor.
- `set_reserve_legs(legs)` — reserve-holder (governance) authorized.
- `aggregate_reserves()` — sums LIVE scaled balances across all legs, cross-contract.
- `submit_multi_attestation(proof, [root, total, reserves])` — verifies the base
  solvency proof, requires **every leg holder to authorize** (`require_auth` per
  holder = control of ALL reserve accounts), and enforces `reserves <= Σ scaled
  live balances`.

### Testnet result

Two legs, both held by `zk-reserve`, across two assets:
`USDC 189140 × 1/1` + `ZKB 50000 × 2/1`. `aggregate_reserves()` returned
**289140**. `submit_multi_attestation` (tx `aeb8aa6d…`) stored:
`aggregate_reserves = 289140`, `leg_count = 2`, `reserves = 0x2e2d4 = 189140`,
`total_liabilities = 0x2cf4c = 184140`. The single declared reserves figure is
backed by real, live balances summed across two distinct on-chain assets.

Unit tests (real SAC token balances): `multi_asset_reserves_aggregate_across_holders_and_assets`
(two holders + two tokens + scale, aggregate 200000), `..._rejected_when_aggregate_below_declared`
(#5 ReserveUnbacked), `..._require_control_of_every_leg` (per-holder `require_auth`).

### Honest caveat

The testnet demo used one controlling holder across two assets (single-signer, to
avoid multi-party CLI auth signing). Multi-**holder** control — every distinct leg
holder must independently authorize — is exercised in the unit test
`multi_asset_reserves_require_control_of_every_leg` with two separate holders. The
contract enforces it identically on-chain (a per-leg `require_auth`); a testnet
multi-holder tx just needs each holder's auth-entry signature.

---

## UPGRADE 3 — Concentration / risk limits (beats R>=L PoR)

### Design

`circuits/lib/risk_solvency_tpl.circom` proves portfolio HEALTH in zero knowledge,
on top of solvency:

- **Concentration cap** — for every leaf, `balance_i * 10000 <= maxConcBps *
  totalLiabilities`. No single customer may exceed `maxConcBps` basis-points of the
  book (defends against a "solvent" book that is really one whale).
- **Min collateralization** — `reserves * 10000 >= minCollBps * totalLiabilities`.
  An over-collateralization buffer beyond `R>=L`.

Both bounds are PUBLIC inputs, so the proof publicly commits to the limits it
satisfies. On-chain `submit_risk_attestation` stores them in a `RiskAttestation`.

### Testnet result

Healthy book: 8 diversified accounts, total 108000, max single 15.7% < 40% cap,
reserves 118800 = 110% > 105% min. `submit_risk_attestation` (tx `f9dac6ea…`)
stored `max_conc_bps = 4000`, `min_coll_bps = 10500`, `reserves = 0x1d010 = 118800`,
`total_liabilities = 0x1a5e0 = 108000`.

### Negative test — a violating book is UNPROVABLE

`scripts/gen_risk_input.js` + witness calc:

```
POSITIVE healthy diversified book                 -> snarkJS: OK!  VERIFIED
NEGATIVE concentration breach (whale = 60% > 40%) -> Assert Failed, RiskSolvency line 97  (concentration cap)  UNPROVABLE
NEGATIVE under-collateralized (102% < 105% min)   -> Assert Failed, RiskSolvency line 104 (min collateral)     UNPROVABLE
```

A concentrated or thinly-collateralized book produces no witness, so no on-chain
proof can exist to submit. On-chain we additionally reject a tampered proof
(`risk_tampered_proof_is_rejected`).

---

## Reproduce

```bash
NODE=/Users/kamal/.nvm/versions/node/v23.10.0/bin/node
# base circuits + ptau (2^15); 2^16 ptau fetched on demand for signed_solvency
bash scripts/build.sh
# UPGRADE 1 (in-circuit EdDSA): gen inputs, setup, prove honest + negatives
$NODE scripts/gen_signed_incircuit.js
#   (groth16 setup signed_solvency with ptau/powersOfTau28_hez_final_16.ptau)
bash scripts/prove_signed.sh            # pass=4 fail=0
$NODE contracts/scripts/convert_signed.js
# UPGRADE 3 (risk limits)
$NODE scripts/gen_risk_input.js
#   (groth16 setup risk_solvency with ptau/powersOfTau28_hez_final_15.ptau, then prove)
$NODE contracts/scripts/convert_risk.js
# contract: 23 tests
cd contracts && cargo test -p proof-of-reserves && stellar contract build
# testnet demos (source zk-reserve so the holder authorizes)
CONTRACT=<id> bash scripts/testnet_signed_demo.sh
CONTRACT=<id> bash scripts/testnet_risk_demo.sh
# UPGRADE 2 multi-asset: deploy a 2nd SAC, mint to zk-reserve, set legs, submit
```

## Honest blockers / NOT-YET

- **Trusted setup** — Groth16 phase-2 is single-contributor (disclosed
  non-ceremony). Production needs a multi-party ceremony. Phase-1 is the public
  Hermez ptau.
- **Registered-set governance (UP1)** — the `pubkeyHash` commitment is published by
  a reserve-holder-authorized call. A production system would publish it through a
  governance/registry process customers can independently audit; the cryptographic
  completeness guarantee is unchanged given a correct published commitment.
- **Multi-holder testnet tx (UP2)** — demonstrated on-chain with one holder across
  two assets; multi-holder control is unit-tested. A multi-holder on-chain tx needs
  each holder's auth-entry signature (straightforward, not done here to keep the CLI
  demo single-signer).
- **Segregation** — control (`require_auth`) is proven; segregated/unencumbered
  custody is not (control != segregation).
