

DROP POLICY IF EXISTS "Users can view own invoice addresses" ON invoice_addresses;
DROP POLICY IF EXISTS "Public can view invoice addresses" ON invoice_addresses;
DROP POLICY IF EXISTS "Anyone can view addresses by address value" ON invoice_addresses;
DROP POLICY IF EXISTS "Allow all reads on invoice_addresses" ON invoice_addresses;

CREATE POLICY "Allow all reads on invoice_addresses"
    ON invoice_addresses FOR SELECT
    USING (true);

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

DROP POLICY IF EXISTS "Service can insert addresses" ON invoice_addresses;
CREATE POLICY "Service can insert addresses"
    ON invoice_addresses FOR INSERT
    WITH CHECK (true);

