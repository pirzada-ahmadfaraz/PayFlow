# Stablecoin Integration Plan: ADA → USDA via MinSwap

## Executive Summary

This document provides a comprehensive implementation plan for integrating automatic ADA-to-USDA stablecoin conversion into PayFlow. When a customer pays an invoice with ADA, the system will automatically swap it to USDA via MinSwap DEX and hold it in the same invoice address until the merchant withdraws.

---

## 1. Current System Analysis

### What Already Exists in PayFlow

| Component | Status | Location |
|-----------|--------|----------|
| HD Wallet Derivation (CIP-1852) | ✅ Ready | `/lib/address-generator.ts` |
| Per-Invoice Unique Addresses | ✅ Ready | `/app/api/invoices/[id]/address/` |
| Payment Detection (Blockfrost) | ✅ Ready | `/app/api/cron/check-payments/` |
| ADA Withdrawal | ✅ Ready | `/app/api/invoices/[id]/withdraw/` |
| USDM Asset Definition | ⚠️ Exists (wrong token) | `/lib/constants.ts` |
| Swap Engine | ❌ Missing | Needs implementation |
| Multi-Asset Withdrawal | ❌ Missing | Needs enhancement |

### Key Files Reference

```
payflow/
├── lib/
│   ├── address-generator.ts    # HD derivation - reuse for signing
│   ├── blockfrost.ts           # Chain queries - extend for tokens
│   ├── transaction.ts          # TX building - enhance for swaps
│   ├── constants.ts            # Update USDA policy ID
│   └── minswap.ts              # NEW: Swap engine
├── app/api/
│   ├── invoices/[id]/
│   │   ├── withdraw/route.ts   # Enhance for USDA
│   │   └── swap/route.ts       # NEW: Manual swap trigger
│   └── cron/
│       ├── check-payments/     # Trigger swap after detection
│       └── check-swaps/        # NEW: Monitor swap status
└── supabase/migrations/        # Add swap tables
```

---

## 2. Token Configuration

### USDA (Anzens Stablecoin) - Mainnet

```typescript
USDA: {
  symbol: "USDA",
  name: "USD Stablecoin (Anzens)",
  decimals: 6,
  policyId: "fe7c786ab321f41c654ef6c1af7b3250a613c24e4213e0425a7ae456",
  assetName: "55534441",  // "USDA" in hex
  unit: "fe7c786ab321f41c654ef6c1af7b3250a613c24e4213e0425a7ae45655534441"
}
```

### USDM (Mehen) - Already Defined

```typescript
USDM: {
  symbol: "USDM",
  name: "USD (Mehen)",
  decimals: 6,
  policyId: "c48cbb3d5e57ed56e276bc45f99ab39abe94e6cd7ac39fb402da47ad",
  assetName: "5553444d",  // "USDM" in hex (CIP-68)
  unit: "c48cbb3d5e57ed56e276bc45f99ab39abe94e6cd7ac39fb402da47ad5553444d"
}
```

### For Preprod Testnet

Minswap testnet uses different pools. You may need to use a mock stablecoin or check MinSwap's testnet token list for available pairs.

---

