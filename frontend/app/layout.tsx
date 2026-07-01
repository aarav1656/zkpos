import type { Metadata } from "next";
import { Space_Grotesk, Space_Mono } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { CONTRACT_ID, contractUrl } from "@/lib/stellar";
import { shortHex } from "@/lib/format";

const grotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-grotesk",
  display: "swap",
});
const spaceMono = Space_Mono({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-space-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Proof-of-Reserves · ZK solvency on Stellar",
  description:
    "An issuer proves it is solvent on Stellar without revealing a single customer balance. Real Groth16 proofs, generated in your browser, verified on-chain by a Soroban contract.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${grotesk.variable} ${spaceMono.variable}`}>
      <body className="grain">
        <Nav />
        <main className="mx-auto min-h-[calc(100vh-56px)] max-w-6xl px-6 py-16 lg:px-8">
          {children}
        </main>
        <footer className="border-t border-[var(--color-line)]">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-6 py-8 text-xs text-[var(--color-faint)] lg:flex-row lg:items-center lg:justify-between lg:px-8">
            <span>
              Circom + Groth16 (BN254) · verified on-chain by Soroban · Stellar
              testnet, Protocol 27
            </span>
            <a
              href={contractUrl()}
              target="_blank"
              rel="noreferrer"
              className="tnum transition-colors hover:text-[var(--color-gold-bright)]"
            >
              contract {shortHex(CONTRACT_ID, 6, 6)} ↗
            </a>
          </div>
        </footer>
      </body>
    </html>
  );
}
