

ALTER TABLE invoices ADD COLUMN recipient_email TEXT;

CREATE INDEX idx_invoices_recipient_email ON invoices(recipient_email) WHERE recipient_email IS NOT NULL;

