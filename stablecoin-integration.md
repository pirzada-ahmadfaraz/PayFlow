# Stablecoin Integration Plan (ADA → USDA via Minswap)

## Goals & Assumptions
- Each invoice has its own derived address (order vault). ADA is received there, swapped from there, and resulting USDA stays in the same address until withdrawn.
- Frontend uses CIP-30 wallets for the payer; backend holds spending keys for each derived address (custodial per-order vaults).
- Minswap is the swap venue; USDA is a native asset (fill in Policy ID per network). Keep slippage <1% and surface estimated USDA to the payer.
- Blockfrost/Koios for chain reads and submissions; Ogmios optional for lower-latency mempool insight.
- Respect min-ADA on USDA outputs in the same order vault; platform fee output is optional but must not move the merchant’s USDA off the vault.

## End-to-End Flow
1) Merchant creates an invoice (amount USD → convert to target ADA, payout asset = USDA, payout address).  
2) Backend derives a unique deposit address for the invoice (HD path); store invoice → deposit mapping and key path in the DB.  
3) Frontend shows the ADA amount, QR, and payment URI; refreshes quotes periodically.  
4) Customer pays ADA to the deposit address from their wallet.  
5) Payment watcher sees the UTXO, validates amount ≥ expected and waits N block confirmations.  
6) Swap engine pulls a Minswap quote (ADA → USDA), checks slippage, builds a swap tx spending the same invoice UTXO, and submits it.  
7) Swap outputs: USDA back to the same invoice address (order vault) with min-ADA; optional fee output to platform; ADA change also returned to the same address.  
8) Withdrawal: when merchant requests payout, payout tx spends from that invoice address to merchant’s USDA address (can batch multiple vaults if desired).  
9) Reconciliation marks invoice → paid, swap → succeeded/failed, payout → pending/sent; emits webhooks to the merchant’s system.

## Per-Order Vault Model
- **Address derivation:** derive one HD child key per invoice (e.g., CIP-1852 path m/1852’/1815’/acct’/0/invoiceIndex). Store public address + derivation path; keep seed/extended private key in KMS/HSM.  
- **Custody boundary:** funds never move to a central pool; all ADA and USDA for an order live on that order’s address until payout.  
- **Swap locality:** swap tx spends the order UTXO to Minswap and returns USDA + min-ADA to the same address. No external ledger address is used for holding USDA.  
- **Concurrency:** enforce one in-flight action per address (lock invoice row) so swap and payout cannot collide.  
- **Payouts:** payout builder spends USDA from the same order address to the merchant’s USDA address; optional batching uses multiple inputs (many order addresses) but outputs still originate from their respective keys.  
- **Dust/UTXO hygiene:** if multiple UTXOs accrue on the order address (partial payments or retries), consolidate them back to the same address before swap/payout to keep fees predictable.

## Components & Responsibilities
- **Frontend (Next.js + MeshJS/Lucid):** invoice creation UI, wallet connect, payment screen with live ADA quote and status polling.  
- **Invoice Service:** generate/store invoice data, derive per-invoice address/key path, embed invoiceId in tx metadata for traceability.  
- **Payment Watcher:** monitors invoice addresses (Blockfrost/Koios polling + optional Ogmios WS), idempotent detection, moves invoice to “confirmed”.  
- **Swap Engine (Server):** Minswap integration for quoting and building swap txs that keep USDA/ADA outputs on the same invoice address; enforces slippage and liquidity checks.  
- **Order Vault Ledger:** tables for Invoice, Payment, SwapAttempt, Payout, MerchantBalance; each row references the specific invoice address; optimistic concurrency to avoid double-spends.  
- **Payout Service:** when merchant withdraws, build txs spending USDA from the invoice address(es) to merchant; can batch multiple invoice addresses per merchant to reduce fees; applies platform fee if needed.  
- **Observability:** structured logs with invoiceId/txHash, metrics (swap success rate, latency), alerts on stuck states or slippage breaches.

## Swap Engine (Minswap) Details
- **Quote:** call Minswap API/SDK for ADA → USDA route; capture `minReceive`, pool fee, price impact; reject if liquidity thin.  
- **Build:** construct tx spending the invoice UTXO(s) to the Minswap router; outputs: USDA + min-ADA back to the same invoice address, fee output (if any), ADA change back to the same invoice address.  
- **Slippage & retries:** default 0.5–1% slippage; if on-chain price moves beyond minReceive, abort and mark swap “failed; retry later”.  
- **Partial/underpay:** if amount < minimum, keep ADA pending until threshold or refund path; document policy in UI.  
- **Failure handling:** on swap failure, keep funds in ADA and notify; optionally allow manual swap override.  
- **Policy IDs:** configure per network (preprod/mainnet) for USDA; validate received asset matches the expected policy.

## State Machine
- Invoice: pending → detected → confirmed → swapped → settled (or failed/refund).  
- SwapAttempt: pending → submitted → confirmed → failed (with reason).  
- Payout: pending → submitted → confirmed → failed.  
- All transitions are idempotent and keyed by tx hash + invoiceId.

## Security & Ops
- Hot wallet for per-invoice keys; derive via HD paths; store seed in HSM/KMS and only persist derivation paths + public keys in DB.  
- Rate-limit swap attempts; ensure only one active swap/payout per invoice (DB row-level lock).  
- Monitor DEX availability; circuit-breaker if Minswap API or pools are unhealthy.  
- Keep accurate accounting: ledger balances must equal on-chain balances; nightly reconciliation job.  
- Support refunds: if merchant declines swap or slippage too high, allow ADA refund to payer-provided address.

## Implementation Steps
1) **Config:** add USDA policy IDs per env; Minswap API base URLs; Blockfrost keys; slippage defaults.  
2) **Invoice/Deposit:** derive deposit addresses, persist invoice mapping, include metadata (invoiceId) in the payment request URI.  
3) **Payment Watcher:** Koios/Blockfrost polling + optional Ogmios WS; confirmation threshold; emit PaymentDetected events.  
4) **Quote UX:** show ADA amount + USDA target with periodic quote refresh; warn on high slippage; lock quote on pay screen for N minutes.  
5) **Swap Engine:** implement quote + build + submit for ADA → USDA that returns funds to the same invoice address; sign with the invoice key; record SwapAttempt rows; handle retries and idempotency.  
6) **Ledger & Payouts:** track USDA per invoice address; implement “Withdraw” flow that spends from invoice addresses to merchant; allow batching multiple invoice inputs; apply platform fee if any.  
7) **Webhooks/API:** expose status callbacks for merchants (invoice paid, swap done, payout sent).  
8) **Ops & Alerts:** dashboards for stuck invoices, failed swaps, DEX health, and vault balance reconciliation.

## Testing Plan
- **Unit:** HD derivation, amount/fee math, min-ADA calc for USDA outputs, slippage guard logic, ledger balance math.  
- **Integration (local):** use Yaci/local cluster for watcher logic; mock Minswap API to validate swap builder; ensure idempotent state transitions.  
- **Integration (testnet):** on Preprod, fund invoice address via faucet; execute real ADA → test USDA (or a mock stablecoin) swaps on Minswap test env; verify USDA + min-ADA return to the same address and meet minReceive.  
- **E2E manual:** create invoice → pay from wallet → detect → auto-swap → withdraw USDA (spending from the same order address) to merchant wallet; verify all status updates and webhooks.  
- **Negative cases:** partial payment, duplicate payment, DEX down, slippage breach, insufficient liquidity, Blockfrost outage.  
- **Load:** simulate many invoices/payments to check watcher throughput and DB locking around swaps/payouts.
