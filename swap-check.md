# Swap Logic Review

## What I Looked At
- Swap engine: `payflow/lib/minswap.ts`
- Swap orchestration: `payflow/app/api/cron/process-swaps/route.ts`, `payflow/app/api/cron/check-swaps/route.ts`, `payflow/app/api/invoices/[id]/swap/route.ts`
- Address/key handling: `payflow/lib/address-generator.ts`
- Constants/config: `payflow/lib/constants.ts`
- Withdrawal path that spends the same invoice address: `payflow/app/api/invoices/[id]/withdraw/route.ts`
- Schema changes: `payflow/supabase/migrations/20251129100000_add_swap_tables.sql`

## Findings
1) **Network/token mismatch (high)** – `MINSWAP_CONFIG.aggregatorUrl` defaults to mainnet (`agg-api.minswap.org`) while `NETWORK` defaults to `preprod` and USDA policy ID is mainnet-only (`fe7c...`). On preprod this will fail to quote/build because the token/pool doesn’t exist and the aggregator base URL is wrong for testnet. Add per-network aggregator base URLs and token IDs or use a testnet stablecoin. (constants.ts:31-64, 42-53)  
2) **No output verification / min-receive persisted (med)** – We trust the aggregator-built CBOR without decoding to ensure USDA/ADA returns to the invoice address, and we don’t persist the quote’s `minReceive` for auditing or for later checks. `min_receive_usda` is inserted as `"0"` in swap_attempts, so you can’t prove slippage stayed within bounds or detect low-output swaps. (process-swaps route:154-165, swap route:137-150, minswap.ts:145-183)  
3) **Fee/min-ADA risk with flat reserve (med)** – Both manual and cron swaps reserve a fixed 2.5 ADA and swap the rest. With multiple UTXOs or higher fees (batcher + network + min-ADA for the USDA output), the built tx can fail or leave the vault without enough ADA to hold USDA. The min-ADA constant (1.5 ADA) isn’t enforced during swap; only during withdraw. Consider computing required ADA from UTXOs, batcher fee, and token output min-ADA before calling the aggregator. (process-swaps route:132-150, swap route:107-134, constants.ts:69-85)  
4) **Race potential between cron and manual swaps (med)** – `process-swaps` selects invoices with `swap_status` null/pending/failed; the manual POST `/swap` also sets `swap_status` to pending then executes. With no row-level lock or status gate (e.g., a “building” or “in-flight” guard), two invocations can try to swap the same UTXO set and one will fail/burn fee. Add an optimistic lock or mark the row before building, and also skip when any swap_attempt exists in submitted/building state. (process-swaps route:37-175, swap route:112-158)  
5) **Retry logic is partial (low)** – Failed swaps increment attempts, but there’s no backoff timer stored per invoice and `maxRetries` only counts failed attempts; a sequence of network errors could hammer the aggregator every cron run. Add a `next_retry_at` or compare `retryDelayMs` against the latest failed attempt timestamp. (process-swaps route:109-121, constants.ts:69-85)  
6) **Key custody / derivation caveat (low)** – The “system wallet” is custom-derived (not CIP-1852) and stored in `.wallet-keys.json` when `CARDANO_MNEMONIC` isn’t set. On Vercel this won’t persist, and it’s insecure to keep in the repo root. Move to a required env var in KMS/HSM and refuse to operate without it; consider proper ed25519-bip32 derivation for interoperability. (address-generator.ts:31-116)  
7) **Withdrawal fee is hard-coded (low)** – USDA withdrawals assume a flat ~0.3 ADA fee and don’t recompute after outputs/size; complex UTXO sets can make tx submission fail. Consider fee estimation via CSL min fee calculation or an Ogmios node. (withdraw/route.ts:120-220)  

## Suggested Validation Steps (not run here: network access restricted)
- Configure testnet aggregator URL + test stablecoin asset; fund a preprod invoice address; run `/api/cron/check-payments` → `/api/cron/process-swaps` → `/api/cron/check-swaps`; confirm USDA + min-ADA land back on the same address via Blockfrost UTXO query.
- Decode the aggregator-built CBOR before submission to assert all outputs (USDA + ADA change) target the invoice address and `minReceive` matches the quote.
- Force error paths: low-balance (<3 ADA), high slippage (>maxPriceImpact), aggregator offline. Confirm invoice `swap_status` transitions to failed and retries respect backoff.
- Manual POST `/api/invoices/{id}/swap` while cron is active to ensure duplicate swaps are prevented after adding a lock.