## 3. End-to-End Flow

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           INVOICE CREATION                               │
├─────────────────────────────────────────────────────────────────────────┤
│  1. Merchant creates invoice (amount in USD, payout_asset = USDA)       │
│  2. System converts USD → ADA using current rate                        │
│  3. Unique payment address generated (HD derivation)                    │
│  4. Invoice stored with: amount_ada, target_usda, payout_asset          │
│  5. Customer sees: QR code, ADA amount, estimated USDA they'll receive  │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                           CUSTOMER PAYMENT                               │
├─────────────────────────────────────────────────────────────────────────┤
│  6. Customer sends ADA to the invoice address                           │
│  7. Payment Watcher detects UTXO via Blockfrost polling                 │
│  8. Wait for N confirmations (default: 3 blocks)                        │
│  9. Invoice status: pending → detected → confirmed                      │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                           AUTOMATIC SWAP                                 │
├─────────────────────────────────────────────────────────────────────────┤
│  10. Swap Engine activates for invoice with payout_asset = USDA         │
│  11. Get quote from MinSwap Aggregator API                              │
│  12. Validate slippage < 1% and liquidity sufficient                    │
│  13. Build swap transaction:                                            │
│      • Input: ADA UTXO from invoice address                             │
│      • Output 1: USDA to SAME invoice address                           │
│      • Output 2: Min-ADA (1.5 ADA) to SAME invoice address              │
│      • Output 3: Platform fee (optional, to platform address)           │
│  14. Sign with invoice's derived private key                            │
│  15. Submit via MinSwap Aggregator or Blockfrost                        │
│  16. Invoice status: confirmed → swapping → swapped                     │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                           MERCHANT WITHDRAWAL                            │
├─────────────────────────────────────────────────────────────────────────┤
│  17. Invoice address now holds: USDA + ~1.5 ADA (min-ADA)              │
│  18. Merchant requests withdrawal to their USDA wallet                  │
│  19. Build withdrawal TX:                                               │
│      • Input: USDA + ADA UTXOs from invoice address                     │
│      • Output: USDA + min-ADA to merchant's address                     │
│  20. Sign and submit                                                    │
│  21. Invoice status: swapped → settled                                  │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 4. MinSwap Integration

### Option A: MinSwap Aggregator API (Recommended)

The Aggregator API handles routing, multi-hop swaps, and optimal pricing.

**Base URL:** `https://agg-api.minswap.org/aggregator`

#### API Flow

```typescript
// Step 1: Get Quote
POST /estimate
{
  "amount": "10000000",        // 10 ADA in lovelace
  "token_in": "lovelace",      // ADA
  "token_out": "fe7c786ab321f41c654ef6c1af7b3250a613c24e4213e0425a7ae45655534441", // USDA
  "slippage": 0.5,             // 0.5% max slippage
  "amount_in_decimal": false
}

// Response includes: estimated output, fees, price impact, routing path

// Step 2: Build Transaction
POST /build-tx
{
  "sender": "addr1...",        // Invoice address (we control keys)
  "min_amount_out": "9850000", // Minimum USDA to receive (from estimate)
  "estimate": { /* response from /estimate */ }
}

// Response: CBOR-encoded unsigned transaction

// Step 3: Sign & Submit
POST /finalize-and-submit-tx
{
  "cbor": "<unsigned_tx_cbor>",
  "witness_set": "<signed_witness_hex>"
}

// Response: Transaction ID
```

### Option B: MinSwap SDK (More Control)

For direct pool interaction without the aggregator.

```bash
npm install @minswap/sdk
```

```typescript
import { BlockfrostAdapter, DexV2, OrderV2, DexV2Calculation, Asset } from '@minswap/sdk';
import { BlockFrostAPI } from '@blockfrost/blockfrost-js';

// Initialize adapter
const blockfrostApi = new BlockFrostAPI({
  projectId: process.env.BLOCKFROST_API_KEY,
  network: "mainnet"
});
const adapter = new BlockfrostAdapter(NetworkId.MAINNET, blockfrostApi);

// Get pool and calculate output
const USDA = Asset.fromString("fe7c786ab321f41c654ef6c1af7b3250a613c24e4213e0425a7ae45655534441");
const pool = await adapter.getV2PoolByPair(ADA, USDA);

const amountOut = DexV2Calculation.calculateAmountOut({
  reserveIn: pool.reserveA,
  reserveOut: pool.reserveB,
  amountIn: swapAmountLovelace,
  tradingFeeNumerator: pool.feeA[0],
});

// Apply slippage protection
const minAmountOut = calculateAmountWithSlippageTolerance({
  slippageTolerancePercent: 0.5,
  amount: amountOut,
  type: "down",
});

// Build and submit swap
const dex = new DexV2(lucid, adapter);
const txComplete = await dex.createBulkOrdersTx({
  sender: invoiceAddress,
  availableUtxos: utxos,
  orderOptions: [{
    type: OrderV2.StepType.SWAP_EXACT_IN,
    amountIn: swapAmountLovelace,
    assetIn: ADA,
    direction: OrderV2.Direction.A_TO_B,
    minimumAmountOut: minAmountOut,
    lpAsset: pool.lpAsset,
    isLimitOrder: false,
    killOnFailed: false,
  }],
});

const signedTx = await txComplete.signWithPrivateKey(invoicePrivateKey).commit();
const txId = await signedTx.submit();
```

