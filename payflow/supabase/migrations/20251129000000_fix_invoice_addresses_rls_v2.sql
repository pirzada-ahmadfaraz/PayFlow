-- ============================================
-- Fix RLS Policies for invoice_addresses table
-- This migration resolves conflicting SELECT policies
-- that prevent addresses from being loaded in JOINs
-- ============================================

-- Drop ALL existing SELECT policies on invoice_addresses to prevent conflicts
DROP POLICY IF EXISTS "Users can view own invoice addresses" ON invoice_addresses;
DROP POLICY IF EXISTS "Public can view invoice addresses" ON invoice_addresses;
DROP POLICY IF EXISTS "Anyone can view addresses by address value" ON invoice_addresses;
DROP POLICY IF EXISTS "Allow all reads on invoice_addresses" ON invoice_addresses;

-- Create a single, clear policy for reading addresses
-- Addresses need to be publicly readable for:
-- 1. Payment page (payers need to see the address)
-- 2. Dashboard (owners need to see their addresses)
-- 3. Withdrawal page (for balance checking)
CREATE POLICY "Allow all reads on invoice_addresses"
    ON invoice_addresses FOR SELECT
    USING (true);

-- Verify INSERT policy exists (for address generation)
-- This should already exist from previous migration, but ensure it's there
DROP POLICY IF EXISTS "Users can create addresses for own invoices" ON invoice_addresses;
CREATE POLICY "Users can create addresses for own invoices"
    ON invoice_addresses FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM invoices
            WHERE invoices.id = invoice_addresses.invoice_id
            AND invoices.user_id = auth.uid()
        )
    );

-- Also ensure service role can insert (for payment page address generation)
DROP POLICY IF EXISTS "Service can insert addresses" ON invoice_addresses;
CREATE POLICY "Service can insert addresses"
    ON invoice_addresses FOR INSERT
    WITH CHECK (true);







