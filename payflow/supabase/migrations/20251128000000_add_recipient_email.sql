-- Add recipient_email column to invoices table for email notifications
-- This column is optional and stores the email address to send invoice notifications to

ALTER TABLE invoices ADD COLUMN recipient_email TEXT;

-- Add index for potential lookups by recipient email
CREATE INDEX idx_invoices_recipient_email ON invoices(recipient_email) WHERE recipient_email IS NOT NULL;