### Fee Structure

| Fee Type | Amount | Recipient |
|----------|--------|-----------|
| LP Fee | 0.25% | Liquidity Providers |
| Protocol Fee | 0.05% | MinSwap DAO |
| Batcher Fee | 2 ADA (fixed) | Batchers (reduced with MIN tokens) |
| Network Fee | ~0.2-0.5 ADA | Validators |

---

## 5. Database Schema Changes

### New Tables

```sql
-- Track swap attempts
CREATE TABLE swap_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID REFERENCES invoices(id) NOT NULL,

  -- Source payment
  payment_tx_hash TEXT NOT NULL,
  amount_ada_lovelace TEXT NOT NULL,

  -- Quote info
  estimated_usda TEXT NOT NULL,
  min_receive_usda TEXT NOT NULL,
  slippage_percent NUMERIC(5,2) NOT NULL,
  quote_timestamp TIMESTAMPTZ NOT NULL,

  -- Swap result
  swap_tx_hash TEXT,
  actual_usda_received TEXT,

  -- Status tracking
  status TEXT NOT NULL DEFAULT 'pending',
  -- pending | quoted | building | submitted | confirmed | failed
  error_reason TEXT,
  retry_count INTEGER DEFAULT 0,

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for cron job queries
CREATE INDEX idx_swap_attempts_status ON swap_attempts(status, created_at);
CREATE INDEX idx_swap_attempts_invoice ON swap_attempts(invoice_id);

-- Track final balances per invoice
CREATE TABLE invoice_balances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID REFERENCES invoices(id) UNIQUE NOT NULL,

  ada_balance TEXT DEFAULT '0',      -- Lovelace
  usda_balance TEXT DEFAULT '0',     -- USDA smallest unit

  last_checked_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### Modify Existing Tables

```sql
-- Add to invoices table
ALTER TABLE invoices ADD COLUMN payout_asset TEXT DEFAULT 'ADA'; -- ADA | USDA
ALTER TABLE invoices ADD COLUMN swap_status TEXT; -- null | pending | completed | failed
ALTER TABLE invoices ADD COLUMN target_usda_amount TEXT; -- Expected USDA at creation

-- Add to withdrawals table
ALTER TABLE withdrawals ADD COLUMN asset_type TEXT DEFAULT 'ADA'; -- ADA | USDA
```

---

## 6. New API Endpoints

### GET `/api/invoices/[id]/quote`

Get real-time ADA → USDA quote for an invoice.

```typescript
// Response
{
  "invoice_id": "uuid",
  "ada_amount": "10000000",        // lovelace
  "estimated_usda": "9850000",     // 9.85 USDA
  "min_receive_usda": "9800000",   // with 0.5% slippage
  "slippage_percent": 0.5,
  "price_impact": 0.02,            // 0.02%
  "fees": {
    "lp_fee_ada": "25000",
    "batcher_fee_ada": "2000000"
  },
  "quote_valid_until": "2024-01-15T10:05:00Z"
}
```

### POST `/api/invoices/[id]/swap`

Manually trigger or retry a swap (admin/debug use).

```typescript
// Request
{
  "force": false,  // Override status checks
  "max_slippage": 1.0
}

