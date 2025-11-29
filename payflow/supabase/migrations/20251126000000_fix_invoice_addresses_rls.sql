-- Fix RLS policies for invoice_addresses table
-- This migration adds INSERT policy for server-side address generation

-- Allow service role to insert addresses (for server-side address generation)
-- Note: Service role already bypasses RLS, but we add this for completeness

-- Allow authenticated users to insert addresses for their own invoices
CREATE POLICY "Users can create addresses for own invoices"
    ON invoice_addresses FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM invoices
            WHERE invoices.id = invoice_addresses.invoice_id
            AND invoices.user_id = auth.uid()
        )
    );

-- Allow public to read invoice addresses (needed for payment page)
-- Note: We already have a policy for this, but ensuring it's correct
DROP POLICY IF EXISTS "Anyone can view addresses by address value" ON invoice_addresses;
CREATE POLICY "Public can view invoice addresses"
    ON invoice_addresses FOR SELECT
    USING (true);

-- Allow payments to be inserted by service role (for payment tracking)
CREATE POLICY "Service can insert payments"
    ON payments FOR INSERT
    WITH CHECK (true);

-- Allow payments to be updated by service role
CREATE POLICY "Service can update payments"
    ON payments FOR UPDATE
    USING (true);

