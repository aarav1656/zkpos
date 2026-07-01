"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Card, Label, Pill, Stat, Dot } from "@/components/ui";
import {
  Attestation,
  contractUrl,
  epochCount,
  getAttestation,
} from "@/lib/stellar";
import { fmtRatio, fmtTimestamp, fmtUnits, shortHex } from "@/lib/format";

type State =
  | { k: "loading" }
  | { k: "empty" }
  | { k: "error"; msg: string }
  | { k: "ok"; att: Attestation; epochs: number };

export default function BoardPage() {
  const [state, setState] = useState<State>({ k: "loading" });

  const load = useCallback(async () => {
    setState({ k: "loading" });
    try {
      const [att, epochs] = await Promise.all([getAttestation(), epochCount()]);
      if (!att) {
        setState({ k: "empty" });
        return;
      }
      setState({ k: "ok", att, epochs });
    } catch (err) {
      console.error("[board] load failed", err);
      setState({ k: "error", msg: String((err as Error)?.message ?? err) });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <Pill tone="muted">Public · read-only</Pill>
        </div>
        <h1 className="text-3xl font-semibold md:text-4xl">Solvency board</h1>
        <p className="max-w-2xl text-[var(--color-muted)]">
          The latest attestation stored on-chain. A stored attestation can only
          exist if the Soroban contract verified the Groth16 solvency proof, so
          its presence is the proof of solvency. No customer balance is revealed.
        </p>
      </header>

      {state.k === "loading" && <BoardSkeleton />}

      {state.k === "empty" && (
        <Card className="flex flex-col items-start gap-4 py-12">
          <Dot tone="warn" />
          <h2 className="text-xl font-semibold">No attestation yet this deployment</h2>
          <p className="max-w-md text-sm text-[var(--color-muted)]">
            The contract holds no verified attestation. Head to the issuer console
            to build a liabilities book and publish the first solvency proof.
          </p>
          <a
            href="/issuer"
            className="rounded-lg bg-[var(--color-gold)] px-4 py-2 text-sm font-medium text-black hover:bg-[var(--color-gold-bright)]"
          >
            Open issuer console →
          </a>
        </Card>
      )}

      {state.k === "error" && (
        <Card className="flex flex-col gap-4 border-[var(--color-danger)]/30">
          <div className="flex items-center gap-2 text-[var(--color-danger)]">
            <Dot tone="danger" />
            <span className="font-medium">Could not reach the Stellar RPC</span>
          </div>
          <p className="tnum break-all text-xs text-[var(--color-muted)]">{state.msg}</p>
          <Button tone="ghost" onClick={() => void load()}>
            Retry
          </Button>
        </Card>
      )}

      {state.k === "ok" && <BoardOk att={state.att} epochs={state.epochs} onRefresh={() => void load()} />}
    </div>
  );
}

function BoardOk({
  att,
  epochs,
  onRefresh,
}: {
  att: Attestation;
  epochs: number;
  onRefresh: () => void;
}) {
  const solvent = att.reserves >= att.totalLiabilities;
  const surplus = att.reserves - att.totalLiabilities;
  return (
    <div className="flex flex-col gap-6">
      {/* verdict banner */}
      <div
        className={`flex flex-col gap-4 rounded-xl border p-6 sm:flex-row sm:items-center sm:justify-between ${
          solvent
            ? "border-[var(--color-solvent)]/30 bg-[var(--color-solvent)]/[0.06]"
            : "border-[var(--color-danger)]/30 bg-[var(--color-danger)]/[0.06]"
        }`}
      >
        <div className="flex items-center gap-4">
          <span
            className={`grid h-12 w-12 place-items-center rounded-full ${
              solvent
                ? "bg-[var(--color-solvent)]/15 text-[var(--color-solvent)]"
                : "bg-[var(--color-danger)]/15 text-[var(--color-danger)]"
            }`}
          >
            {solvent ? (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <path d="m5 13 4 4L19 7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            ) : (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            )}
          </span>
          <div>
            <div
              className={`text-lg font-semibold ${
                solvent ? "text-[var(--color-solvent)]" : "text-[var(--color-danger)]"
              }`}
            >
              {solvent ? "SOLVENT" : "INSOLVENT"}
            </div>
            <div className="text-sm text-[var(--color-muted)]">
              ZK-verified on-chain · epoch{" "}
              <span className="tnum">{att.epoch}</span>
            </div>
          </div>
        </div>
        <Pill tone={solvent ? "solvent" : "danger"}>
          <Dot tone={solvent ? "solvent" : "danger"} />
          reserves {solvent ? "≥" : "<"} liabilities
        </Pill>
      </div>

      {/* stat grid */}
      <Card>
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <Stat
            label="Total liabilities"
            value={fmtUnits(att.totalLiabilities)}
            sub="attested, in token units"
          />
          <Stat
            label="Reserves"
            value={fmtUnits(att.reserves)}
            sub="attested figure (public input)"
            tone="gold"
          />
          <Stat
            label="Solvency ratio"
            value={fmtRatio(att.reserves, att.totalLiabilities)}
            sub={`surplus ${fmtUnits(surplus)}`}
            tone={solvent ? "solvent" : "danger"}
          />
          <Stat label="Epoch" value={att.epoch} sub={`${epochs} attestation${epochs === 1 ? "" : "s"} total`} />
        </div>
      </Card>

      {/* provenance */}
      <Card className="flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <Label>On-chain provenance</Label>
          <Button tone="ghost" onClick={onRefresh}>
            Refresh
          </Button>
        </div>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Row k="Merkle-sum root">
            <span className="tnum text-sm" title={att.rootHashHex}>
              {shortHex(att.rootHashHex, 10, 8)}
            </span>
          </Row>
          <Row k="Verified at">
            <span className="tnum text-sm">{fmtTimestamp(att.timestamp)}</span>
          </Row>
        </dl>
        <div className="hairline pt-4">
          <a
            href={contractUrl()}
            target="_blank"
            rel="noreferrer"
            className="text-sm text-[var(--color-gold-bright)] hover:underline"
          >
            Inspect the contract on stellar.expert ↗
          </a>
        </div>
      </Card>
    </div>
  );
}

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{k}</Label>
      <div className="text-[var(--color-fg)]">{children}</div>
    </div>
  );
}

function BoardSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="h-24 animate-pulse rounded-xl border border-[var(--color-line)] bg-white/[0.02]" />
      <div className="h-40 animate-pulse rounded-xl border border-[var(--color-line)] bg-white/[0.02]" />
    </div>
  );
}
