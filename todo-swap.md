# Stablecoin Integration - Manual Setup Tasks

**Updated for Hackathon Demo Mode**

This file contains all the manual tasks you need to complete to enable the ADA → USDA swap functionality. The system now includes demo mode for testnet presentations.

---

## 1. Run Database Migration

Execute the following SQL in your **Supabase SQL Editor**:

**File:** `payflow/supabase/migrations/20251129100000_add_swap_tables.sql`

```sql
-- Migration: Add swap tables and columns for USDA stablecoin integration

-- Add payout_asset column (ADA or USDA)
ALTER TABLE invoices
ADD COLUMN IF NOT EXISTS payout_asset TEXT DEFAULT 'ADA';

-- Add swap_status column for tracking swap progress
ALTER TABLE invoices
ADD COLUMN IF NOT EXISTS swap_status TEXT;

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_invoices_swap_status
ON invoices(swap_status)
WHERE swap_status IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_invoices_payout_asset
ON invoices(payout_asset);

-- Create swap_attempts table
CREATE TABLE IF NOT EXISTS swap_attempts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    payment_tx_hash TEXT,
    amount_ada_lovelace TEXT NOT NULL,
    estimated_usda TEXT NOT NULL DEFAULT '0',
    min_receive_usda TEXT NOT NULL DEFAULT '0',
    slippage_percent NUMERIC(5,2) NOT NULL DEFAULT 0.5,
    quote_timestamp TIMESTAMPTZ DEFAULT NOW(),
    swap_tx_hash TEXT,
    actual_usda_received TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    error_reason TEXT,
    retry_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_swap_attempts_invoice_id ON swap_attempts(invoice_id);
CREATE INDEX IF NOT EXISTS idx_swap_attempts_status ON swap_attempts(status);
CREATE INDEX IF NOT EXISTS idx_swap_attempts_created_at ON swap_attempts(created_at DESC);

-- Create invoice_balances table
CREATE TABLE IF NOT EXISTS invoice_balances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    ada_balance TEXT DEFAULT '0',
    usda_balance TEXT DEFAULT '0',
    last_checked_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE(invoice_id)
);

CREATE INDEX IF NOT EXISTS idx_invoice_balances_invoice_id ON invoice_balances(invoice_id);

-- Enable RLS
ALTER TABLE swap_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_balances ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view swap attempts for own invoices"
    ON swap_attempts FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM invoices
            WHERE invoices.id = swap_attempts.invoice_id
            AND invoices.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can view balances for own invoices"
    ON invoice_balances FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM invoices
            WHERE invoices.id = invoice_balances.invoice_id
            AND invoices.user_id = auth.uid()
        )
    );

-- Create triggers (may already exist)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_swap_attempts_updated_at') THEN
        CREATE TRIGGER update_swap_attempts_updated_at
            BEFORE UPDATE ON swap_attempts
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_invoice_balances_updated_at') THEN
        CREATE TRIGGER update_invoice_balances_updated_at
            BEFORE UPDATE ON invoice_balances
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;
```

---

## 2. Environment Variables

Add these to your `.env.local` file (and Vercel environment variables for production):

```bash
# MinSwap Configuration (Optional - defaults are provided)
MINSWAP_AGGREGATOR_URL=https://agg-api.minswap.org/aggregator

# Swap Settings (Optional - defaults are provided)
SWAP_DEFAULT_SLIPPAGE=0.5       # 0.5% default slippage
SWAP_MAX_SLIPPAGE=1.0           # 1% max slippage
SWAP_MAX_RETRIES=3              # Max retry attempts
SWAP_RETRY_DELAY_MS=300000      # 5 minute retry delay

# Cron Job Secret (Required for cron endpoints)
CRON_SECRET=your-secure-random-string-here
```

**Generate CRON_SECRET:**
```bash
openssl rand -hex 32
```

---

## 3. Configure Vercel Cron Jobs

Add these cron jobs to your `vercel.json`:

```json
{
  "crons": [
    {
      "path": "/api/cron/check-payments",
      "schedule": "* * * * *"
    },
    {
      "path": "/api/cron/process-swaps",
      "schedule": "*/2 * * * *"
    },
    {
      "path": "/api/cron/check-swaps",
      "schedule": "*/2 * * * *"
    }
  ]
}
```

**Cron Schedule Explanation:**
- `check-payments`: Every minute - detects new payments
- `process-swaps`: Every 2 minutes - processes pending swaps
- `check-swaps`: Every 2 minutes - confirms submitted swaps

---

## 4. API Keys Required

Ensure you have these API keys set up:

