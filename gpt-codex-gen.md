# PayFlow - Supabase-Powered Invoice System

## Implementation Summary

This document outlines the complete implementation of a Cardano payment invoice system with user authentication, unique address generation per invoice, and withdrawal functionality.

---

## 1. Supabase Setup & Schema

### Environment Configuration
Created `.env.local.example` with required variables:
- `NEXT_PUBLIC_SUPABASE_URL` - Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Public anon key
- `SUPABASE_SERVICE_ROLE_KEY` - Server-side service key
- `CARDANO_MNEMONIC` - 24-word BIP39 mnemonic for address generation
- `BLOCKFROST_API_KEY` - For blockchain queries

### Supabase Client Helpers
- `lib/supabase/browser.ts` - Browser client using `@supabase/ssr`
- `lib/supabase/server.ts` - Server client with cookie handling
- `lib/supabase/middleware.ts` - Session refresh and route protection
- `lib/supabase/types.ts` - TypeScript types for database schema

### Database Schema (`supabase/migrations/20251125000000_initial_schema.sql`)

**Tables:**
1. **profiles** - User metadata (email, display_name, business_name, default_wallet_address)
2. **invoices** - Invoice details (amount, currency, memo, item_name, status, expires_at)
3. **invoice_addresses** - Unique Cardano address per invoice (address, derivation_path, derivation_index)
4. **payments** - Incoming transactions (tx_hash, amount, status, confirmations)
5. **withdrawals** - Fund withdrawal records (destination_address, amount, tx_hash, status)

**Features:**
- Auto-incrementing invoice numbers per user via `get_next_invoice_number()` function
- Auto-create profile on user signup via trigger
- Row Level Security (RLS) policies for data isolation
- Auto-update `updated_at` timestamps

---

## 2. Auth Flow & Protected Routes

### Authentication Pages
- `app/(auth)/login/page.tsx` - Email/password + magic link login
- `app/(auth)/signup/page.tsx` - Account registration with business name
- `app/auth/callback/route.ts` - OAuth callback handler

### Session Management
- `middleware.ts` - Protects `/dashboard/*` routes, redirects unauthenticated users
- `components/providers/SupabaseProvider.tsx` - React context for auth state
- Updated `ClientProviders.tsx` to wrap app with SupabaseProvider

### Header Updates
- `components/Header.tsx` - Dynamic auth links (Sign In / Dashboard based on session)

---

## 3. Invoice Creation & Management UI

### API Routes
- `POST /api/invoices` - Create invoice with auto-generated address
- `GET /api/invoices` - List user's invoices with filtering
- `GET /api/invoices/[id]` - Get invoice details
- `PATCH /api/invoices/[id]` - Update invoice status
- `DELETE /api/invoices/[id]` - Delete invoice

### Dashboard Pages
- `app/dashboard/page.tsx` - Overview with stats and quick actions
- `app/dashboard/invoices/page.tsx` - Invoice list with status filters
- `app/dashboard/invoices/[id]/page.tsx` - Invoice detail with QR code, payments, actions
- `app/dashboard/create/page.tsx` - Create new invoice form
- `app/dashboard/settings/page.tsx` - User profile management
- `app/dashboard/layout.tsx` - Protected layout with navigation

### Public Payment Page
- `app/pay/[id]/page.tsx` - Server component with metadata
- `app/pay/[id]/PaymentClient.tsx` - Payment UI with QR code and wallet integration

---

## 4. Deterministic Address Generation Service

### Implementation (`lib/address-generator.ts`)

**Key Functions:**
- `initializeSystemWallet()` - Load/create BIP39 mnemonic
- `generateUniqueAddress(invoiceId, invoiceNumber, userId)` - Generate unique address
- `getPrivateKeyForInvoice(invoiceNumber, userId)` - Retrieve private key for signing
- `isValidCardanoAddress(address)` - Validate address format

**Derivation Formula:**
```
addressIndex = (sha256(userId) % 10000) * 100000 + invoiceNumber
derivationPath = m/1852'/1815'/0'/0/{addressIndex}
```

**Security:**
- Mnemonic stored in `CARDANO_MNEMONIC` env var (production)
- Fallback to `.wallet-keys.json` file (development only)
- `.gitignore` updated to exclude wallet files

