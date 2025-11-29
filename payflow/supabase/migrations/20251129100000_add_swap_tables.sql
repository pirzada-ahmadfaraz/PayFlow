

ALTER TABLE invoices
ADD COLUMN IF NOT EXISTS payout_asset TEXT DEFAULT 'ADA';

ALTER TABLE invoices
ADD COLUMN IF NOT EXISTS swap_status TEXT;

CREATE INDEX IF NOT EXISTS idx_invoices_swap_status
ON invoices(swap_status)
WHERE swap_status IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_invoices_payout_asset
ON invoices(payout_asset);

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

CREATE INDEX IF NOT EXISTS idx_swap_attempts_invoice_id
ON swap_attempts(invoice_id);

CREATE INDEX IF NOT EXISTS idx_swap_attempts_status
ON swap_attempts(status);

CREATE INDEX IF NOT EXISTS idx_swap_attempts_created_at
ON swap_attempts(created_at DESC);

CREATE TABLE IF NOT EXISTS invoice_balances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,

    ada_balance TEXT DEFAULT '0',      
    usda_balance TEXT DEFAULT '0',     

    last_checked_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,

    
    UNIQUE(invoice_id)
);

CREATE INDEX IF NOT EXISTS idx_invoice_balances_invoice_id
ON invoice_balances(invoice_id);

CREATE TRIGGER IF NOT EXISTS update_swap_attempts_updated_at
    BEFORE UPDATE ON swap_attempts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER IF NOT EXISTS update_invoice_balances_updated_at
    BEFORE UPDATE ON invoice_balances
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE swap_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_balances ENABLE ROW LEVEL SECURITY;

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

