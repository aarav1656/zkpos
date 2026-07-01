// ---------------------------------------------------------------------------
// stellar.ts -- Real Soroban contract calls against the deployed
// proof-of-reserves contract on Stellar testnet (Protocol 27).
//
//   submit_attestation(proof: BytesN<256>, public_signals: Vec<BytesN<32>>) -> u32
//   verify_inclusion(proof, public_signals) -> bool        (read-only simulate)
//   get_attestation() -> Option<Attestation>               (read-only simulate)
//   epoch_count() -> u32                                    (read-only simulate)
//
// Reads run through simulateTransaction (no signature, no fee). The only write
// is submit_attestation, which needs a funded testnet keypair. Receipt polling
// tolerates testnet indexer lag via a bounded retry.
// ---------------------------------------------------------------------------

import {
  rpc,
  Contract,
  TransactionBuilder,
  Networks,
  Keypair,
  Account,
  BASE_FEE,
  xdr,
  scValToNative,
} from "@stellar/stellar-sdk";

export const CONTRACT_ID =
  process.env.NEXT_PUBLIC_CONTRACT_ID ??
  "CAKOITWQ2HEBEWY6A7ZH7N3YY43VJAYFNTJECV333E5B2ZDYOKYU5IB7";
export const RPC_URL =
  process.env.NEXT_PUBLIC_RPC_URL ?? "https://soroban-testnet.stellar.org";
export const HORIZON_URL =
  process.env.NEXT_PUBLIC_HORIZON_URL ?? "https://horizon-testnet.stellar.org";
export const NETWORK_PASSPHRASE = Networks.TESTNET;

// Placeholder source for read-only simulations (a real, funded testnet account;
// simulation ignores its sequence number). Public key only, never a secret.
const READ_SOURCE = "GBZK7Z6DMDBVFOURA76RXRQKPIHXTJFGN6CVRMU3J6ZE55YCZBHG3XG2";

export function explorerTxUrl(hash: string): string {
  return `https://stellar.expert/explorer/testnet/tx/${hash}`;
}
export function horizonTxUrl(hash: string): string {
  return `${HORIZON_URL}/transactions/${hash}`;
}
export function contractUrl(): string {
  return `https://stellar.expert/explorer/testnet/contract/${CONTRACT_ID}`;
}

function server(): rpc.Server {
  return new rpc.Server(RPC_URL, { allowHttp: RPC_URL.startsWith("http://") });
}

function bytesScVal(bytes: Uint8Array): xdr.ScVal {
  return xdr.ScVal.scvBytes(Buffer.from(bytes));
}
function signalsScVal(signals: Uint8Array[]): xdr.ScVal {
  return xdr.ScVal.scvVec(signals.map(bytesScVal));
}

const LAG_PATTERNS = [
  "not found",
  "could not be found",
  "no matching",
  "missing trie node",
  "receipt",
];
function isLagError(err: unknown): boolean {
  const m = String((err as Error)?.message ?? err).toLowerCase();
  return LAG_PATTERNS.some((p) => m.includes(p));
}

async function withRetry<T>(
  fn: () => Promise<T>,
  { tries = 6, delayMs = 2500, label = "rpc" }: { tries?: number; delayMs?: number; label?: string } = {},
): Promise<T> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      return await fn();
    } catch (err) {
      last = err;
      if (!isLagError(err) || i === tries - 1) throw err;
      console.warn(`[stellar] ${label} lagged (attempt ${i + 1}/${tries}); retrying`, err);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw last;
}

async function simulateRead(method: string, ...args: xdr.ScVal[]): Promise<xdr.ScVal> {
  const srv = server();
  const contract = new Contract(CONTRACT_ID);
  const source = new Account(READ_SOURCE, "0");
  const tx = new TransactionBuilder(source, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(30)
    .build();

  const sim = await srv.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) {
    throw new Error(`${method} simulation failed: ${sim.error}`);
  }
  const retval = sim.result?.retval;
  if (!retval) throw new Error(`${method} returned no value`);
  return retval;
}

export type Attestation = {
  epoch: number;
  rootHashHex: string;
  totalLiabilities: bigint;
  /** ZK-declared reserves (public input the circuit proves >= liabilities). */
  reserves: bigint;
  /** Reserve holder whose live token balance backed this attestation. */
  reserveHolder: string;
  /** Token contract (SAC) the reserve balance was read from. */
  reserveToken: string;
  /** Real on-chain balance read cross-contract at submit; enforced >= reserves. */
  boundReserves: bigint;
  /** Ledger sequence at which the on-chain balance was read and bound. */
  boundLedger: number;
  timestamp: number;
};

