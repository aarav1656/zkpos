pragma circom 2.2.3;

// ---------------------------------------------------------------------------
// solvency.circom  --  Issuer proves the ENTIRE liabilities book is:
//   (1) non-negative        every leaf balance in [0, 2^balanceBits)
//   (2) sum-correct         the committed Merkle-sum root reproduces from the
//                           private balances, and its carried sum equals the
//                           public totalLiabilities
//   (3) solvent             totalLiabilities <= reserves
// ...all in zero knowledge (no individual balance revealed).
//
// Public signal order (MUST match the Soroban verifier contract):
//   [ rootHash, totalLiabilities, reserves ]
//
// Field: BN254 scalar field (circom default). Hash: circomlib Poseidon.
// ---------------------------------------------------------------------------

include "../node_modules/circomlib/circuits/bitify.circom";       // Num2Bits
include "../node_modules/circomlib/circuits/comparators.circom";  // LessEqThan
include "lib/merkle_sum.circom";

template Solvency(depth, balanceBits) {
    var nLeaves = 1 << depth;

    // ---- public inputs ----
    signal input rootHash;          // committed Merkle-sum root hash
    signal input totalLiabilities;  // committed total carried in the root
    signal input reserves;          // attested reserve figure (public input)

    // ---- private witnesses ----
    signal input balances[nLeaves];
    signal input acctCommit[nLeaves];   // Poseidon(acctId, salt) per leaf

    // -----------------------------------------------------------------------
    // 1. NON-NEGATIVITY: force every balance into [0, 2^balanceBits).
    //    Num2Bits(balanceBits) constrains the value to fit in balanceBits
    //    unsigned bits, so a "negative" balance (a field element near p) is
    //    unrepresentable and the proof cannot be produced. This is the direct
    //    fix for the Mt.Gox / FTX negative-balance forgery.
    // -----------------------------------------------------------------------
    component rng[nLeaves];
    for (var i = 0; i < nLeaves; i++) {
        rng[i] = Num2Bits(balanceBits);
        rng[i].in <== balances[i];
    }

    // -----------------------------------------------------------------------
    // 2. SUM CORRECTNESS: recompute the Merkle-sum root from the leaves.
    //    leaf.hash = Poseidon(acctCommit[i], balances[i]);  leaf.sum = balance
    //    parent.hash = Poseidon(Lh, Ls, Rh, Rs);            parent.sum = Ls+Rs
    // -----------------------------------------------------------------------
    component leaf[nLeaves];
    signal leafHash[nLeaves];
    for (var i = 0; i < nLeaves; i++) {
        leaf[i] = LeafHash();
        leaf[i].acctCommit <== acctCommit[i];
        leaf[i].balance    <== balances[i];
        leafHash[i] <== leaf[i].out;
    }

    component tree = MerkleSumRoot(depth);
    for (var i = 0; i < nLeaves; i++) {
        tree.leafHash[i] <== leafHash[i];
        tree.leafSum[i]  <== balances[i];
    }

    // Bind the recomputed root to the public commitments.
    tree.rootHash === rootHash;
    tree.rootSum  === totalLiabilities;

    // -----------------------------------------------------------------------
    // 3. SOLVENCY: totalLiabilities <= reserves.
    //    The sum of nLeaves values each < 2^balanceBits is < 2^(balanceBits+depth),
    //    so a comparator width of (balanceBits + depth + 1) bits is sufficient
    //    and keeps every quantity far below the ~254-bit field modulus.
    //    We ALSO range-check `reserves` to that width: reserves is a public
    //    input a malicious prover could otherwise set to a field-wrapped value
    //    that spuriously satisfies the comparator. Constraining it closes that.
    // -----------------------------------------------------------------------
    var cmpBits = balanceBits + depth + 1;

    component resRange = Num2Bits(cmpBits);
    resRange.in <== reserves;

    component le = LessEqThan(cmpBits);
    le.in[0] <== totalLiabilities;
    le.in[1] <== reserves;
    le.out === 1;   // proof is unsatisfiable unless liabilities <= reserves
}

// Demo instantiation: depth 4 => up to 16 accounts, 64-bit balances.
// DEPTH and balanceBits are template parameters; change here to resize.
component main { public [rootHash, totalLiabilities, reserves] } = Solvency(4, 64);
