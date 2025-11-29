# New Supabase Database Setup

Follow these steps to set up a fresh Supabase database for PayFlow.

## Step 1: Create New Supabase Project

1. Go to [supabase.com](https://supabase.com)
2. Create a new project
3. Wait for the database to be provisioned
4. Note down your project URL and anon key

## Step 2: Update Environment Variables

Update your `.env.local` file in the `payflow` directory:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
```

## Step 3: Enable Email Auth

1. Go to **Authentication** > **Providers**
2. Ensure **Email** is enabled
3. Configure email templates if needed

## Step 4: Run SQL in Supabase SQL Editor

Go to **SQL Editor** in your Supabase dashboard.

### IMPORTANT: Run in 3 Parts

Due to Supabase transaction handling, run the SQL in **3 separate executions** (click "Run" after each part):

---

### Part 1: Cleanup (Run First)

```sql
-- CLEANUP: Drop everything if it exists
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP TRIGGER IF EXISTS update_profiles_updated_at ON profiles;
DROP TRIGGER IF EXISTS update_invoices_updated_at ON invoices;
DROP TRIGGER IF EXISTS update_payments_updated_at ON payments;
DROP TRIGGER IF EXISTS update_withdrawals_updated_at ON withdrawals;
DROP TRIGGER IF EXISTS update_api_keys_updated_at ON api_keys;
DROP TRIGGER IF EXISTS update_webhook_endpoints_updated_at ON webhook_endpoints;
DROP TRIGGER IF EXISTS update_checkout_sessions_updated_at ON checkout_sessions;
DROP TRIGGER IF EXISTS update_swap_attempts_updated_at ON swap_attempts;
DROP TRIGGER IF EXISTS update_invoice_balances_updated_at ON invoice_balances;

DROP FUNCTION IF EXISTS handle_new_user();
DROP FUNCTION IF EXISTS update_updated_at_column();
DROP FUNCTION IF EXISTS get_next_invoice_number(UUID);

DROP TABLE IF EXISTS api_logs CASCADE;
DROP TABLE IF EXISTS webhook_logs CASCADE;
DROP TABLE IF EXISTS checkout_sessions CASCADE;
DROP TABLE IF EXISTS webhook_endpoints CASCADE;
DROP TABLE IF EXISTS api_keys CASCADE;
DROP TABLE IF EXISTS invoice_balances CASCADE;
DROP TABLE IF EXISTS swap_attempts CASCADE;
DROP TABLE IF EXISTS withdrawals CASCADE;
DROP TABLE IF EXISTS payments CASCADE;
DROP TABLE IF EXISTS invoice_addresses CASCADE;
DROP TABLE IF EXISTS invoices CASCADE;
DROP TABLE IF EXISTS profiles CASCADE;

DROP TYPE IF EXISTS invoice_status CASCADE;
DROP TYPE IF EXISTS payment_status CASCADE;
DROP TYPE IF EXISTS withdrawal_status CASCADE;
```

---

### Part 2: Tables, Indexes & Functions (Run Second)

```sql
-- =====================================================
-- PAYFLOW DATABASE SCHEMA - PART 2
-- =====================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =====================================================
-- ENUMS
-- =====================================================

CREATE TYPE invoice_status AS ENUM ('pending', 'paid', 'partial', 'overpaid', 'expired', 'cancelled');
CREATE TYPE payment_status AS ENUM ('pending', 'confirmed', 'failed');
CREATE TYPE withdrawal_status AS ENUM ('pending', 'processing', 'completed', 'failed');

-- =====================================================
-- CORE TABLES
-- =====================================================

-- Profiles table (linked to auth.users)
CREATE TABLE profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT,
    display_name TEXT,
    business_name TEXT,
    default_wallet_address TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Invoices table
CREATE TABLE invoices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    invoice_number INTEGER NOT NULL,
    amount TEXT NOT NULL,
    currency TEXT NOT NULL DEFAULT 'ADA',
    memo TEXT DEFAULT '',
    item_name TEXT NOT NULL,
    status invoice_status DEFAULT 'pending' NOT NULL,
    expires_at TIMESTAMPTZ,
    recipient_email TEXT,
    payout_asset TEXT DEFAULT 'ADA',
    swap_status TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,

    UNIQUE(user_id, invoice_number)
);

-- Invoice addresses table
CREATE TABLE invoice_addresses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    address TEXT NOT NULL,
    derivation_path TEXT NOT NULL,
    derivation_index INTEGER NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,

    UNIQUE(invoice_id),
    UNIQUE(address)
);

-- Payments table
CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    tx_hash TEXT NOT NULL,
    amount TEXT NOT NULL,
    currency TEXT NOT NULL DEFAULT 'ADA',
    status payment_status DEFAULT 'pending' NOT NULL,
    confirmations INTEGER DEFAULT 0 NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,

    UNIQUE(tx_hash)
);

