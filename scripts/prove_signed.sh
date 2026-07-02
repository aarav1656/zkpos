#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# prove_signed.sh  --  UPGRADE 1 IN-CIRCUIT EdDSA: prove the honest signed book
# VERIFIES, and prove the OMISSION and FORGERY attacks are UNPROVABLE (witness
# calculation aborts on an unsatisfiable constraint). Also proves user-C
# inclusion against the in-circuit-attested root.
#
# Depends on: circuits compiled + circuit-keys/signed_solvency_final.zkey
# (scripts/build.sh + the groth16 setup documented in ADVANCED-STATUS.md), and
# scripts/gen_signed_incircuit.js having emitted build/inputs/signed_*.json.
# ---------------------------------------------------------------------------
set -uo pipefail   # no -e: negative cases are expected to fail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

NODE=/Users/kamal/.nvm/versions/node/v23.10.0/bin/node
SJS=/Users/kamal/.nvm/versions/node/v23.10.0/bin/snarkjs
KEYS="$ROOT/circuit-keys"
IN="$ROOT/build/inputs"
PROOFS="$ROOT/build/proofs"
mkdir -p "$PROOFS"

echo "==> Regenerating in-circuit EdDSA inputs"
$NODE scripts/gen_signed_incircuit.js

pass=0; fail=0

prove_ok () { # <label> <circuit> <zkey> <vk> <input> <proofOut> <pubOut>
  local label="$1" circ="$2" zkey="$3" vk="$4" input="$5" proof="$6" pub="$7"
  echo ""
  echo "=================================================================="
  echo "POSITIVE: $label  -- expect VERIFY"
  echo "=================================================================="
  local wasm="$ROOT/build/${circ}_js/${circ}.wasm"
  local wtns="$PROOFS/${circ}_pos.wtns"
  $NODE $SJS wtns calculate "$wasm" "$IN/$input" "$wtns" || { echo "FAIL witness"; fail=$((fail+1)); return; }
  $NODE $SJS groth16 prove "$zkey" "$wtns" "$proof" "$pub" || { echo "FAIL prove"; fail=$((fail+1)); return; }
  echo "--- public signals ($pub) ---"; cat "$pub"; echo ""
  if $NODE $SJS groth16 verify "$vk" "$pub" "$proof"; then
    echo "RESULT: VERIFIED OK"; pass=$((pass+1))
  else
    echo "RESULT: verification FAILED (unexpected)"; fail=$((fail+1))
  fi
}

prove_reject () { # <label> <circuit> <input> <why>
  local label="$1" circ="$2" input="$3" why="$4"
  echo ""
  echo "=================================================================="
  echo "NEGATIVE: $label  -- expect UNPROVABLE ($why)"
  echo "=================================================================="
  local wasm="$ROOT/build/${circ}_js/${circ}.wasm"
  local wtns="$PROOFS/${circ}_neg.wtns"
  if $NODE $SJS wtns calculate "$wasm" "$IN/$input" "$wtns" 2>&1; then
    echo "RESULT: circuit ACCEPTED attack (SECURITY FAILURE)"; fail=$((fail+1))
  else
    echo "RESULT: REJECTED as expected (constraint unsatisfiable -> no proof exists)"; pass=$((pass+1))
  fi
}

# Honest signed book verifies.
prove_ok "honest signed book (4 in-circuit EdDSA sigs)" signed_solvency \
  "$KEYS/signed_solvency_final.zkey" "$KEYS/vk_signed_solvency.json" \
  signed_solvency.json "$PROOFS/signed_solvency_proof.json" "$PROOFS/signed_solvency_public.json"

# User C inclusion against the in-circuit-attested root (depth-2 instance).
prove_ok "user C inclusion vs signed root" signed_inclusion \
  "$KEYS/signed_inclusion_final.zkey" "$KEYS/vk_signed_inclusion.json" \
  signed_inclusion.json "$PROOFS/signed_inclusion_proof.json" "$PROOFS/signed_inclusion_public.json"

# The two attacks are cryptographically impossible.
prove_reject "OMISSION: drop registered user C, keep published pubkeyHash" \
  signed_solvency signed_solvency_omitted.json "pubkeyHash pin fails: tree key-set != registered set"
prove_reject "FORGERY: flip a bit of user C's signature" \
  signed_solvency signed_solvency_forged.json "EdDSAPoseidonVerifier equality fails"

echo ""
echo "=================================================================="
echo "SIGNED SUMMARY: pass=$pass fail=$fail"
echo "=================================================================="
[ "$fail" -eq 0 ] || exit 1
