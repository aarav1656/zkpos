"use client";

import Link from "next/link";
import { Pill } from "@/components/ui";
import { Ticker } from "@/components/Ticker";

const ROLES = [
  { href: "/issuer", kicker: "Issuer", title: "Publish a solvency attestation", body: "Build the Merkle-sum tree in-browser, generate the Groth16 proof, and submit. The contract stores it only if the proof verifies.", cta: "Open issuer console" },
  { href: "/board", kicker: "Public", title: "Read the on-chain board", body: "Anyone reads the latest attestation. A bad proof can never be stored, so its presence is the guarantee.", cta: "View the board" },
  { href: "/advanced", kicker: "Advanced", title: "Non-omission, risk, reserves", body: "Customer self-registration, in-circuit signed attestation, risk limits, and same-token reserve aggregation.", cta: "Open advanced" },
  { href: "/inclusion", kicker: "Customer", title: "Prove you were counted", body: "Build a Merkle-sum inclusion proof against the certified root. Your balance never leaves the tab.", cta: "Check inclusion" },
];

const GUARANTEES = [
  { t: "No hidden negatives", d: "Every leaf is range-checked. The Mt. Gox / FTX negative-balance forgery is unrepresentable, so it can never shrink the total." },
  { t: "Sum is provably correct", d: "The circuit recomputes the Merkle-sum root and binds its carried sum to the public total. You cannot commit to a total you did not sum." },
  { t: "Solvency in zero knowledge", d: "A constraint enforces liabilities at most reserves. The proof exists only if it holds, revealing no individual balance." },
];

function spot(e: React.MouseEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
}

export default function Home() {
  return (
    <div className="flex flex-col gap-24">
      {/* hero */}
      <section className="relative grid gap-12 pt-4 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
        <div className="grid-fade pointer-events-none absolute inset-0 -z-10" />
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone="gold">Stellar testnet · Protocol 27</Pill>
            <Pill tone="muted">Circom + Groth16 · on-chain verify</Pill>
          </div>
          <h1 className="max-w-2xl text-5xl font-semibold leading-[1.05] md:text-6xl">
            Reserves you can <span className="accent-word">prove</span>, not just promise.
          </h1>
          <p className="max-w-xl text-lg leading-relaxed text-[var(--color-muted)]">
            An issuer proves solvency on Stellar without revealing a single customer
            balance. The proof is generated in the browser and verified on-chain by a
            Soroban contract, with reserves bound to a real, controlled balance.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link href="/issuer" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--color-gold)] px-5 py-2.5 text-sm font-medium text-black transition-colors hover:bg-[var(--color-gold-bright)]">
              Run issuer flow
            </Link>
            <Link href="/board" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--color-line-strong)] px-5 py-2.5 text-sm font-medium transition-colors hover:bg-white/[0.04]">
              See the live board
            </Link>
            <Link href="/badge" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--color-line-strong)] px-5 py-2.5 text-sm font-medium transition-colors hover:bg-white/[0.04]">
              Solvency badge
            </Link>
          </div>
        </div>

        {/* live proof panel */}
        <div className="card spot p-6" onMouseMove={spot}>
          <div className="flex items-center justify-between">
            <div className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--color-faint)]">
              Latest attestation
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-solvent)]/30 bg-[var(--color-solvent)]/[0.08] px-2.5 py-1 text-[11px] font-medium text-[var(--color-solvent)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-solvent)]" /> solvent
            </span>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-5">
            <Stat label="Liabilities" node={<Ticker value={184140} className="text-2xl" />} />
            <Stat label="Reserves" node={<Ticker value={189140} className="text-2xl text-[var(--color-gold-bright)]" />} />
            <Stat label="Solvency ratio" node={<Ticker value={102.71} decimals={2} suffix="%" className="text-2xl text-[var(--color-solvent)]" />} />
            <Stat label="Contract tests" node={<Ticker value={26} className="text-2xl" suffix=" pass" />} />
          </div>
          <div className="mt-5 border-t border-[var(--color-line)] pt-4 text-xs leading-relaxed text-[var(--color-muted)]">
            Reserves are bound to a live on-chain balance via a cross-contract read
            plus reserve-holder authorization. A stale, unbacked, or forged proof is
            refused.
          </div>
        </div>
      </section>

      {/* roles bento */}
      <section className="flex flex-col gap-6">
        <div className="flex items-baseline justify-between">
          <h2 className="text-2xl font-semibold">Three views, one proof system</h2>
          <span className="hidden text-sm text-[var(--color-faint)] sm:block">issuer to contract to customer</span>
        </div>
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          {ROLES.map((r) => (
            <Link key={r.href} href={r.href} className="group">
              <div className="card spot flex h-full flex-col gap-4 p-6 transition-all hover:border-[var(--color-line-strong)] hover:-translate-y-[2px]" onMouseMove={spot}>
                <div className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--color-gold)]">{r.kicker}</div>
                <h3 className="text-lg font-semibold leading-snug">{r.title}</h3>
                <p className="flex-1 text-sm leading-relaxed text-[var(--color-muted)]">{r.body}</p>
                <span className="text-sm text-[var(--color-fg)] transition-colors group-hover:text-[var(--color-gold-bright)]">{r.cta}</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* guarantees */}
      <section className="flex flex-col gap-6">
        <h2 className="max-w-2xl text-2xl font-semibold">What the proof actually enforces</h2>
        <div className="grid gap-px overflow-hidden rounded-xl border border-[var(--color-line)] bg-[var(--color-line)] md:grid-cols-3">
          {GUARANTEES.map((g) => (
            <div key={g.t} className="flex flex-col gap-3 bg-[var(--color-bg)] p-6">
              <h3 className="text-base font-semibold">{g.t}</h3>
              <p className="text-sm leading-relaxed text-[var(--color-muted)]">{g.d}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Stat({ label, node }: { label: string; node: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--color-faint)]">{label}</div>
      <div>{node}</div>
    </div>
  );
}