-- Withdrawals table
CREATE TABLE withdrawals (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    invoice_ids UUID[] NOT NULL,
    destination_address TEXT NOT NULL,
    amount TEXT NOT NULL,
    currency TEXT NOT NULL DEFAULT 'ADA',
    tx_hash TEXT,
    status withdrawal_status DEFAULT 'pending' NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- =====================================================
-- API & INTEGRATION TABLES
-- =====================================================

-- API Keys table
CREATE TABLE api_keys (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    public_key TEXT NOT NULL UNIQUE,
    secret_key_hash TEXT NOT NULL,
    secret_key_prefix TEXT NOT NULL,
    mode TEXT NOT NULL DEFAULT 'test' CHECK (mode IN ('test', 'live')),
    permissions TEXT[] DEFAULT ARRAY['payments:create', 'payments:read', 'webhooks:manage'],
    rate_limit INTEGER DEFAULT 100,
    is_active BOOLEAN DEFAULT true,
    last_used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Webhook endpoints table
CREATE TABLE webhook_endpoints (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    description TEXT,
    secret TEXT NOT NULL,
    events TEXT[] NOT NULL DEFAULT ARRAY['payment.completed', 'payment.failed'],
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Webhook logs table
CREATE TABLE webhook_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    webhook_endpoint_id UUID NOT NULL REFERENCES webhook_endpoints(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    payload JSONB NOT NULL,
    response_status INTEGER,
    response_body TEXT,
    attempts INTEGER DEFAULT 1,
    delivered_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Checkout sessions table (for API integrations)
CREATE TABLE checkout_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    merchant_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    api_key_id UUID REFERENCES api_keys(id) ON DELETE SET NULL,
    invoice_id UUID REFERENCES invoices(id) ON DELETE SET NULL,
    external_id TEXT,
    amount DECIMAL(20, 6) NOT NULL,
    currency TEXT NOT NULL DEFAULT 'ADA',
    description TEXT,
    item_name TEXT,
    metadata JSONB DEFAULT '{}',
    success_url TEXT,
    cancel_url TEXT,
    payment_address TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'expired', 'cancelled')),
    payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'pending', 'paid', 'overpaid', 'underpaid')),
    amount_received DECIMAL(20, 6),
    tx_hash TEXT,
    paid_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- API logs table
CREATE TABLE api_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    api_key_id UUID REFERENCES api_keys(id) ON DELETE SET NULL,
    user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    method TEXT NOT NULL,
    endpoint TEXT NOT NULL,
    request_body JSONB,
    response_status INTEGER NOT NULL,
    response_time_ms INTEGER,
    ip_address TEXT,
    user_agent TEXT,
    error_message TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- =====================================================
-- SWAP TABLES (for DEX integration)
-- =====================================================

-- Swap attempts table
CREATE TABLE swap_attempts (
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

-- Invoice balances table
CREATE TABLE invoice_balances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    ada_balance TEXT DEFAULT '0',
    usda_balance TEXT DEFAULT '0',
    last_checked_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,

    UNIQUE(invoice_id)
);

-- =====================================================
-- INDEXES
-- =====================================================

-- Invoices indexes
CREATE INDEX idx_invoices_user_id ON invoices(user_id);
CREATE INDEX idx_invoices_status ON invoices(status);
CREATE INDEX idx_invoices_created_at ON invoices(created_at DESC);
CREATE INDEX idx_invoices_recipient_email ON invoices(recipient_email) WHERE recipient_email IS NOT NULL;
CREATE INDEX idx_invoices_swap_status ON invoices(swap_status) WHERE swap_status IS NOT NULL;
CREATE INDEX idx_invoices_payout_asset ON invoices(payout_asset);

-- Invoice addresses indexes
CREATE INDEX idx_invoice_addresses_address ON invoice_addresses(address);

-- Payments indexes
CREATE INDEX idx_payments_invoice_id ON payments(invoice_id);
CREATE INDEX idx_payments_status ON payments(status);

-- Withdrawals indexes
CREATE INDEX idx_withdrawals_user_id ON withdrawals(user_id);
CREATE INDEX idx_withdrawals_status ON withdrawals(status);

-- API keys indexes
CREATE INDEX idx_api_keys_user_id ON api_keys(user_id);
CREATE INDEX idx_api_keys_public_key ON api_keys(public_key);
CREATE INDEX idx_api_keys_secret_key_hash ON api_keys(secret_key_hash);

-- Webhook indexes
CREATE INDEX idx_webhook_endpoints_user_id ON webhook_endpoints(user_id);
CREATE INDEX idx_webhook_logs_endpoint_id ON webhook_logs(webhook_endpoint_id);

