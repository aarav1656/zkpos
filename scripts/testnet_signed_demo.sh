#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# testnet_signed_demo.sh  --  UPGRADE 1 (STRONGEST FORM) IN-CIRCUIT EdDSA demo
# against the deployed contract on Stellar testnet. Every call is a real tx.
#
# Publishes the registered-customer-set commitment, then submits a signed_solvency
# proof whose SNARK already verified every customer's Baby-JubJub EdDSA signature
# and pinned the signer-key multiset to that commitment. A stored attestation
# therefore proves liabilities-completeness cryptographically (no omission).
#
# Requires: stellar CLI, identities zk-deployer + zk-reserve, and
#   contracts/artifacts/signed-incircuit-args.json (from convert_signed.js).
# ---------------------------------------------------------------------------
set -uo pipefail
export PATH="$HOME/.cargo/bin:/opt/homebrew/bin:$PATH"

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ARGS="$ROOT/contracts/artifacts/signed-incircuit-args.json"
PY=/usr/bin/python3

CONTRACT="${CONTRACT:?set CONTRACT to the deployed contract id}"
NET=testnet
RES=zk-reserve       # reserve holder: authorizes set_registered_set + submit

j() { $PY -c "import json;print(json.load(open('$ARGS'))$1)"; }
hr() { echo "───────────────────────────────────────────────────────────────"; }

echo "CONTRACT=$CONTRACT"

hr; echo "STEP 0  live reserve balance (must cover declared reserves = 30000)"
stellar contract invoke --id "$CONTRACT" --source "$RES" --network "$NET" -- \
  live_reserve_balance

hr; echo "STEP 1  publish REGISTERED customer key-set commitment (reserve holder authorizes)"
REG=$(j "['registered_pubkey_hash_hex']")
stellar contract invoke --id "$CONTRACT" --source "$RES" --network "$NET" -- \
  set_registered_set --pubkey_hash "$REG"

hr; echo "STEP 2  read back registered_set (expect the published commitment)"
stellar contract invoke --id "$CONTRACT" --source "$RES" --network "$NET" -- \
  registered_set

hr; echo "STEP 3  submit IN-CIRCUIT signed_solvency proof (non-omission enforced by the SNARK)"
PROOF=$(j "['signed_solvency']['proof_hex']")
PUBJSON=$($PY -c "import json;print(json.dumps(json.load(open('$ARGS'))['signed_solvency']['public_hex']))")
stellar contract invoke --id "$CONTRACT" --source "$RES" --network "$NET" -- \
  submit_signed_attestation --proof "$PROOF" --public_signals "$PUBJSON"

hr; echo "STEP 4  get_attestation (expect non_omission_in_circuit = true, control_proven = true)"
stellar contract invoke --id "$CONTRACT" --source "$RES" --network "$NET" -- \
  get_attestation

hr; echo "DONE"
