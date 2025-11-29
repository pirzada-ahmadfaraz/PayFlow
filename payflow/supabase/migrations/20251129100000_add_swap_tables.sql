-- Migration: Add swap tables and columns for USDA stablecoin integration
-- Run this in your Supabase SQL Editor

-- ============================================
-- MODIFY INVOICES TABLE
-- Add payout_asset and swap_status columns
-- ============================================

-- Add payout_asset column (ADA or USDA)
ALTER TABLE invoices
ADD COLUMN IF NOT EXISTS payout_asset TEXT DEFAULT 'ADA';

-- Add swap_status column for tracking swap progress
ALTER TABLE invoices
ADD COLUMN IF NOT EXISTS swap_status TEXT;

-- Add index for swap processing queries
CREATE INDEX IF NOT EXISTS idx_invoices_swap_status
ON invoices(swap_status)
WHERE swap_status IS NOT NULL;

-- Add index for payout_asset queries
CREATE INDEX IF NOT EXISTS idx_invoices_payout_asset
ON invoices(payout_asset);

-- ============================================
-- CREATE SWAP_ATTEMPTS TABLE
-- Track all swap attempts with status and results
-- ============================================

CREATE TABLE IF NOT EXISTS swap_attempts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,

    -- Source payment info
    payment_tx_hash TEXT,
    amount_ada_lovelace TEXT NOT NULL,

    -- Quote info
    estimated_usda TEXT NOT NULL DEFAULT '0',
    min_receive_usda TEXT NOT NULL DEFAULT '0',
    slippage_percent NUMERIC(5,2) NOT NULL DEFAULT 0.5,
    quote_timestamp TIMESTAMPTZ DEFAULT NOW(),

    -- Swap result
    swap_tx_hash TEXT,
    actual_usda_received TEXT,

    -- Status tracking
    -- pending | quoted | building | submitted | confirmed | failed
    status TEXT NOT NULL DEFAULT 'pending',
    error_reason TEXT,
    retry_count INTEGER DEFAULT 0,

    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Indexes for swap_attempts
CREATE INDEX IF NOT EXISTS idx_swap_attempts_invoice_id
ON swap_attempts(invoice_id);

CREATE INDEX IF NOT EXISTS idx_swap_attempts_status
ON swap_attempts(status);

CREATE INDEX IF NOT EXISTS idx_swap_attempts_created_at
ON swap_attempts(created_at DESC);

-- ============================================
-- CREATE INVOICE_BALANCES TABLE
-- Track final balances per invoice (ADA and USDA)
-- ============================================

CREATE TABLE IF NOT EXISTS invoice_balances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,

    ada_balance TEXT DEFAULT '0',      -- Balance in lovelace
    usda_balance TEXT DEFAULT '0',     -- Balance in USDA smallest unit

    last_checked_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,

    -- Each invoice has exactly one balance record
    UNIQUE(invoice_id)
);

-- Index for invoice_balances
CREATE INDEX IF NOT EXISTS idx_invoice_balances_invoice_id
ON invoice_balances(invoice_id);

-- ============================================
-- UPDATE TRIGGERS
-- Auto-update updated_at timestamp
-- ============================================

CREATE TRIGGER IF NOT EXISTS update_swap_attempts_updated_at
    BEFORE UPDATE ON swap_attempts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER IF NOT EXISTS update_invoice_balances_updated_at
    BEFORE UPDATE ON invoice_balances
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================

-- Enable RLS on new tables
ALTER TABLE swap_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_balances ENABLE ROW LEVEL SECURITY;

-- Swap attempts: viewable by invoice owner
CREATE POLICY "Users can view swap attempts for own invoices"
    ON swap_attempts FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM invoices
            WHERE invoices.id = swap_attempts.invoice_id
            AND invoices.user_id = auth.uid()
        )
    );

-- Invoice balances: viewable by invoice owner
CREATE POLICY "Users can view balances for own invoices"
    ON invoice_balances FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM invoices
            WHERE invoices.id = invoice_balances.invoice_id
            AND invoices.user_id = auth.uid()
        )
    );

-- ============================================
-- SERVICE ROLE POLICIES
-- Allow service role to insert/update for cron jobs
-- ============================================

-- Note: Service role bypasses RLS by default, so no additional policies needed
-- for backend operations. The policies above are for client-side access.

-- ============================================
-- VERIFICATION QUERIES
-- Run these to verify the migration worked
-- ============================================

-- Check invoices table has new columns:
-- SELECT column_name, data_type, column_default
-- FROM information_schema.columns
-- WHERE table_name = 'invoices'
-- AND column_name IN ('payout_asset', 'swap_status');

-- Check swap_attempts table exists:
-- SELECT * FROM information_schema.tables WHERE table_name = 'swap_attempts';

-- Check invoice_balances table exists:
-- SELECT * FROM information_schema.tables WHERE table_name = 'invoice_balances';
