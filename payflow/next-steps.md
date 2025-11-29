# Next Steps - PayFlow Setup Guide

This guide will walk you through setting up your Supabase project, configuring environment variables, and setting up payment monitoring.

---

## 1. Creating a Supabase Project

### Step 1: Sign Up / Sign In

1. Go to [https://supabase.com](https://supabase.com)
2. Click **"Start your project"** or **"Sign In"** if you already have an account
3. Sign up with GitHub, Google, or email

### Step 2: Create New Project

1. Once logged in, click **"New Project"**
2. Fill in the project details:
   - **Name**: `payflow` (or any name you prefer)
   - **Database Password**: Create a strong password (save this securely - you'll need it for database access)
   - **Region**: Choose the region closest to your users
   - **Pricing Plan**: Free tier is sufficient for development
3. Click **"Create new project"**
4. Wait 2-3 minutes for the project to be provisioned

### Step 3: Get Your Project Credentials

Once your project is ready, you'll need these values:

#### From Project Settings > API:

1. **Project URL** (`NEXT_PUBLIC_SUPABASE_URL`)
   - Found under "Project URL"
   - Example: `https://xxxxxxxxxxxxx.supabase.co`

2. **Anon/Public Key** (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - Found under "Project API keys" > "anon" > "public"
   - This is safe to expose in client-side code

3. **Service Role Key** (`SUPABASE_SERVICE_ROLE_KEY`)
   - Found under "Project API keys" > "service_role" > "secret"
   - ⚠️ **KEEP THIS SECRET** - Never expose in client-side code
   - This key bypasses Row Level Security (RLS)

#### From Project Settings > Database:

- **Connection String**: You can use this for direct database access (optional)
- **Connection Pooling**: Useful for production (optional)

---

## 2. Setting Up the Database Schema

### Step 1: Open SQL Editor

1. In your Supabase dashboard, click **"SQL Editor"** in the left sidebar
2. Click **"New query"**

### Step 2: Run the Migration

1. Open the file `supabase/migrations/20251125000000_initial_schema.sql` in your project
2. Copy the entire contents
3. Paste into the Supabase SQL Editor
4. Click **"Run"** (or press `Cmd+Enter` / `Ctrl+Enter`)

### Step 3: Verify Tables Were Created

1. Go to **"Table Editor"** in the left sidebar
2. You should see these tables:
   - `profiles`
   - `invoices`
   - `invoice_addresses`
   - `payments`
   - `withdrawals`

### Step 4: Verify RLS Policies

1. Go to **"Authentication"** > **"Policies"**
2. You should see policies for each table ensuring users can only access their own data

---

## 3. Configuring Environment Variables

### Step 1: Create `.env.local` File

In your project root (`payflow/`), create a file named `.env.local`:

```bash
cp .env.local.example .env.local
```

### Step 2: Fill in Supabase Credentials

Open `.env.local` and add your Supabase values:

```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### Step 3: Add Blockfrost API Key

1. Go to [https://blockfrost.io](https://blockfrost.io)
2. Sign up for a free account
3. Create a new project (select **Preprod** for testnet)
4. Copy your API key
5. Add to `.env.local`:

```env
BLOCKFROST_API_KEY=preprodXXXXXXXXXXXXXXXXXXXXX
```

### Step 4: Generate Cardano Wallet Mnemonic

You need a 24-word BIP39 mnemonic for generating unique addresses. You have two options:

#### Option A: Generate New Mnemonic (Recommended for Development)

Use an online tool or run this in Node.js:

```javascript
const bip39 = require('bip39');
const mnemonic = bip39.generateMnemonic(256); // 24 words
console.log(mnemonic);
```

#### Option B: Use Existing Wallet Mnemonic

If you have a Cardano wallet, you can export its mnemonic (make sure it's a testnet wallet for development).

⚠️ **Security Warning**: 
- Never commit this mnemonic to git
- Use environment variables in production
- Store securely offline

Add to `.env.local`:

```env
CARDANO_MNEMONIC=word1 word2 word3 ... word24
```

### Step 5: Complete Other Environment Variables

```env
# Platform Configuration
NEXT_PUBLIC_PLATFORM_ADDRESS=addr_test1qz2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzer3jcu5d8ps7zex2k2xt3uqxgjqnnj83ws8lhrn648jjxtwq2ytjqp
NEXT_PUBLIC_NETWORK=preprod
NEXT_PUBLIC_APP_URL=http://localhost:3000

# HMAC Secret for invoice signing
HMAC_SECRET=your-secure-random-string-here

# Optional: Cron secret for payment monitoring
CRON_SECRET=another-secure-random-string-here
```

---

## 4. Understanding Payment Monitoring (Cron Job)

### What is Payment Monitoring?

Payment monitoring is a background process that:
1. **Checks pending invoices** for incoming Cardano payments
2. **Detects transactions** sent to invoice addresses
3. **Updates invoice status** automatically (pending → paid/partial)
4. **Records payment details** in the database
5. **Expires overdue invoices** automatically

### Why Do We Need It?

Since Cardano transactions happen on-chain, your app needs to:
- Poll blockchain data (via Blockfrost API) to detect payments
- Update the database when payments are received
- Notify users when invoices are paid

### How It Works

```
┌─────────────────┐
│  Cron Job       │  Runs every 1-5 minutes
│  (Scheduled)    │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  GET /api/cron/ │  Checks all pending invoices
│  check-payments │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Blockfrost API │  Query each invoice address
│  (Blockchain)   │  for UTXOs/transactions
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Update Database│  Mark invoices as paid
│  Record Payments│  Store transaction hashes
└─────────────────┘
```

---

## 5. Setting Up Payment Monitoring

### Option A: Vercel Cron Jobs (Recommended for Vercel Deployments)

If you're deploying to Vercel, add a `vercel.json` file in your project root:

```json
{
  "crons": [
    {
      "path": "/api/cron/check-payments",
      "schedule": "*/5 * * * *"
    }
  ]
}
```

**Schedule Explanation:**
- `*/5 * * * *` = Every 5 minutes
- `*/1 * * * *` = Every 1 minute (more frequent, uses more API calls)
- `0 * * * *` = Every hour (less frequent, may miss payments)

**Steps:**
1. Create `vercel.json` in project root
2. Add the cron configuration above
3. Deploy to Vercel
4. Vercel will automatically set up the cron job

### Option B: External Cron Service (For Other Hosting)

Use services like:
- **Cron-job.org** (free)
- **EasyCron** (free tier available)
- **GitHub Actions** (free for public repos)

**Example with cron-job.org:**
1. Sign up at [https://cron-job.org](https://cron-job.org)
2. Create a new cron job
3. Set URL: `https://your-domain.com/api/cron/check-payments`
4. Set schedule: Every 5 minutes
5. Add header: `Authorization: Bearer YOUR_CRON_SECRET` (if you set `CRON_SECRET`)

**Example with GitHub Actions:**

Create `.github/workflows/payment-monitor.yml`:

```yaml
name: Payment Monitor

on:
  schedule:
    - cron: '*/5 * * * *'  # Every 5 minutes
  workflow_dispatch:  # Allow manual trigger

jobs:
  check-payments:
    runs-on: ubuntu-latest
    steps:
      - name: Check Payments
        run: |
          curl -X GET \
            -H "Authorization: Bearer ${{ secrets.CRON_SECRET }}" \
            https://your-domain.com/api/cron/check-payments
```

### Option C: Manual Testing

You can manually trigger payment checks:

```bash
# Using curl
curl http://localhost:3000/api/cron/check-payments

# Or visit in browser
http://localhost:3000/api/cron/check-payments
```

---

## 6. Testing the Setup

### Step 1: Start Development Server

```bash
npm run dev
```

### Step 2: Create Test Account

1. Go to `http://localhost:3000/signup`
2. Create an account with your email
3. Verify email (check Supabase dashboard > Authentication > Users if needed)

### Step 3: Create Test Invoice

1. Go to `http://localhost:3000/dashboard/create`
2. Fill in invoice details:
   - Item Name: "Test Invoice"
   - Amount: "10"
   - Currency: "ADA"
3. Click "Create Invoice"
4. Verify a unique address was generated

### Step 4: Test Payment Monitoring

1. Send test ADA to the generated address (use a testnet faucet)
2. Wait a few minutes (or manually trigger `/api/cron/check-payments`)
3. Check the invoice status - it should update to "paid"

### Step 5: Test Withdrawal

1. Go to `http://localhost:3000/dashboard/withdrawals`
2. Select the paid invoice
3. Enter your withdrawal address
4. Click "Withdraw"
5. Verify transaction on Cardanoscan

---

## 7. Production Checklist

Before deploying to production:

- [ ] All environment variables set in hosting platform
- [ ] `CARDANO_MNEMONIC` stored securely (not in code)
- [ ] `SUPABASE_SERVICE_ROLE_KEY` kept secret
- [ ] Database migration run on production Supabase project
- [ ] Cron job configured for payment monitoring
- [ ] `NEXT_PUBLIC_NETWORK` set to `mainnet` (if using mainnet)
- [ ] Blockfrost API key for mainnet (if using mainnet)
- [ ] Test payment flow end-to-end
- [ ] Test withdrawal flow
- [ ] Monitor Blockfrost API usage limits
- [ ] Set up error monitoring (e.g., Sentry)

---

## 8. Troubleshooting

### Issue: "Failed to generate address"

**Solution:**
- Check `CARDANO_MNEMONIC` is set correctly (24 words)
- Verify `@emurgo/cardano-serialization-lib-nodejs` is installed
- Check server logs for detailed error

### Issue: "Payment not detected"

**Solution:**
- Verify Blockfrost API key is correct
- Check cron job is running
- Manually trigger `/api/cron/check-payments`
- Verify transaction exists on Cardanoscan
- Check invoice address matches payment address

### Issue: "Withdrawal failed"

**Solution:**
- Verify destination address is valid
- Check source address has sufficient balance
- Ensure at least 0.5 ADA available (for fees)
- Check Blockfrost API key has write permissions
- Verify network matches (testnet vs mainnet)

### Issue: "Database connection error"

**Solution:**
- Verify Supabase URL and keys are correct
- Check Supabase project is active (not paused)
- Verify RLS policies allow access
- Check service role key for admin operations

---

## 9. Additional Resources

- **Supabase Docs**: [https://supabase.com/docs](https://supabase.com/docs)
- **Blockfrost Docs**: [https://docs.blockfrost.io](https://docs.blockfrost.io)
- **Cardano Testnet Faucet**: [https://docs.cardano.org/cardano-testnets/tools/faucet/](https://docs.cardano.org/cardano-testnets/tools/faucet/)
- **Vercel Cron Docs**: [https://vercel.com/docs/cron-jobs](https://vercel.com/docs/cron-jobs)
- **Cardanoscan (Testnet)**: [https://preprod.cardanoscan.io](https://preprod.cardanoscan.io)

---

## 10. Support

If you encounter issues:

1. Check the troubleshooting section above
2. Review server logs (`npm run dev` terminal output)
3. Check Supabase dashboard > Logs
4. Verify all environment variables are set correctly
5. Test API endpoints manually with curl/Postman

---

**Last Updated**: 2025-01-XX  
**Version**: 1.0

