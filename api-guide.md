# PayFlow API Setup Guide

This guide contains all the manual steps you need to complete to set up the API system.

---

## Step 1: Run SQL Migrations in Supabase

Go to your Supabase Dashboard → SQL Editor → New Query, and run the following SQL:

```sql
-- ============================================
-- PayFlow API System - Database Migrations
-- ============================================

-- 1. API Keys Table
-- Stores merchant API keys for authentication
CREATE TABLE IF NOT EXISTS api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name VARCHAR(255) NOT NULL,
  public_key VARCHAR(64) UNIQUE NOT NULL,
  secret_key_hash VARCHAR(255) NOT NULL,
  secret_key_prefix VARCHAR(20) NOT NULL,
  mode VARCHAR(20) DEFAULT 'test' CHECK (mode IN ('test', 'live')),
  permissions TEXT[] DEFAULT ARRAY['payments:create', 'payments:read', 'webhooks:manage'],
  rate_limit INTEGER DEFAULT 100,
  last_used_at TIMESTAMPTZ,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Webhook Endpoints Table
-- Stores merchant webhook configurations
CREATE TABLE IF NOT EXISTS webhook_endpoints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  url VARCHAR(500) NOT NULL,
  description VARCHAR(255),
  secret VARCHAR(64) NOT NULL,
  events TEXT[] DEFAULT ARRAY['payment.completed', 'payment.failed'],
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Webhook Logs Table
-- Tracks webhook delivery attempts
CREATE TABLE IF NOT EXISTS webhook_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  webhook_endpoint_id UUID REFERENCES webhook_endpoints(id) ON DELETE CASCADE,
  event_type VARCHAR(100) NOT NULL,
  payload JSONB NOT NULL,
  response_status INTEGER,
  response_body TEXT,
  delivered_at TIMESTAMPTZ,
  attempts INTEGER DEFAULT 0,
  next_retry_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Checkout Sessions Table
-- Stores API-created payment sessions
CREATE TABLE IF NOT EXISTS checkout_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  api_key_id UUID REFERENCES api_keys(id) ON DELETE SET NULL,
  invoice_id UUID REFERENCES invoices(id) ON DELETE SET NULL,
  external_id VARCHAR(255),
  amount DECIMAL(20, 6) NOT NULL,
  currency VARCHAR(10) DEFAULT 'ADA',
  description TEXT,
  item_name VARCHAR(255),
  metadata JSONB DEFAULT '{}',
  success_url VARCHAR(500),
  cancel_url VARCHAR(500),
  payment_address VARCHAR(255),
  status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'expired', 'cancelled')),
  payment_status VARCHAR(50) DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'paid', 'overpaid', 'partial')),
  amount_received DECIMAL(20, 6) DEFAULT 0,
  tx_hash VARCHAR(255),
  paid_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. API Logs Table (optional - for debugging)
CREATE TABLE IF NOT EXISTS api_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  api_key_id UUID REFERENCES api_keys(id) ON DELETE SET NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  method VARCHAR(10) NOT NULL,
  endpoint VARCHAR(255) NOT NULL,
  request_body JSONB,
  response_status INTEGER,
  response_time_ms INTEGER,
  ip_address VARCHAR(45),
  user_agent TEXT,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- Indexes for Performance
-- ============================================

CREATE INDEX IF NOT EXISTS idx_api_keys_public_key ON api_keys(public_key);
CREATE INDEX IF NOT EXISTS idx_api_keys_user_id ON api_keys(user_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_active ON api_keys(is_active) WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_webhook_endpoints_user_id ON webhook_endpoints(user_id);
CREATE INDEX IF NOT EXISTS idx_webhook_endpoints_active ON webhook_endpoints(is_active) WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_webhook_logs_endpoint ON webhook_logs(webhook_endpoint_id);
CREATE INDEX IF NOT EXISTS idx_webhook_logs_created ON webhook_logs(created_at);

CREATE INDEX IF NOT EXISTS idx_checkout_sessions_merchant ON checkout_sessions(merchant_id);
CREATE INDEX IF NOT EXISTS idx_checkout_sessions_external ON checkout_sessions(external_id);
CREATE INDEX IF NOT EXISTS idx_checkout_sessions_status ON checkout_sessions(status);
CREATE INDEX IF NOT EXISTS idx_checkout_sessions_invoice ON checkout_sessions(invoice_id);

CREATE INDEX IF NOT EXISTS idx_api_logs_api_key ON api_logs(api_key_id);
CREATE INDEX IF NOT EXISTS idx_api_logs_created ON api_logs(created_at);

-- ============================================
-- Row Level Security (RLS) Policies
-- ============================================

-- Enable RLS on all tables
ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_endpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE checkout_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_logs ENABLE ROW LEVEL SECURITY;

-- API Keys policies
CREATE POLICY "Users can view own API keys"
  ON api_keys FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own API keys"
  ON api_keys FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own API keys"
  ON api_keys FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own API keys"
  ON api_keys FOR DELETE
  USING (auth.uid() = user_id);

-- Webhook Endpoints policies
CREATE POLICY "Users can view own webhooks"
  ON webhook_endpoints FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own webhooks"
  ON webhook_endpoints FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own webhooks"
  ON webhook_endpoints FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own webhooks"
  ON webhook_endpoints FOR DELETE
  USING (auth.uid() = user_id);

-- Webhook Logs policies (view only through webhook ownership)
CREATE POLICY "Users can view own webhook logs"
  ON webhook_logs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM webhook_endpoints
      WHERE webhook_endpoints.id = webhook_logs.webhook_endpoint_id
      AND webhook_endpoints.user_id = auth.uid()
    )
  );

-- Checkout Sessions policies
CREATE POLICY "Users can view own checkout sessions"
  ON checkout_sessions FOR SELECT
  USING (auth.uid() = merchant_id);

CREATE POLICY "Users can create own checkout sessions"
  ON checkout_sessions FOR INSERT
  WITH CHECK (auth.uid() = merchant_id);

CREATE POLICY "Users can update own checkout sessions"
  ON checkout_sessions FOR UPDATE
  USING (auth.uid() = merchant_id);

-- API Logs policies
CREATE POLICY "Users can view own API logs"
  ON api_logs FOR SELECT
  USING (auth.uid() = user_id);

-- ============================================
-- Service Role Policies (for API access)
-- ============================================

-- Allow service role full access (needed for API endpoints)
CREATE POLICY "Service role full access to api_keys"
  ON api_keys FOR ALL
  USING (auth.jwt() ->> 'role' = 'service_role');

CREATE POLICY "Service role full access to webhook_endpoints"
  ON webhook_endpoints FOR ALL
  USING (auth.jwt() ->> 'role' = 'service_role');

CREATE POLICY "Service role full access to webhook_logs"
  ON webhook_logs FOR ALL
  USING (auth.jwt() ->> 'role' = 'service_role');

CREATE POLICY "Service role full access to checkout_sessions"
  ON checkout_sessions FOR ALL
  USING (auth.jwt() ->> 'role' = 'service_role');

CREATE POLICY "Service role full access to api_logs"
  ON api_logs FOR ALL
  USING (auth.jwt() ->> 'role' = 'service_role');

-- ============================================
-- Functions
-- ============================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
DROP TRIGGER IF EXISTS update_api_keys_updated_at ON api_keys;
CREATE TRIGGER update_api_keys_updated_at
  BEFORE UPDATE ON api_keys
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_webhook_endpoints_updated_at ON webhook_endpoints;
CREATE TRIGGER update_webhook_endpoints_updated_at
  BEFORE UPDATE ON webhook_endpoints
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_checkout_sessions_updated_at ON checkout_sessions;
CREATE TRIGGER update_checkout_sessions_updated_at
  BEFORE UPDATE ON checkout_sessions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
```