| Key | Purpose | Where to Get |
|-----|---------|--------------|
| `BLOCKFROST_API_KEY` | Cardano blockchain queries | [blockfrost.io](https://blockfrost.io) |
| `NEXT_PUBLIC_BLOCKFROST_API_KEY` | Client-side queries | Same as above |
| `CARDANO_MNEMONIC` | HD wallet for signing | Generated automatically, or set manually |

---

## 5. Test the Integration

### Step 1: Create a USDA Invoice
```bash
curl -X POST http://localhost:3000/api/invoices \
  -H "Content-Type: application/json" \
  -H "Cookie: <your-auth-cookie>" \
  -d '{
    "amount": "10",
    "currency": "ADA",
    "itemName": "Test Product",
    "payoutAsset": "USDA"
  }'
```

### Step 2: Get Quote
```bash
curl http://localhost:3000/api/invoices/{invoice_id}/quote
```

### Step 3: Check Swap Status
```bash
curl http://localhost:3000/api/invoices/{invoice_id}/swap
```

### Step 4: Manually Trigger Swap (after payment)
```bash
curl -X POST http://localhost:3000/api/invoices/{invoice_id}/swap \
  -H "Content-Type: application/json" \
  -H "Cookie: <your-auth-cookie>" \
  -d '{}'
```

### Step 5: Withdraw USDA
```bash
curl -X POST http://localhost:3000/api/invoices/{invoice_id}/withdraw \
  -H "Content-Type: application/json" \
  -H "Cookie: <your-auth-cookie>" \
  -d '{
    "destinationAddress": "addr_test1...",
    "assetType": "USDA"
  }'
```

---

## 6. New API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/invoices` | POST | Create invoice with `payoutAsset: "USDA"` |
| `/api/invoices/[id]/quote` | GET | Get ADA → USDA quote |
| `/api/invoices/[id]/swap` | GET | Get swap status |
| `/api/invoices/[id]/swap` | POST | Trigger manual swap |
| `/api/invoices/[id]/withdraw` | POST | Withdraw with `assetType: "USDA"` |
| `/api/cron/process-swaps` | GET | Cron: Process pending swaps |
| `/api/cron/check-swaps` | GET | Cron: Check swap confirmations |

---

## 7. Frontend Updates Needed

You'll need to update your frontend to:

### Invoice Creation Form
Add a payout asset selector:
```tsx
<select name="payoutAsset">
  <option value="ADA">ADA (Native)</option>
  <option value="USDA">USDA (Stablecoin)</option>
</select>
```

### Invoice Display
Show swap status for USDA invoices:
```tsx
{invoice.payout_asset === "USDA" && (
  <div>
    Swap Status: {invoice.swap_status || "Not started"}
  </div>
)}
```

### Withdrawal Form
Add asset type selector:
```tsx
<select name="assetType">
  <option value="ADA">ADA</option>
  <option value="USDA">USDA</option>
</select>
```

---

## 8. Files Changed/Created

### New Files
- `lib/minswap.ts` - MinSwap swap engine
- `app/api/invoices/[id]/quote/route.ts` - Quote endpoint
- `app/api/invoices/[id]/swap/route.ts` - Swap endpoint
- `app/api/cron/process-swaps/route.ts` - Swap processing cron
- `app/api/cron/check-swaps/route.ts` - Swap confirmation cron
- `supabase/migrations/20251129100000_add_swap_tables.sql` - DB migration

### Modified Files
- `lib/constants.ts` - Added USDA asset and swap config
- `app/api/invoices/route.ts` - Added payoutAsset field
- `app/api/invoices/[id]/withdraw/route.ts` - USDA withdrawal support
- `app/api/cron/check-payments/route.ts` - Trigger swaps on payment

---

## 9. Important Notes

### Testnet vs Mainnet
- Currently configured for **Preprod testnet**
- USDA policy ID is for **mainnet**: `fe7c786ab321f41c654ef6c1af7b3250a613c24e4213e0425a7ae456`
- For testnet, you may need to use a different test token or mock stablecoin

### MinSwap Fees
- **LP Fee**: 0.25%
- **Protocol Fee**: 0.05%
- **Batcher Fee**: 2 ADA (fixed)
- **Network Fee**: ~0.2-0.5 ADA

### Min-ADA Requirements
- USDA outputs require minimum 1.5 ADA for the UTXO
- This is handled automatically in the withdrawal code

### Slippage Protection
- Default: 0.5% slippage tolerance
- Maximum: 1% (configurable)
- Swaps are rejected if price impact > 5%

---

## 10. Troubleshooting

### "Quote failed" Error
- Check MinSwap API is accessible
- Verify USDA/ADA pool has liquidity
- Try increasing slippage tolerance

### "Transaction submission failed" Error
- Check Blockfrost API key is valid
- Verify wallet has sufficient ADA for fees
- Check TTL hasn't expired (rebuild transaction)

### Swap Stuck in "submitted" Status
- Wait for blockchain confirmation (~20 seconds per block)
- Check transaction on Cardanoscan
- The `check-swaps` cron will automatically update status

### No USDA After Swap
- MinSwap uses batching, may take 1-2 blocks
- Check the swap transaction on-chain
- USDA will appear at the same invoice address

---

## 11. Verification Checklist

- [ ] Database migration executed successfully
- [ ] Environment variables set
- [ ] Cron jobs configured in vercel.json
- [ ] Test invoice created with payoutAsset: "USDA"
- [ ] Quote endpoint returns valid data
- [ ] Payment triggers swap_status = "pending"
- [ ] Swap executes and transaction submitted
- [ ] USDA appears at invoice address
- [ ] USDA withdrawal works correctly

---

## Questions?

If you encounter issues, check:
1. Supabase logs for database errors
2. Vercel function logs for API errors
3. Cardanoscan for transaction status
4. MinSwap status page for DEX availability