function beHexToBigInt(hex: string): bigint {
  return hex.length ? BigInt("0x" + hex) : 0n;
}
function bufToHex(buf: Uint8Array): string {
  return Array.from(buf)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function getAttestation(): Promise<Attestation | null> {
  const retval = await withRetry(() => simulateRead("get_attestation"), {
    label: "get_attestation",
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const native: any = scValToNative(retval);
  if (native == null) return null;
  const rootHex = bufToHex(new Uint8Array(native.root_hash));
  const totalHex = bufToHex(new Uint8Array(native.total_liabilities));
  const resHex = bufToHex(new Uint8Array(native.reserves));
  return {
    epoch: Number(native.epoch),
    rootHashHex: rootHex,
    totalLiabilities: beHexToBigInt(totalHex),
    reserves: beHexToBigInt(resHex),
    reserveHolder: String(native.reserve_holder),
    reserveToken: String(native.reserve_token),
    boundReserves: BigInt(native.bound_reserves),
    boundLedger: Number(native.bound_ledger),
    timestamp: Number(native.timestamp),
  };
}

/**
 * The reserve holder's live balance in the bound token, read right now
 * (cross-contract) via the contract's `live_reserve_balance`. Lets the board
 * show current backing independent of the last attestation.
 */
export async function liveReserveBalance(): Promise<bigint> {
  const retval = await withRetry(() => simulateRead("live_reserve_balance"), {
    label: "live_reserve_balance",
  });
  return BigInt(scValToNative(retval) as bigint);
}

export async function epochCount(): Promise<number> {
  const retval = await withRetry(() => simulateRead("epoch_count"), {
    label: "epoch_count",
  });
  return Number(scValToNative(retval));
}

/** Read-only inclusion check: simulates verify_inclusion and returns the bool. */
export async function verifyInclusion(
  proofBytes: Uint8Array,
  signalBytes: Uint8Array[],
): Promise<boolean> {
  const retval = await withRetry(
    () => simulateRead("verify_inclusion", bytesScVal(proofBytes), signalsScVal(signalBytes)),
    { label: "verify_inclusion" },
  );
  return Boolean(scValToNative(retval));
}

export type SubmitResult = {
  hash: string;
  epoch: number;
  ledger: number;
};

/**
 * Submit a real solvency attestation on-chain. Signs with the provided testnet
 * secret key (kept in browser memory only), waits for the receipt with a
 * lag-tolerant poll, and returns the tx hash + stored epoch.
 */
export async function submitAttestation(
  secretKey: string,
  proofBytes: Uint8Array,
  signalBytes: Uint8Array[],
): Promise<SubmitResult> {
  const keypair = Keypair.fromSecret(secretKey.trim());
  const srv = server();
  const contract = new Contract(CONTRACT_ID);

  const account = await srv.getAccount(keypair.publicKey());
  const built = new TransactionBuilder(account, {
    fee: (BigInt(BASE_FEE) * 1000n).toString(), // headroom for Groth16 CPU cost
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(
      contract.call("submit_attestation", bytesScVal(proofBytes), signalsScVal(signalBytes)),
    )
    .setTimeout(120)
    .build();

  // prepareTransaction runs the preflight simulation. If the proof were invalid
  // the contract traps here (#1 InvalidSolvencyProof) and this throws BEFORE any
  // ledger tx is created -- the intended security outcome.
  let prepared;
  try {
    prepared = await srv.prepareTransaction(built);
  } catch (err) {
    throw new Error(
      "Preflight rejected the attestation. The contract verifies the Groth16 proof during simulation; an invalid proof cannot be submitted. " +
        String((err as Error)?.message ?? err),
    );
  }
  prepared.sign(keypair);

  const sent = await srv.sendTransaction(prepared);
  if (sent.status === "ERROR") {
    throw new Error(`sendTransaction ERROR: ${JSON.stringify(sent.errorResult ?? sent)}`);
  }
  const hash = sent.hash;

  // Poll for the receipt, tolerating NOT_FOUND while the tx is still indexing.
  const receipt = await withRetry(
    async () => {
      const res = await srv.getTransaction(hash);
      if (res.status === rpc.Api.GetTransactionStatus.NOT_FOUND) {
        throw new Error("receipt not found yet");
      }
      return res;
    },
    { tries: 12, delayMs: 2500, label: "getTransaction" },
  );

  if (receipt.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw new Error(`Transaction ${hash} failed on-chain: ${receipt.status}`);
  }

  let epoch = -1;
  try {
    if (receipt.returnValue) epoch = Number(scValToNative(receipt.returnValue));
  } catch (err) {
    console.error("[stellar] failed to decode submit return value", err);
  }
  return { hash, epoch, ledger: receipt.ledger };
}

/** Verify a tx hash resolves as successful on Horizon (independent confirmation). */
export async function confirmOnHorizon(
  hash: string,
): Promise<{ successful: boolean; ledger: number }> {
  const res = await withRetry(
    async () => {
      const r = await fetch(horizonTxUrl(hash));
      if (!r.ok) throw new Error(`Horizon ${r.status} for ${hash}`);
      return r.json();
    },
    { tries: 8, delayMs: 3000, label: "horizon" },
  );
  return { successful: Boolean(res.successful), ledger: Number(res.ledger) };
}
