# ZK Proof-of-Reserves - Demo Video Script

Target length: 3 minutes. Spoken narration plus on-screen actions. Testnet only.

## 0:00 - 0:20  Hook

"After FTX, every stablecoin and tokenized asset issuer says the same thing: trust us, the reserves are there. They hand you a monthly PDF signed by an accountant. That is not proof. This is."

On screen: open the app landing page, then the Solvency Board.

## 0:20 - 0:50  The problem and the idea

"An issuer has private customer liabilities. It must prove two things at once: total liabilities are fully backed by reserves, and no customer was quietly dropped from the book. And it must do this without publishing a single customer balance."

"We do it with a zero knowledge proof, generated in the browser, verified on-chain by a Soroban contract on Stellar."

On screen: Issuer console. Show the liabilities book. Point out balances are private witnesses.

## 0:50 - 1:30  Live proof, real on-chain verify

"I load the liabilities book. The browser builds a Merkle-sum tree with Poseidon over BN254, then generates a Groth16 solvency proof locally. Only the root, the total, and the reserves leave this tab, wrapped inside the proof."

"I connect the reserve-holder wallet with Freighter and submit. The contract verifies the proof on-chain and stores the attestation only if it holds."

On screen: click generate and submit. Show the transaction hash resolving on stellar.expert.

"Now the key move: the contract also reads the reserve holder's live on-chain balance cross-contract and rejects the attestation if declared reserves exceed the real balance. Liabilities are at most reserves, and reserves are at most a real controlled Stellar balance."

## 1:30 - 2:05  The cheats that cannot pass

"Watch it refuse to lie. I forge a negative balance, the exact Mt. Gox style trick that shrinks the total. The circuit range check makes that witness unsatisfiable, so no proof exists. Nothing is submitted."

On screen: click forge negative balance, show rejection.

"I try to declare more reserves than exist on-chain. The contract rejects it with ReserveUnbacked. And a stale proof cannot be replayed, because the same root is refused a second time."

## 2:05 - 2:40  Non-omission and customer inclusion

"Non-omission is enforced in-circuit. Each customer self-registers a Baby-JubJub key on-chain under their own authorization. The signed attestation pins those exact keys, position by position. The issuer cannot author the set, so it cannot silently omit a registered customer."

On screen: Advanced tab, then My Inclusion. A customer proves their balance is included under the attested root.

## 2:40 - 3:00  Product and close

"For the outside world, there is a public solvency badge and a JSON status endpoint an issuer can embed on its own site, backed by the on-chain attestation."

On screen: open the Badge page and the /api/solvency response.

"Real zero knowledge, real on-chain verification, real reserve binding, on Stellar. This is proof of reserves that actually proves."

## Reference facts to keep on screen

- Authoritative contract: CDGNPPPT4YSTUTZ4NFNKMWJXUEVHU5CPDR57EI644LBLKUQX2LOLYHTK
- Network: Stellar testnet, Protocol 27, BN254 plus Poseidon host functions
- Stack: Circom plus Groth16, snarkjs in the browser, Soroban verifier
- Wallet: Freighter via Stellar Wallets Kit signs the reserve-holder attestation
- Contract tests: 26 passing