---

## Step 2: Verify Tables Created

After running the SQL, verify the tables exist by running:

```sql
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public'
AND table_name IN ('api_keys', 'webhook_endpoints', 'webhook_logs', 'checkout_sessions', 'api_logs');
```

You should see all 5 tables listed.

---

## Step 3: Environment Variables

Make sure these environment variables are set in your `.env.local` file:

```env
# Already should have these:
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# Already should have for Cardano:
BLOCKFROST_API_KEY=your_blockfrost_key
MASTER_SEED_PHRASE=your_24_word_seed_phrase
```

No new environment variables needed!

---

## Step 4: Test the API System

After I implement the code, you can test by:

1. Go to Dashboard → API Keys
2. Create a new API key
3. Copy the secret key (shown only once!)
4. Test the API using curl:

```bash
# Create a checkout session
curl -X POST https://your-domain.com/api/v1/checkout/sessions \
  -H "Authorization: Bearer sk_test_your_secret_key" \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 10.00,
    "currency": "ADA",
    "description": "Test Payment",
    "success_url": "https://example.com/success",
    "cancel_url": "https://example.com/cancel"
  }'
```

---

## Troubleshooting

### If you get RLS errors:
The service role key bypasses RLS. Make sure `SUPABASE_SERVICE_ROLE_KEY` is set correctly.

### If tables don't appear:
Check the Supabase SQL editor for any error messages when running the migration.

### If API keys don't work:
Check the api_logs table for error details:
```sql
SELECT * FROM api_logs ORDER BY created_at DESC LIMIT 10;
```

---

## Summary Checklist

- [ ] Run SQL migrations in Supabase SQL Editor
- [ ] Verify all 5 tables are created
- [ ] Confirm environment variables are set
- [ ] Test creating an API key in the dashboard
- [ ] Test the API with curl or Postman