// Response
{
  "swap_attempt_id": "uuid",
  "status": "submitted",
  "swap_tx_hash": "abc123..."
}
```

### GET `/api/cron/process-swaps`

Cron endpoint to process pending swaps.

```typescript
// Called every 1-2 minutes
// 1. Find invoices with status = 'confirmed' and payout_asset = 'USDA'
// 2. For each, trigger swap engine
// 3. Update statuses
```

### GET `/api/cron/check-swap-status`

Cron endpoint to verify swap completion.

```typescript
// Called every 1-2 minutes
// 1. Find swap_attempts with status = 'submitted'
// 2. Check blockchain for confirmation
// 3. Update USDA balance in invoice_balances
// 4. Update invoice.swap_status
```

---

## 7. Swap Engine Module

### `/lib/minswap.ts`

```typescript
import { BlockFrostAPI } from '@blockfrost/blockfrost-js';

const MINSWAP_AGGREGATOR_URL = 'https://agg-api.minswap.org/aggregator';

interface SwapQuote {
  estimatedOutput: string;
  minReceive: string;
  priceImpact: number;
  fees: {
    lpFee: string;
    batcherFee: string;
  };
  route: any; // Full routing info from aggregator
}

interface SwapResult {
  success: boolean;
  txHash?: string;
  error?: string;
}

export class MinswapSwapEngine {
  private blockfrost: BlockFrostAPI;
  private network: 'mainnet' | 'preprod';

  constructor(blockfrost: BlockFrostAPI, network: 'mainnet' | 'preprod') {
    this.blockfrost = blockfrost;
    this.network = network;
  }

