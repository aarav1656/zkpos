pragma circom 2.2.3;

// ---------------------------------------------------------------------------
// signed_solvency.circom  --  IN-CIRCUIT EdDSA non-omission demo instantiation.
//
// See lib/signed_solvency_tpl.circom for the full construction. This is the
// depth-2 demo: exactly 4 signed customers (A,B,C,D), every leaf must carry a
// valid Baby-JubJub EdDSA signature, and the multiset of signer keys is pinned
// to the public `pubkeyHash`.
//
// Public signal order (MUST match the Soroban verifier contract):
//   [ rootHash, totalLiabilities, reserves, pubkeyHash, epoch ]
// ---------------------------------------------------------------------------

include "lib/signed_solvency_tpl.circom";

// Demo instantiation: depth 2 => exactly 4 signed accounts, 64-bit balances.
component main { public [rootHash, totalLiabilities, reserves, pubkeyHash, epoch] } =
    SignedSolvency(2, 64);
