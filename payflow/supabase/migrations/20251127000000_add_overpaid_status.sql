-- Add 'overpaid' status to invoice_status enum
-- This migration adds support for tracking overpayments on invoices

-- Add the new enum value
ALTER TYPE invoice_status ADD VALUE IF NOT EXISTS 'overpaid' AFTER 'partial';

