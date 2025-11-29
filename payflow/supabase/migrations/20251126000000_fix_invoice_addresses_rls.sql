

CREATE POLICY "Users can create addresses for own invoices"
    ON invoice_addresses FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM invoices
            WHERE invoices.id = invoice_addresses.invoice_id
            AND invoices.user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Anyone can view addresses by address value" ON invoice_addresses;
CREATE POLICY "Public can view invoice addresses"
    ON invoice_addresses FOR SELECT
    USING (true);

CREATE POLICY "Service can insert payments"
    ON payments FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Service can update payments"
    ON payments FOR UPDATE
    USING (true);