-- Checkout sessions indexes
CREATE INDEX idx_checkout_sessions_merchant_id ON checkout_sessions(merchant_id);
CREATE INDEX idx_checkout_sessions_invoice_id ON checkout_sessions(invoice_id);
CREATE INDEX idx_checkout_sessions_external_id ON checkout_sessions(external_id);
CREATE INDEX idx_checkout_sessions_status ON checkout_sessions(status);

-- API logs indexes
CREATE INDEX idx_api_logs_api_key_id ON api_logs(api_key_id);
CREATE INDEX idx_api_logs_user_id ON api_logs(user_id);
CREATE INDEX idx_api_logs_created_at ON api_logs(created_at DESC);

-- Swap tables indexes
CREATE INDEX idx_swap_attempts_invoice_id ON swap_attempts(invoice_id);
CREATE INDEX idx_swap_attempts_status ON swap_attempts(status);
CREATE INDEX idx_swap_attempts_created_at ON swap_attempts(created_at DESC);
CREATE INDEX idx_invoice_balances_invoice_id ON invoice_balances(invoice_id);

-- =====================================================
-- FUNCTIONS
-- =====================================================

-- Get next invoice number for a user
CREATE OR REPLACE FUNCTION get_next_invoice_number(p_user_id UUID)
RETURNS INTEGER AS $$
DECLARE
    next_num INTEGER;
BEGIN
    SELECT COALESCE(MAX(invoice_number), 0) + 1 INTO next_num
    FROM invoices
    WHERE user_id = p_user_id;
    RETURN next_num;
END;
$$ LANGUAGE plpgsql;

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Handle new user signup (creates profile)
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO profiles (id, email)
    VALUES (NEW.id, NEW.email)
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

---

### Part 3: Triggers & RLS Policies (Run Third)

```sql
-- =====================================================
-- PAYFLOW DATABASE SCHEMA - PART 3
-- =====================================================

-- =====================================================
-- TRIGGERS
-- =====================================================

-- Auto-create profile on user signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- Updated_at triggers
CREATE TRIGGER update_profiles_updated_at
    BEFORE UPDATE ON profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_invoices_updated_at
    BEFORE UPDATE ON invoices
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_payments_updated_at
    BEFORE UPDATE ON payments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_withdrawals_updated_at
    BEFORE UPDATE ON withdrawals
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_api_keys_updated_at
    BEFORE UPDATE ON api_keys
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_webhook_endpoints_updated_at
    BEFORE UPDATE ON webhook_endpoints
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_checkout_sessions_updated_at
    BEFORE UPDATE ON checkout_sessions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_swap_attempts_updated_at
    BEFORE UPDATE ON swap_attempts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_invoice_balances_updated_at
    BEFORE UPDATE ON invoice_balances
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- ROW LEVEL SECURITY (RLS)
-- =====================================================

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE withdrawals ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_endpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE checkout_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE swap_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_balances ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- RLS POLICIES - Profiles
-- =====================================================

CREATE POLICY "Users can view own profile"
    ON profiles FOR SELECT
    USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
    ON profiles FOR UPDATE
    USING (auth.uid() = id);

-- =====================================================
-- RLS POLICIES - Invoices
-- =====================================================

CREATE POLICY "Users can view own invoices"
    ON invoices FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can create own invoices"
    ON invoices FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own invoices"
    ON invoices FOR UPDATE
    USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own invoices"
    ON invoices FOR DELETE
    USING (auth.uid() = user_id);

-- Service role can manage all invoices (for API/cron jobs)
CREATE POLICY "Service can manage all invoices"
    ON invoices FOR ALL
    USING (true)
    WITH CHECK (true);

-- =====================================================
-- RLS POLICIES - Invoice Addresses
-- =====================================================

CREATE POLICY "Allow all reads on invoice_addresses"
    ON invoice_addresses FOR SELECT
    USING (true);

CREATE POLICY "Users can create addresses for own invoices"
    ON invoice_addresses FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM invoices
            WHERE invoices.id = invoice_addresses.invoice_id
            AND invoices.user_id = auth.uid()
        )
    );

CREATE POLICY "Service can insert addresses"
    ON invoice_addresses FOR INSERT
    WITH CHECK (true);

-- =====================================================
-- RLS POLICIES - Payments
-- =====================================================

CREATE POLICY "Users can view payments for own invoices"
    ON payments FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM invoices
            WHERE invoices.id = payments.invoice_id
            AND invoices.user_id = auth.uid()
        )
    );

CREATE POLICY "Service can insert payments"
    ON payments FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Service can update payments"
    ON payments FOR UPDATE
    USING (true);

-- =====================================================
-- RLS POLICIES - Withdrawals
-- =====================================================

CREATE POLICY "Users can view own withdrawals"
    ON withdrawals FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can create own withdrawals"
    ON withdrawals FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Service can manage all withdrawals"
    ON withdrawals FOR ALL
    USING (true)
    WITH CHECK (true);

-- =====================================================
-- RLS POLICIES - API Keys
-- =====================================================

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

CREATE POLICY "Service can manage all API keys"
    ON api_keys FOR ALL
    USING (true)
    WITH CHECK (true);

-- =====================================================
-- RLS POLICIES - Webhook Endpoints
-- =====================================================

CREATE POLICY "Users can view own webhook endpoints"
    ON webhook_endpoints FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can create own webhook endpoints"
    ON webhook_endpoints FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own webhook endpoints"
    ON webhook_endpoints FOR UPDATE
    USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own webhook endpoints"
    ON webhook_endpoints FOR DELETE
    USING (auth.uid() = user_id);

CREATE POLICY "Service can manage all webhooks"
    ON webhook_endpoints FOR ALL
    USING (true)
    WITH CHECK (true);

-- =====================================================
-- RLS POLICIES - Webhook Logs
-- =====================================================

CREATE POLICY "Users can view webhook logs for own endpoints"
    ON webhook_logs FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM webhook_endpoints
            WHERE webhook_endpoints.id = webhook_logs.webhook_endpoint_id
            AND webhook_endpoints.user_id = auth.uid()
        )
    );

CREATE POLICY "Service can manage all webhook logs"
    ON webhook_logs FOR ALL
    USING (true)
    WITH CHECK (true);

-- =====================================================
-- RLS POLICIES - Checkout Sessions
-- =====================================================

CREATE POLICY "Users can view own checkout sessions"
    ON checkout_sessions FOR SELECT
    USING (auth.uid() = merchant_id);

CREATE POLICY "Service can manage all checkout sessions"
    ON checkout_sessions FOR ALL
    USING (true)
    WITH CHECK (true);

-- =====================================================
-- RLS POLICIES - API Logs
-- =====================================================

CREATE POLICY "Users can view own API logs"
    ON api_logs FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Service can manage all API logs"
    ON api_logs FOR ALL
    USING (true)
    WITH CHECK (true);

-- =====================================================
-- RLS POLICIES - Swap Tables
-- =====================================================

CREATE POLICY "Users can view swap attempts for own invoices"
    ON swap_attempts FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM invoices
            WHERE invoices.id = swap_attempts.invoice_id
            AND invoices.user_id = auth.uid()
        )
    );

CREATE POLICY "Service can manage all swap attempts"
    ON swap_attempts FOR ALL
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Users can view balances for own invoices"
    ON invoice_balances FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM invoices
            WHERE invoices.id = invoice_balances.invoice_id
            AND invoices.user_id = auth.uid()
        )
    );

CREATE POLICY "Service can manage all invoice balances"
    ON invoice_balances FOR ALL
    USING (true)
    WITH CHECK (true);

-- =====================================================
-- DONE! Your database is ready.
-- =====================================================
```

