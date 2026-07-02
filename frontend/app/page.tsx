import Link from "next/link";
import { Card, Pill } from "@/components/ui";

const ROLES = [
  {
    href: "/issuer",
    kicker: "Issuer",
    title: "Publish a solvency attestation",
    body: "Build the Merkle-sum tree of your liabilities book in-browser, generate the Groth16 proof, and submit it. The contract stores the attestation only if the proof verifies.",
    cta: "Open issuer console",
  },
  {
    href: "/board",
    kicker: "Public",
    title: "Read the on-chain solvency board",
    body: "Anyone can read the latest attestation. Because a bad proof can never be stored, its presence is itself the guarantee: reserves cover liabilities, this epoch.",
    cta: "View the board",
  },
  {
    href: "/advanced",
    kicker: "Advanced",
    title: "Inspect non-omission, risk, and reserve aggregation",
    body: "Read the fixed contract evidence for customer self-registration, signed attestation, risk limits, and same-unit reserve legs.",
    cta: "Open advanced controls",
  },
  {
    href: "/inclusion",
    kicker: "Customer",
    title: "Prove your balance was counted",
    body: "Enter your own balance. The browser builds a Merkle-sum inclusion proof against the certified root. Your balance never leaves the tab; only the proof is checked.",
    cta: "Check my inclusion",
  },
];

const GUARANTEES = [
  {
    t: "No hidden negative balances",
    d: "Every leaf is range-checked to [0, 2^64). A field-negative balance, the exact Mt. Gox / FTX forgery, is unrepresentable, so it can never shrink the reported total.",
  },
  {
    t: "Sum is provably correct",
    d: "The circuit recomputes the Merkle-sum root from the private balances and binds its carried sum to the public total. You cannot commit to a total you did not sum.",
  },
  {
    t: "Solvency, in zero knowledge",
    d: "A constraint enforces total liabilities ≤ reserves. The proof exists only if it holds, and it reveals no individual balance in the process.",
  },
];

export default function Home() {
  return (
    <div className="flex flex-col gap-24">
      {/* hero */}
      <section className="flex flex-col gap-7 pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone="gold">Stellar testnet · Protocol 27</Pill>
          <Pill tone="muted">Circom + Groth16 · verified on-chain</Pill>
        </div>
        <h1 className="max-w-3xl text-5xl font-semibold leading-[1.08] md:text-6xl">
          ZK proof-of-reserves with liabilities completeness.
        </h1>
        <p className="max-w-xl text-lg leading-relaxed text-[var(--color-muted)]">
          The fixed Soroban backend verifies solvency, customer self-registered
          signed leaves, per-leaf risk limits, and same-unit reserve aggregation
          against real Stellar testnet state. This app separates live reads from
          verified rejection evidence.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link
            href="/issuer"
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-gold)] px-5 py-2.5 text-sm font-medium text-black transition-colors hover:bg-[var(--color-gold-bright)]"
          >
            Run issuer flow
          </Link>
          <Link
            href="/board"
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-line-strong)] px-5 py-2.5 text-sm font-medium transition-colors hover:bg-white/[0.04]"
          >
            See the live board
          </Link>
          <Link
            href="/advanced"
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-line-strong)] px-5 py-2.5 text-sm font-medium transition-colors hover:bg-white/[0.04]"
          >
            Inspect advanced evidence
          </Link>
        </div>
      </section>

      {/* three roles */}
      <section className="flex flex-col gap-6">
        <div className="flex items-baseline justify-between">
          <h2 className="text-2xl font-semibold">Three views, one proof system</h2>
          <span className="hidden text-sm text-[var(--color-faint)] sm:block">
            issuer → contract → customer
          </span>
        </div>
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          {ROLES.map((r) => (
            <Link key={r.href} href={r.href} className="group">
              <Card className="flex h-full flex-col gap-4 transition-all hover:border-[var(--color-line-strong)] hover:bg-white/[0.04] hover:-translate-y-[2px]">
                <div className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--color-gold)]">
                  {r.kicker}
                </div>
                <h3 className="text-lg font-semibold leading-snug">{r.title}</h3>
                <p className="flex-1 text-sm leading-relaxed text-[var(--color-muted)]">
                  {r.body}
                </p>
                <span className="text-sm text-[var(--color-fg)] transition-colors group-hover:text-[var(--color-gold-bright)]">
                  {r.cta}
                </span>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {/* guarantees */}
      <section className="flex flex-col gap-6">
        <h2 className="max-w-2xl text-2xl font-semibold">
          What the zero-knowledge proof actually enforces
        </h2>
        <div className="grid gap-px overflow-hidden rounded-xl border border-[var(--color-line)] bg-[var(--color-line)] md:grid-cols-3">
          {GUARANTEES.map((g) => (
            <div key={g.t} className="flex flex-col gap-3 bg-[var(--color-bg)] p-6">
              <h3 className="text-base font-semibold">{g.t}</h3>
              <p className="text-sm leading-relaxed text-[var(--color-muted)]">{g.d}</p>
            </div>
          ))}
        </div>
        <p className="max-w-2xl text-sm leading-relaxed text-[var(--color-faint)]">
          Advanced tabs show the current honest scope: non-omission is enforced
          after one-time customer key registration, reserve aggregation is
          same-unit only, and concentration is per leaf until keyed risk leaves
          are merged.
        </p>
      </section>
    </div>
  );
}
