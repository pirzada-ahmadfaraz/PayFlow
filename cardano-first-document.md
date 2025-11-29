# PayFlow – Cardano Payments Link (Hackathon Track 1: General DApp)

This document is meant for the team/presentation deck: problem, solution, how it works, Cardano specifics, infra (Blockfrost/Supabase), demo script, and talking points to impress judges.

## 1) Problem (SME payments on Cardano)
- SMEs and solo merchants struggle to accept crypto: wallets are confusing, accounting is hard, and there’s no “Stripe-like” payment link experience.
- They want stable settlement (USDM/ADA), auditability, and a simple “share a link, get paid” flow without running infra.
- Most crypto checkout flows need backends/databases; small merchants can’t operate them.

## 2) Solution Overview
- “Stripe for Cardano” payment links: merchant generates a link/QR, customer pays with Cardano wallet, funds land in merchant-controlled UTXO; merchant withdraws to their own wallet.
- Stateless invoices: invoice data is encoded + signed; no DB required to validate the payment request.
- Cardano-first UX: on-chain metadata, UTXO-based accounting, and min-ADA handling for native tokens.
- Mobile-first landing page + dynamic OG cards so shared links preview as “Invoice for X ADA/USDM to ACME”.

## 3) Architecture (Stateless Frontend + Thin APIs)
- Frontend: Next.js + MeshJS for wallet detection/tx building; React UI.
- Storage: Supabase (profiles/invoices/payments/withdrawals) for multi-session UX; but payment validation can be stateless from chain.
- Cardano Infra: Blockfrost (preprod) for address UTXOs/txs, tx submit, and explorer links.
- Address derivation: HD wallet (CIP-1852-like) per invoice; unique payment address per invoice.
- Payment detection: Blockfrost address txs + tx UTXOs to sum outputs to the invoice address. Filter by invoice `created_at` to avoid historic funds being counted.
- Withdrawal: server builds/sends ADA-only tx from invoice address to merchant destination, using CSL + blake2b-256 hash. Fee ~0.3 ADA deducted.

## 4) Data Flows
### Invoice creation
1) Merchant enters item/amount/currency/memo.
2) App gets next invoice number (per user), creates invoice row (status `pending`).
3) Generates unique address (HD derivation) and stores in `invoice_addresses`.
4) Returns link and QR for sharing; optional email via Resend.

### Payment detection (customer pays)
1) Customer sends ADA/USDM to invoice address via wallet.
2) Poll `/api/pay/[id]/status`: 
   - Fetch invoice, address, created_at.
   - Query Blockfrost `addresses/{addr}/transactions` (recent) and `txs/{hash}/utxos`.
   - Sum outputs to invoice address, filtered to txs after invoice creation time.
   - If `received >= amount`: status `paid`; if > amount: `overpaid`; if >0 but <amount: `partial`.
   - Record payment row (tx_hash, amount, status=confirmed, confirmations=1).

### Cron backstop
- `/api/cron/check-payments` re-checks pending invoices the same way (with created_at filter).

### Withdrawal
1) Withdraw page lists only invoices whose on-chain balance > 0.5 ADA (UTXOs at invoice address).
2) Merchant selects invoices + destination address, clicks Withdraw.
3) Server fetches UTXOs, builds simple ADA tx (inputs: invoice UTXOs, output: destination minus fee), hashes with blake2b-256, signs with derived key, submits via Blockfrost.
4) Records withdrawal row (status `completed`, tx_hash). UI shows clean explorer link (quotes stripped).
5) After withdrawal, invoice disappears from selection (balance zero).

## 5) Cardano-Specific Handling
- UTXO accounting: per-invoice address UTXOs fetched via Blockfrost; balances computed in lovelace → ADA.
- Min-ADA: enforced in tx builder for native assets (not yet shown in demo, but logic placeholder exists).
- Metadata: order-id/memo slot ready in tx builder (674 key) for audit trail.
- Hashing/signing: CSL v15 + `@noble/hashes` blake2b-256 for tx body hash; `make_vkey_witness` for signatures.
- Network: `NEXT_PUBLIC_NETWORK=preprod`; Blockfrost base URL switches on network; explorer links to Cardanoscan preprod.
- Address derivation: deterministic from merchant user_id + invoice_number to ensure recoverability; one invoice → one address.

## 6) What to Demo (Script)
- Create invoice (100 ADA): show generated address/QR + OG preview.
- Pay from wallet: submit tx; status page updates to `paid` after poll (post-created_at filter).
- Dashboard: invoice shows payment (tx hash, confirmations=1).
- Withdrawals: select the paid invoice, withdraw to merchant wallet; show tx hash on Cardanoscan; invoice disappears from selectable list.
- Show Supabase rows (optional) proving no custodial funds; each invoice address is unique.

## 7) Why it fits Track 1 (General)
- Strengthens Cardano adoption for SMEs: no backend ops required; shareable links lower friction.
- Wallet as daily hub: merchants can accept, track, and withdraw in a single UI.
- Stablecoin-ready: USDM path planned; ADA demo ready.
- Extensible: swap helper, receipt NFTs, webhooks, dynamic OG receipts, mobile-first.

## 8) Blockfrost Usage (explicit for judges)
- `addresses/{addr}/transactions` to list recent txs.
- `txs/{hash}/utxos` to sum outputs to the invoice address (amount detection).
- `addresses/{addr}/utxos` for on-chain balance in withdrawals.
- `tx/submit` for submitting signed withdrawal txs.
- `blocks/latest` for TTL calculation.

## 9) Components & Files (for teammates)
- Payment detection logic: `lib/blockfrost.ts`, `/app/api/pay/[id]/status`, `/app/api/cron/check-payments`.
- Withdrawals: `/app/dashboard/withdrawals/page.tsx`, `/app/api/invoices/[id]/withdraw`.
- Address derivation: `lib/address-generator.ts`.
- Invoice CRUD: `/app/api/invoices` + `/app/api/invoices/[id]/address`.
- UI badges: `components/ui/StatusBadge.tsx` (supports completed/confirmed).
- Config: `.env.local` (Blockfrost key, network, platform addr, Supabase keys).

## 10) Risk Mitigations / Talking Points
- False positives fixed: now filter txs by invoice creation time and sum only outputs to the invoice address.
- RLS on Supabase: per-user data isolation.
- No custodial keys exposed: HD derivation from server secret/mnemonic; per-invoice keys recoverable.
- Pre-record demo backup in case of network latency.

## 11) Stretch / Future
- USDM native flow with min-ADA enforcement per output.
- Receipt NFT/PDF with tx metadata.
- Webhooks/Telegram/email on payment/withdrawal.
- Simple swap helper ADA→USDM if payer lacks the stablecoin.

## 12) Quick Metrics to Mention
- Time-to-first-invoice: < 1 minute (no backend setup).
- Payment confirmation latency: Blockfrost poll (~1–2s) + 1 confirmation.
- Withdrawal fee: ~0.3 ADA flat (demo).

Use this as the skeleton for the PPT: Problem → Solution → Architecture → Cardano/Blockfrost usage → Demo flow → Adoption impact → Risks mitigated → Next steps.