## Step 5: Verify Setup

After running the SQL, verify everything is set up correctly:

1. Go to **Table Editor** and confirm all tables exist:
   - `profiles`
   - `invoices`
   - `invoice_addresses`
   - `payments`
   - `withdrawals`
   - `api_keys`
   - `webhook_endpoints`
   - `webhook_logs`
   - `checkout_sessions`
   - `api_logs`
   - `swap_attempts`
   - `invoice_balances`

2. Go to **Authentication** > **Users** and try creating a test user
3. Check that a profile was auto-created in the `profiles` table

## Step 6: Restart Your App

```bash
cd payflow
npm run dev
```

## Troubleshooting

### Signup Error 500

If you still get a 500 error on signup, check:

1. **Supabase Dashboard** > **Logs** > **Auth** for detailed error messages
2. Ensure the `handle_new_user()` trigger is working
3. Check that RLS policies allow profile creation

### Profile Not Created

If profiles aren't being auto-created:

```sql
-- Check if trigger exists
SELECT * FROM pg_trigger WHERE tgname = 'on_auth_user_created';

-- Check if function exists
SELECT * FROM pg_proc WHERE proname = 'handle_new_user';
```

### Permission Denied Errors

If you get permission errors, the service role key might not be configured correctly. Double-check your `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`.

## Table Summary

| Table | Purpose |
|-------|---------|
| `profiles` | User profiles linked to auth |
| `invoices` | Payment invoices |
| `invoice_addresses` | Unique Cardano addresses per invoice |
| `payments` | Payment transaction records |
| `withdrawals` | Merchant withdrawals |
| `api_keys` | API keys for integrations |
| `webhook_endpoints` | Webhook URL configurations |
| `webhook_logs` | Webhook delivery logs |
| `checkout_sessions` | API checkout sessions |
| `api_logs` | API request logs |
| `swap_attempts` | DEX swap tracking |
| `invoice_balances` | Invoice balance tracking |
