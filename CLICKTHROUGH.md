# ZK Proof-of-Reserves - Demo Click-Through

Exact clicks for the recorded demo. Pairs with DEMO.md. Testnet only.

## Pre-flight (before recording)

1. In a real terminal, from projects/zk-proof-of-reserves/frontend, run: npm run dev
2. Confirm it prints Local: http://localhost:3001
3. In Brave, turn off any VPN or proxy so localhost loads.
4. Freighter: confirm the reserve-holder account is imported and selected. Address ends OLYHTK. Get the key with: stellar keys show zk-reserve
5. Freighter network: set to Testnet.
6. .env.local is already filled. It is the server fallback signer if you do not use the wallet.

## Scene 1 - Landing (0:00)

1. Open http://localhost:3001
2. Point at the live-proof panel on the right: liabilities, reserves, ratio, tests count up.
3. Click Run issuer flow.

## Scene 2 - Issuer console, generate the proof (0:50)

1. On /issuer, show the liabilities book on the left. Say these are private witnesses.
2. On the right, show Attested reserves is prefilled.
3. Click Connect wallet in the top nav.
4. In the Freighter popup, choose the reserve-holder account, click Connect, then Approve.
5. Confirm the nav now shows the truncated reserve-holder address.
6. Confirm the button reads Generate proof and submit with wallet. If it reads server fallback, the connected wallet is not the reserve holder; switch account in Freighter.
7. Click Generate proof and submit with wallet.
8. Watch the step list: build tree, prove, encode, submit, receipt, Horizon.
9. In the Freighter popup, click Approve to sign the transaction.
10. When it finishes, click the transaction hash to open stellar.expert and show successful.

## Scene 3 - Refusals (2:10)

1. Back on /issuer, click Forge negative balance.
2. Click Generate proof and submit. Show the rejection banner. Say the proof cannot be built, nothing is submitted.
3. Optional: set reserves to Insolvent minus 1 using the Insolvent button, run, show rejection.

## Scene 4 - Non-omission and inclusion (3:00)

1. Click Advanced in the nav.
2. Show the signed non-omission evidence and the rejection path text.
3. Click My Inclusion in the nav.
4. Enter a customer balance from the sample book, click the verify button, show returns true against the attested root.

## Scene 5 - Product surface (3:55)

1. Click Badge in the nav. Show Solvent, ratio, epoch, live reserve balance.
2. Open http://localhost:3001/api/solvency in a new tab. Show the JSON payload.

## Scene 6 - Close (4:30)

1. Return to the board or badge. Restate: liabilities at most reserves at most a real controlled balance, no customer balance revealed.

## If the wallet popup does not appear

- Click the Freighter icon in the Brave toolbar once to unlock it, then retry Connect.
- If still stuck, the app falls back to the server signer from .env.local, which also produces a real transaction. Say you are using the server signer for the recording.