  /**
   * Get quote for ADA → USDA swap
   */
  async getQuote(amountLovelace: string, slippagePercent: number = 0.5): Promise<SwapQuote> {
    const response = await fetch(`${MINSWAP_AGGREGATOR_URL}/estimate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: amountLovelace,
        token_in: 'lovelace',
        token_out: ASSETS.USDA.unit,
        slippage: slippagePercent,
        amount_in_decimal: false,
      }),
    });

    if (!response.ok) {
      throw new Error(`MinSwap quote failed: ${response.statusText}`);
    }

    const data = await response.json();
    return this.parseQuoteResponse(data, slippagePercent);
  }

  /**
   * Execute swap from invoice address
   */
  async executeSwap(
    invoiceAddress: string,
    privateKey: string,
    quote: SwapQuote
  ): Promise<SwapResult> {
    try {
      // 1. Build unsigned transaction
      const buildResponse = await fetch(`${MINSWAP_AGGREGATOR_URL}/build-tx`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender: invoiceAddress,
          min_amount_out: quote.minReceive,
          estimate: quote.route,
        }),
      });

      if (!buildResponse.ok) {
        throw new Error(`Build TX failed: ${await buildResponse.text()}`);
      }

      const { cbor: unsignedTxCbor } = await buildResponse.json();

      // 2. Sign transaction with invoice's private key
      const witnessSet = await this.signTransaction(unsignedTxCbor, privateKey);

      // 3. Submit signed transaction
      const submitResponse = await fetch(`${MINSWAP_AGGREGATOR_URL}/finalize-and-submit-tx`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cbor: unsignedTxCbor,
          witness_set: witnessSet,
        }),
      });

      if (!submitResponse.ok) {
        throw new Error(`Submit TX failed: ${await submitResponse.text()}`);
      }

      const { tx_hash } = await submitResponse.json();
      return { success: true, txHash: tx_hash };

    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Validate swap conditions before execution
   */
  validateSwapConditions(quote: SwapQuote, maxSlippage: number = 1.0): boolean {
    // Reject if price impact too high
    if (quote.priceImpact > 5) {
      throw new Error(`Price impact too high: ${quote.priceImpact}%`);
    }

    // Reject if effective slippage exceeds maximum
    // Additional validation as needed

    return true;
  }

  private async signTransaction(unsignedCbor: string, privateKey: string): Promise<string> {
    // Use cardano-serialization-lib to:
    // 1. Deserialize unsigned transaction
    // 2. Create witness using private key
    // 3. Return hex-encoded witness set
    // Implementation depends on cardano-serialization-lib version
  }

  private parseQuoteResponse(data: any, slippage: number): SwapQuote {
    // Parse aggregator response into our format
  }
}
```

---

## 8. Enhanced Withdrawal for USDA

### `/app/api/invoices/[id]/withdraw/route.ts`

Update to handle both ADA and USDA withdrawals:

```typescript
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const { destinationAddress, assetType = 'ADA' } = await request.json();

  // Get invoice and verify ownership
  const invoice = await getInvoice(params.id);

  // Get UTXOs from invoice address
  const utxos = await blockfrost.getAddressUtxos(invoice.address);

  if (assetType === 'USDA') {
    // Find USDA UTXOs
    const usdaUtxos = utxos.filter(utxo =>
      utxo.amount.some(a => a.unit === ASSETS.USDA.unit)
    );

    if (usdaUtxos.length === 0) {
      throw new Error('No USDA balance available');
    }

    // Calculate USDA amount to send
    const totalUsda = calculateUsdaBalance(usdaUtxos);

    // Build transaction with USDA + min-ADA output
    const tx = await buildUsdaWithdrawalTx({
      inputs: usdaUtxos,
      destination: destinationAddress,
      usdaAmount: totalUsda,
      minAda: '1500000', // 1.5 ADA for token output
    });

    // Sign with invoice's derived key
    const privateKey = derivePrivateKey(invoice.derivation_index);
    const signedTx = signTransaction(tx, privateKey);

    // Submit
    const txHash = await blockfrost.submitTransaction(signedTx);

    // Record withdrawal
    await createWithdrawal({
      invoice_id: params.id,
      destination_address: destinationAddress,
      amount: totalUsda,
      asset_type: 'USDA',
      tx_hash: txHash,
      status: 'completed'
    });

    return Response.json({ success: true, txHash });
  }

  // ... existing ADA withdrawal logic
}
```

---

## 9. Frontend Changes

### Invoice Creation

Add option to select payout asset:

```tsx
// components/CreateInvoiceForm.tsx
<Select
  label="Payout Asset"
  value={payoutAsset}
  onChange={setPayoutAsset}
  options={[
    { value: 'ADA', label: 'ADA (Native)' },
    { value: 'USDA', label: 'USDA (Stablecoin)' },
  ]}
/>

{payoutAsset === 'USDA' && (
  <InfoBox>
    Payment will be automatically converted to USDA via MinSwap.
    Estimated conversion: {estimatedUsda} USDA (after fees)
  </InfoBox>
)}
```

### Payment Page

Show quote information to customer:

```tsx
// app/pay/[id]/page.tsx
{invoice.payout_asset === 'USDA' && (
  <div className="quote-info">
    <p>Pay: {adaAmount} ADA</p>
    <p>Merchant receives: ~{estimatedUsda} USDA</p>
    <p className="text-sm text-gray-500">
      Rate refreshes every 30 seconds
    </p>
  </div>
)}
```

### Invoice Status Display

Add swap status indicator:

```tsx
// components/InvoiceStatus.tsx
const statusSteps = [
  { key: 'pending', label: 'Awaiting Payment' },
  { key: 'detected', label: 'Payment Detected' },
  { key: 'confirmed', label: 'Payment Confirmed' },
  ...(invoice.payout_asset === 'USDA' ? [
    { key: 'swapping', label: 'Converting to USDA...' },
    { key: 'swapped', label: 'USDA Ready' },
  ] : []),
  { key: 'settled', label: 'Settled' },
];
```

### Withdrawal Page

Filter by asset type:

```tsx
// app/dashboard/withdrawals/page.tsx
<Tabs>
  <Tab label="ADA Balance">
    {/* Show invoices with ADA available */}
  </Tab>
  <Tab label="USDA Balance">
    {/* Show invoices with USDA available */}
  </Tab>
</Tabs>
```

---

## 10. Error Handling & Edge Cases

### Swap Failures

| Scenario | Handling |
|----------|----------|
| Slippage exceeded | Abort swap, keep ADA, retry after 5 mins |
| Insufficient liquidity | Alert admin, wait for pool rebalance |
| MinSwap API down | Circuit breaker, retry with exponential backoff |
| Transaction fails | Log error, mark swap as failed, allow manual retry |
| Partial fill | Not applicable (MinSwap uses batching) |

### Partial/Under Payments

```typescript
if (paymentAmount < invoiceAmount * 0.95) {
  // Less than 95% - wait for more or handle as partial
  invoice.status = 'partial';
  // Do NOT trigger swap yet
} else if (paymentAmount < invoiceAmount) {
  // 95-100% - accept with warning
  triggerSwap();
} else {
  // Full or overpayment - proceed
  triggerSwap();
}
```

### Min-ADA Requirements

When holding USDA in an address, you must include ~1.5 ADA for the UTXO:

```typescript
const MIN_ADA_FOR_TOKEN = 1_500_000n; // 1.5 ADA in lovelace

function calculateMinAda(tokenBundle: TokenBundle): bigint {
  // Cardano requires min-ADA based on output size
  // Rough formula: 1 ADA + 0.3 ADA per unique policy
  const policies = new Set(tokenBundle.map(t => t.policyId));
  return 1_000_000n + (300_000n * BigInt(policies.size));
}
```

---

## 11. Security Considerations

### Private Key Management

- Never store private keys in DB - only derivation paths
- Derive keys on-demand from master seed in HSM/KMS
- Use separate KMS keys for mainnet vs testnet

### Concurrency Control

```typescript
// Use database row-level locking
await supabase.rpc('lock_invoice_for_swap', { invoice_id });

// Or use advisory locks
SELECT pg_advisory_xact_lock(hashtext(invoice_id::text));
```

### Slippage Protection

- Default: 0.5% slippage tolerance
- Maximum: 1% (configurable per merchant)
- Reject swaps with >5% price impact
- Log all slippage breaches for monitoring

### Rate Limiting

- Max 1 swap attempt per invoice per minute
- Circuit breaker if >50% of swaps fail in 5 minutes
- Alert on unusual activity

---

## 12. Configuration

### Environment Variables

```bash
# MinSwap
MINSWAP_AGGREGATOR_URL=https://agg-api.minswap.org/aggregator
MINSWAP_NETWORK=mainnet  # or preprod

# Swap settings
SWAP_DEFAULT_SLIPPAGE=0.5
SWAP_MAX_SLIPPAGE=1.0
SWAP_MAX_RETRIES=3
SWAP_RETRY_DELAY_MS=300000  # 5 minutes

# USDA
USDA_POLICY_ID=fe7c786ab321f41c654ef6c1af7b3250a613c24e4213e0425a7ae456
USDA_ASSET_NAME=55534441

# Feature flags
ENABLE_USDA_SWAPS=true
ENABLE_AUTO_SWAP=true
```

### `/lib/constants.ts` Update

```typescript
export const ASSETS = {
  ADA: {
    symbol: 'ADA',
    decimals: 6,
    unit: 'lovelace',
    policyId: null,
  },
  USDA: {
    symbol: 'USDA',
    name: 'USD Stablecoin (Anzens)',
    decimals: 6,
    policyId: 'fe7c786ab321f41c654ef6c1af7b3250a613c24e4213e0425a7ae456',
    assetName: '55534441',
    unit: 'fe7c786ab321f41c654ef6c1af7b3250a613c24e4213e0425a7ae45655534441',
  },
  USDM: {
    symbol: 'USDM',
    name: 'USD (Mehen)',
    decimals: 6,
    policyId: 'c48cbb3d5e57ed56e276bc45f99ab39abe94e6cd7ac39fb402da47ad',
    assetName: '0014df105553444d', // CIP-68 format
    unit: 'c48cbb3d5e57ed56e276bc45f99ab39abe94e6cd7ac39fb402da47ad0014df105553444d',
  },
};

export const SWAP_CONFIG = {
  defaultSlippage: 0.5,
  maxSlippage: 1.0,
  maxRetries: 3,
  retryDelayMs: 300000,
  minLiquidity: 100000_000000, // 100k USDA
};
```

---

## 13. Implementation Steps

### Phase 1: Foundation (Week 1)
1. Update `/lib/constants.ts` with correct USDA policy ID
2. Create database migrations for `swap_attempts` and `invoice_balances`
3. Add `payout_asset` and `swap_status` columns to invoices
4. Implement basic MinSwap quote fetching

### Phase 2: Swap Engine (Week 2)
5. Implement `/lib/minswap.ts` swap engine
6. Create `/api/invoices/[id]/quote` endpoint
7. Create `/api/invoices/[id]/swap` endpoint (manual trigger)
8. Update payment watcher to trigger swaps

### Phase 3: Automation (Week 3)
9. Implement `/api/cron/process-swaps` cron job
10. Implement `/api/cron/check-swap-status` cron job
11. Add swap status tracking and retries
12. Implement concurrency controls

### Phase 4: Withdrawals (Week 4)
13. Enhance withdrawal endpoint for USDA
14. Add balance checking for multi-asset UTXOs
15. Update frontend withdrawal UI

### Phase 5: Frontend & Polish (Week 5)
16. Add payout asset selection in invoice creation
17. Show swap status in invoice details
18. Add quote display on payment page
19. Dashboard updates for USDA balances

### Phase 6: Testing & Launch
20. Unit tests for swap calculations
21. Integration tests on Preprod
22. E2E testing with real MinSwap swaps
23. Mainnet deployment with feature flag
24. Gradual rollout

---

## 14. Testing Plan

### Unit Tests

```typescript
describe('MinswapSwapEngine', () => {
  it('should calculate correct minimum output with slippage');
  it('should reject quotes with high price impact');
  it('should handle API errors gracefully');
});

describe('USDA Withdrawal', () => {
  it('should include min-ADA with token output');
  it('should correctly sum multi-UTXO balances');
});
```

### Integration Tests (Preprod)

1. Create invoice with `payout_asset: USDA`
2. Send ADA from test wallet to invoice address
3. Verify payment detection triggers swap
4. Verify USDA + min-ADA appears at same address
5. Withdraw USDA to merchant wallet
6. Verify final balances

### Testnet Token Note

On Preprod, you may need to:
- Use a mock stablecoin that exists in MinSwap testnet pools
- Or use USDM/other available testnet stablecoins
- Verify pool liquidity before testing

---

## 15. Monitoring & Observability

### Metrics to Track

- `swap_quote_latency_ms` - Time to get MinSwap quote
- `swap_success_rate` - % of successful swaps
- `swap_slippage_actual` - Actual vs expected slippage
- `swap_retry_count` - Number of retry attempts
- `usda_balance_total` - Total USDA held across all invoices

### Alerts

- Swap success rate < 90%
- Average slippage > 0.8%
- MinSwap API latency > 5s
- Swap stuck in "submitted" > 30 mins
- Pool liquidity < threshold

### Logs

```typescript
logger.info('Swap initiated', {
  invoiceId,
  amountAda: amount,
  estimatedUsda: quote.estimatedOutput,
  minReceive: quote.minReceive,
  priceImpact: quote.priceImpact,
});

logger.info('Swap completed', {
  invoiceId,
  txHash,
  actualUsda: result.usdaReceived,
  slippageActual: calculateActualSlippage(),
});
```

---

## 16. Resources & References

### MinSwap
- SDK: https://github.com/minswap/sdk
- Aggregator API: https://docs.minswap.org/developer/aggregator-api
- Testnet: https://preprod.minswap.org

### USDA (Anzens)
- Website: https://www.anzens.com
- Policy ID (Mainnet): `fe7c786ab321f41c654ef6c1af7b3250a613c24e4213e0425a7ae456`

### Cardano Development
- Blockfrost API: https://docs.blockfrost.io
- cardano-serialization-lib: https://github.com/Emurgo/cardano-serialization-lib

---

## 17. Open Questions

1. **Testnet stablecoin** - Which token to use for Preprod testing?
2. **Platform fee** - Should fee be taken in ADA before swap or USDA after?
3. **Refund policy** - If swap fails repeatedly, refund ADA to payer?
4. **Batching** - Batch multiple invoice swaps to save fees?
5. **USDM support** - Also support USDM as payout option?
