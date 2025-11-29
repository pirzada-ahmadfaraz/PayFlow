# PayFlow Hackathon Playbook (Stripe for Cardano Payment Links)

## 1) Goal and Story
- Build a web DApp that lets SMEs generate shareable, tamper-proof payment links for ADA and USDM within 30 hours.
- Judges’ hook: dynamic social previews ("Invoice for 50 USDM to ACME"), signed invoices (no DB), on-chain receipts, and instant notifications.
- Merchant value: no custodial risk, no database to run, stablecoin-first for predictable settlement, and drop-in links/QRs for WhatsApp/IG/email.

## 2) Differentiators (why this wins)
- **Stateless signed invoices**: URL carries all data; HMAC signature prevents customer tampering.
- **Dynamic OG receipts**: @vercel/og renders invoice previews that pop on social.
- **Stablecoin-first**: lead with USDM; show live ADA/USD conversion for clarity.
- **Receipts and notifications**: on-chain metadata + optional receipt NFT/PDF + Telegram/email/webhook to merchant.
- **Mobile-first**: single-column, big CTAs, no heavy modals; judges likely test on phones.

## 3) Architecture Overview
- **Frontend**: Next.js (app or pages) with MeshJS for wallet discovery and tx building.
- **Routes**:
  - `/create`: merchant form (item, amount, asset, memo, fee optional).
  - `/pay/[q]`: decodes and validates invoice, renders payment page, builds/sends tx, shows receipt.
- **Stateless invoice encoding**:
  - Payload (minimal keys): `{r, a, c, m, exp, nonce, fee}` = recipient, amount (string), currency (policy ID or `ADA`), memo/order, expiry timestamp, random nonce, platform fee pct (e.g., 0.01).
  - `q = base64url(JSON.stringify(payload))`.
  - `s = HMAC_SHA256(secret, q)` (8-12 byte base64url substring to keep URL short).
  - URL: `https://payflow.app/pay?q=...&s=...`.
- **Validation**: recompute HMAC; check expiry; reject mutated amounts/assets.
- **OG image**: edge function with @vercel/og to render item, amount, merchant label, and logo.
- **Optional tiny backend**: serverless signer (`/api/sign-invoice`) and notifier (`/api/notify`) to keep secrets off client while staying "no DB".

## 4) Transaction Builder Logic (MeshJS / CIP-30)
1) Parse and validate `q` + `s`; fail fast with clear UI if invalid/expired.
2) Fetch wallet UTXOs; ensure balance for asset + min-ADA.
3) Amount handling:
   - ADA: convert display ADA -> lovelace.
   - USDM/native: honor decimals; calculate min-ADA for multi-asset output.
4) Fee split:
   - `platformFee = total * feePct`; `merchantAmount = total - platformFee`.
   - Support per-invoice override; default 1% if absent.
5) Outputs:
   - To merchant: asset + required ADA if native.
   - To platform: fee in same asset; include ADA if needed for min-ADA.
   - Change back to payer.
6) Metadata: set key 674 with `{order: memo, nonce, ts}` for proof.
7) Build/sign/submit; show tx hash and link to Cardanoscan (preprod).
8) Poll status until confirmed; then trigger receipt render and notification.

### Min-ADA Handling (crucial)
- Use the Cardano multi-asset min-ADA formula (or Mesh helper) to compute required ADA for outputs containing USDM/native assets.
- Add min-ADA to both merchant and fee outputs if they carry tokens; ensure change output also meets min-ADA.
- Clear UI: "You will also send X ADA to satisfy protocol minimum."

### UTXO Selection
- Prefer largest-first or balanced selection to reduce dust; reject underfunded states with actionable errors.
- Ensure change >= min-ADA or fold change into outputs when tiny (avoid burning user funds by surprise).

## 5) Security and Integrity
- HMAC on invoice payload prevents price/asset tampering. Secret lives in serverless env; no DB required.
- Include `exp` and `nonce` to reduce replay; show "expired" state in UI.
- Validate amounts/asset IDs strictly; reject unknown policies unless allowed.
- Do not trust client-side fee; recompute fee server-side or re-derive in browser from signed payload only.
- Graceful failure states; never craft partial tx on invalid invoices.

## 6) Merchant Integration Modes
- **No-code**: merchant uses `/create`, copies link/QR, pastes in chat, email, or bio.
- **Low-code snippet**: POST to `/api/sign-invoice` with JSON invoice -> receive `{q, s, url}`; embed in their site button ("Pay with Cardano").
- **E-commerce button**: simple HTML/JS that opens hosted `/pay` with signed params; optional webhook callback for confirmation.
- **Receipts**: show tx hash + metadata; optional PDF/NFT receipt for accounting.

## 7) Execution Plan (30h)
- 0–3h: Scaffold `create-mesh-app`; configure Blockfrost preprod + Yaci devnet; add `/create` and `/pay/[q]`.
- 3–7h: Implement encoding/HMAC signing + validation; add `exp`, `nonce`, `fee`; basic form/UI.
- 7–14h: Tx builder with multi-asset, decimals, min-ADA, fee split, metadata, and robust error messages.
- 14–18h: Dynamic OG image; QR + copy-to-clipboard; mobile-first styling.
- 18–22h: Notifications (Telegram/email/webhook) on confirmation; optional receipt PDF/NFT.
- 22–26h: Polish UI/UX; wallet compatibility (Nami/Eternl/Flint); test on preprod and Yaci; gather tx hashes.
- 26–30h: Record scripted demo (no live risk): create -> share -> pay -> confirm -> show metadata/receipt.

## 8) Demo Script (judge-focused)
- Start on `/create`: enter item/amount/USDM; click "Generate" -> copy link.
- Paste link: show OG preview in chat; open `/pay/...`.
- Connect wallet, pay; display fee split; submit; show tx hash + Cardanoscan with metadata.
- Show receipt (NFT or PDF) and Telegram/email notification to merchant.
- Close with "no backend DB, signed invoices, stablecoin-first".

## 9) Risks and Mitigations
- USDM availability on preprod: pre-verify faucet/mint; have fallback mock USDM policy and be transparent.
- Wallet variance: test main wallets; handle missing APIs gracefully.
- Network latency: use Yaci for backup demo; pre-record success flow.
- URL length: keep payload minimal; base64url; short keys.
- Min-ADA errors: test token flows specifically; display min-ADA breakdown to users.

## 10) Stretch Goals (if time allows)
- Hosted merchant portal showing paid/unpaid by scanning chain for known nonces.
- Multi-asset basket invoices (cart) with clear line items.
- Discount codes encoded/signed in payload.
- Swap helper: if user has ADA only, auto-quote ADA->USDM via aggregator (demo-only, caution on time).

## 11) Testing and Validation Checklist
- Decode/validate: altered amount/asset fails; expired invoice fails.
- ADA payment success; USDM payment success; insufficient funds error clarity.
- Min-ADA correctness for merchant, fee, and change outputs.
- Metadata visible on Cardanoscan with memo/order id.
- OG image renders correct amount/merchant on social preview.
- Notifications fire on confirmation (mock if needed during demo).

## 12) Next Steps to Implement
- Build `/api/sign-invoice` with HMAC (or inline edge secret) and wire `/create`.
- Implement `/pay/[q]` decode + validation + UI + MeshJS tx builder with min-ADA and fee split.
- Add @vercel/og receipt preview, QR + copy.
- Wire notifier stub and record the scripted demo with real tx hashes on preprod.