### Address API Route
- `POST /api/invoices/[id]/address` - Generate and store address for invoice
- `GET /api/invoices/[id]/address` - Retrieve existing address

---

## 5. Withdrawal & Monitoring Hooks

### Blockfrost Wrapper (`lib/blockfrost.ts`)
- `getAddressInfo(address)` - Get address balance
- `getAddressUtxos(address)` - Get UTXOs for transaction building
- `getAddressTransactions(address)` - Get transaction history
- `getTransaction(txHash)` - Get transaction details
- `submitTransaction(txCbor)` - Submit signed transaction
- `checkAddressForPayments(address)` - Check for incoming payments

### Withdrawal API
- `POST /api/invoices/[id]/withdraw` - Withdraw funds to destination address
  - Validates ownership
  - Retrieves private key
  - Builds and signs transaction
  - Submits via Blockfrost
  - Records withdrawal in database
- `GET /api/invoices/[id]/withdraw` - Check available balance

### Payment Monitoring Cron
- `GET /api/cron/check-payments` - Poll pending invoices for payments
  - Checks each pending invoice address
  - Records new payments
  - Updates invoice status (paid/partial)
  - Expires overdue invoices

### Withdrawals UI
- `app/dashboard/withdrawals/page.tsx`
  - Select multiple paid invoices
  - Enter destination address
  - View withdrawal history

---

## 6. File Structure

```
payflow/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   └── signup/page.tsx
│   ├── api/
│   │   ├── invoices/
│   │   │   ├── route.ts
│   │   │   └── [id]/
│   │   │       ├── route.ts
│   │   │       ├── address/route.ts
│   │   │       └── withdraw/route.ts
│   │   └── cron/
│   │       └── check-payments/route.ts
│   ├── auth/callback/route.ts
│   ├── dashboard/
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── create/page.tsx
│   │   ├── invoices/
│   │   │   ├── page.tsx
│   │   │   └── [id]/page.tsx
│   │   ├── withdrawals/page.tsx
│   │   └── settings/page.tsx
│   └── pay/[id]/
│       ├── page.tsx
│       └── PaymentClient.tsx
├── components/
│   ├── dashboard/DashboardNav.tsx
│   ├── providers/
│   │   ├── ClientProviders.tsx
│   │   └── SupabaseProvider.tsx
│   └── Header.tsx
├── lib/
│   ├── supabase/
│   │   ├── browser.ts
│   │   ├── server.ts
│   │   ├── middleware.ts
│   │   └── types.ts
│   ├── address-generator.ts
│   ├── blockfrost.ts
│   └── ... (existing files)
├── supabase/
│   └── migrations/
│       └── 20251125000000_initial_schema.sql
├── middleware.ts
└── .env.local.example
```

---

## 7. Dependencies Added

```json
{
  "@supabase/supabase-js": "^2.x",
  "@supabase/ssr": "^0.x",
  "@emurgo/cardano-serialization-lib-nodejs": "^15.x",
  "bip39": "^3.x"
}
```

---

## 8. Setup Instructions

1. **Create Supabase Project**
   - Go to supabase.com and create a new project
   - Copy URL and keys to `.env.local`

2. **Run Database Migration**
   - Go to SQL Editor in Supabase dashboard
   - Execute `supabase/migrations/20251125000000_initial_schema.sql`

3. **Configure Environment**
   - Copy `.env.local.example` to `.env.local`
   - Fill in all required values
   - Generate a 24-word mnemonic for `CARDANO_MNEMONIC`

4. **Install Dependencies**
   ```bash
   npm install
   ```

5. **Run Development Server**
   ```bash
   npm run dev
   ```

6. **Set Up Payment Monitoring (Production)**
   - Add cron job to Vercel or similar
   - Call `/api/cron/check-payments` every 1-5 minutes

---

## 9. Security Considerations

1. **Wallet Keys**
   - Never commit mnemonic to git
   - Use environment variables in production
   - Consider HSM for high-value deployments

2. **Database Security**
   - RLS policies ensure user data isolation
   - Service role key only used server-side

3. **Address Generation**
   - Deterministic derivation ensures recoverability
   - Each invoice gets unique address
   - Private keys derivable for withdrawals

---

## 10. Future Enhancements

- Email notifications for payments
- Webhook integrations
- Multi-currency withdrawals
- Recurring invoices
- API keys for programmatic access
- Mainnet deployment with proper key management

