# PayFlow - Stripe for Cardano

> Accept crypto payments instantly with shareable payment links. Full invoice management with unique addresses per invoice.

Built for the Cardano Hackathon 2025.

## Features

- **User Authentication**: Sign up/login with email (Supabase Auth)
- **Invoice Management**: Create, track, and manage invoices with a dashboard
- **Unique Addresses**: Each invoice gets a deterministic Cardano address
- **Payment Monitoring**: Automatic detection of incoming payments
- **Withdrawals**: Batch withdraw funds from multiple invoices to your wallet
- **Stablecoin Support**: Accept ADA and USDM (fiat-backed stablecoin)
- **Non-Custodial**: You control the keys, withdraw anytime
- **Tamper-Proof**: HMAC signatures prevent invoice manipulation

## Tech Stack

- **Frontend**: Next.js 14 (App Router)
- **Backend**: Supabase (Auth + PostgreSQL)
- **Cardano SDK**: MeshJS + @emurgo/cardano-serialization-lib
- **Styling**: Tailwind CSS
- **OG Images**: @vercel/og
- **Network**: Cardano Preprod Testnet (configurable for Mainnet)

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn
- A Supabase project ([Create one free](https://supabase.com))
- Blockfrost API key ([Get one free](https://blockfrost.io))
- A Cardano wallet browser extension (Nami, Eternl, or Flint)

### Installation

1. Clone the repository:
```bash
git clone https://github.com/yourusername/payflow.git
cd payflow
```

2. Install dependencies:
```bash
npm install
```

3. Create environment file:
```bash
cp .env.local.example .env.local
```

4. Edit `.env.local` with your configuration:
```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Blockfrost
BLOCKFROST_API_KEY=preprodXXXXXXXXXXXXXXXXXXXXX

# Cardano Wallet (24-word mnemonic for address generation)
CARDANO_MNEMONIC=your 24 word mnemonic phrase here

# Platform
NEXT_PUBLIC_PLATFORM_ADDRESS=addr_test1qz...your-platform-wallet
NEXT_PUBLIC_NETWORK=preprod
HMAC_SECRET=your-secret-key-change-in-production
```

5. Set up the database:
   - Go to your Supabase dashboard
   - Navigate to SQL Editor
   - Run the migration file: `supabase/migrations/20251125000000_initial_schema.sql`

6. Run the development server:
```bash
npm run dev
```

7. Open [http://localhost:3000](http://localhost:3000)

## Usage

### For Merchants

1. **Sign Up**: Create an account with your email
2. **Create Invoice**: Go to Dashboard > Create Invoice
   - Enter item name, amount, and currency
   - A unique Cardano address is generated automatically
3. **Share Link**: Copy the payment link or QR code
4. **Track Payments**: View payment status in the dashboard
5. **Withdraw Funds**: Go to Withdrawals to transfer funds to your wallet

### For Customers

1. Open the payment link
2. Scan QR code with a Cardano wallet app, or
3. Connect your wallet and click "Pay"
4. Sign the transaction
5. Wait for confirmation

## Architecture

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   Merchant      │────▶│   PayFlow App    │────▶│    Customer     │
│   Dashboard     │     │   (Next.js)      │     │    Payment      │
└─────────────────┘     └──────────────────┘     └─────────────────┘
        │                        │                        │
        ▼                        ▼                        ▼
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│ Create Invoice  │     │   Supabase DB    │     │ Send to Unique  │
│ Generate Addr   │     │   (Invoices)     │     │ Invoice Address │
└─────────────────┘     └──────────────────┘     └─────────────────┘
        │                        │                        │
        ▼                        ▼                        ▼
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│ HD Wallet       │     │ Blockfrost API   │     │ Payment Detected│
│ Derivation      │     │ (Monitoring)     │     │ Invoice Updated │
└─────────────────┘     └──────────────────┘     └─────────────────┘
```

### Address Generation

Each invoice gets a unique Cardano address derived from a master wallet:

```
Address Index = (UserIdHash % 10000) * 100000 + InvoiceNumber
Derivation Path: m/1852'/1815'/0'/0/{addressIndex}
```

This ensures:
- Deterministic: Same invoice always gets same address
- Unique: Each invoice has its own address
- Recoverable: Private keys can be derived for withdrawals

### Database Schema

- **profiles**: User accounts and preferences
- **invoices**: Invoice details (amount, currency, status)
- **invoice_addresses**: Unique Cardano addresses per invoice
- **payments**: Incoming payment transactions
- **withdrawals**: Withdrawal history

## API Routes

| Route | Method | Description |
|-------|--------|-------------|
| `/api/invoices` | GET | List user's invoices |
| `/api/invoices` | POST | Create new invoice |
| `/api/invoices/[id]` | GET | Get invoice details |
| `/api/invoices/[id]` | PATCH | Update invoice status |
| `/api/invoices/[id]/address` | POST | Generate address for invoice |
| `/api/invoices/[id]/withdraw` | POST | Withdraw funds from invoice |
| `/api/cron/check-payments` | GET | Poll for incoming payments |

## Deployment

### Deploy to Vercel

1. Push your code to GitHub
2. Import project in Vercel
3. Add environment variables
4. Deploy!

### Set Up Cron Job (Payment Monitoring)

Add to `vercel.json`:
```json
{
  "crons": [{
    "path": "/api/cron/check-payments",
    "schedule": "*/5 * * * *"
  }]
}
```

## Security

- **Wallet Keys**: Store mnemonic in environment variable, never commit
- **RLS Policies**: Users can only access their own data
- **HMAC Signatures**: Prevent invoice tampering
- **Non-Custodial**: Funds stay in unique addresses until withdrawn

### Important Security Notes

1. **NEVER commit `.wallet-keys.json`** - it contains your master keys
2. Use environment variables for production
3. Back up your mnemonic securely offline
4. Consider using a hardware wallet for mainnet

## Testing

### Get Preprod ADA

1. Visit the [Cardano Faucet](https://docs.cardano.org/cardano-testnets/tools/faucet/)
2. Enter your Preprod wallet address
3. Request test ADA

### Test Wallets

- [Nami](https://namiwallet.io/) - Lightweight, easy to use
- [Eternl](https://eternl.io/) - Feature-rich
- [Flint](https://flint-wallet.com/) - Mobile-friendly

## Roadmap

- [x] User authentication
- [x] Invoice management dashboard
- [x] Unique address generation per invoice
- [x] Payment monitoring
- [x] Batch withdrawals
- [ ] Email/webhook notifications
- [ ] Multi-asset basket invoices
- [ ] Discount code support
- [ ] PDF receipt generation
- [ ] Mainnet deployment

## License

MIT

## Acknowledgments

- [MeshJS](https://meshjs.dev/) - Cardano SDK
- [Blockfrost](https://blockfrost.io/) - Cardano API
- [Supabase](https://supabase.com/) - Backend as a Service
- [@emurgo/cardano-serialization-lib](https://github.com/Emurgo/cardano-serialization-lib) - Cardano crypto
- Cardano Community

---

Built with love for the Cardano Hackathon 2025
