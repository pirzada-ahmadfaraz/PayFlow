# PayFlow - Cardano Payment Gateway

## Project Overview

**PayFlow** is a complete payment gateway solution for Cardano, enabling merchants to accept ADA payments with the same ease as traditional payment processors like Stripe. It provides a full-stack solution including merchant dashboard, API system, embeddable SDK, and automatic payment detection.

---

## Problem Statement

### Current Challenges in Cardano Payments:
1. **No Stripe-like Solution**: Merchants lack a simple, integrated payment gateway for Cardano
2. **Complex Integration**: Accepting crypto payments requires deep blockchain knowledge
3. **Manual Payment Tracking**: No automated system to detect and confirm on-chain payments
4. **Poor UX**: Existing solutions don't provide the smooth checkout experience users expect
5. **Limited Merchant Tools**: No dashboard for invoice management, analytics, or withdrawals

---

## Solution: PayFlow

PayFlow bridges the gap between traditional e-commerce and Cardano payments by providing:

### Core Features

#### 1. Merchant Dashboard
- **Invoice Management**: Create, track, and manage payment invoices
- **Real-time Payment Detection**: Automatic on-chain payment verification
- **Withdrawal System**: Easy withdrawal of received ADA to personal wallets
- **Analytics Overview**: Track payment volume, success rates, and trends

#### 2. API System (Stripe-like)
- **RESTful API**: Standard REST endpoints for programmatic access
- **API Key Management**: Test and Live key pairs for development/production
- **Checkout Sessions**: Create payment sessions with success/cancel URLs
- **Webhooks**: Real-time payment notifications to merchant endpoints

#### 3. Payment Page
- **QR Code Display**: Scannable QR for any Cardano wallet
- **Wallet Integration**: Direct payment via connected wallet (Nami, Eternl, etc.)
- **Real-time Status**: Live payment status updates (polling every 5s)
- **Auto-redirect**: Automatic redirect to merchant site after payment

#### 4. JavaScript SDK
- **Embeddable Buttons**: Drop-in payment buttons for any website
- **Hosted Checkout**: Redirect to PayFlow's secure payment page
- **Simple Integration**: Just include script and initialize with API key

---

## Technical Architecture

### Stack
- **Frontend**: Next.js 14, React, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes, Supabase (PostgreSQL)
- **Blockchain**: Cardano via Blockfrost API, MeshJS SDK
- **Authentication**: Supabase Auth with Magic Links

### Key Components

```
payflow/
├── app/
│   ├── dashboard/          # Merchant dashboard pages
│   │   ├── api-keys/       # API key management
│   │   ├── webhooks/       # Webhook configuration
│   │   ├── invoices/       # Invoice management
│   │   └── withdrawals/    # Withdrawal management
│   ├── pay/[id]/           # Payment page with QR & wallet
│   └── api/
│       ├── v1/             # Public API endpoints
│       │   ├── checkout/sessions/
│       │   ├── keys/
│       │   └── webhooks/
│       └── cron/           # Background jobs
├── lib/
│   ├── api/                # API utilities (auth, webhooks)
│   ├── supabase/           # Database client
│   └── address-generator/  # HD wallet address generation
└── components/
    └── ui/                 # Reusable UI components
```

### Database Schema

**Core Tables:**
- `profiles` - Merchant accounts with business info
- `invoices` - Payment invoices with status tracking
- `invoice_addresses` - Unique HD wallet addresses per invoice
- `checkout_sessions` - API-created payment sessions
- `api_keys` - Test/Live API key pairs
- `webhooks` - Merchant webhook endpoints
- `transactions` - On-chain transaction records

### Payment Flow

```
1. Merchant creates invoice/checkout session
         ↓
2. Unique HD wallet address generated
         ↓
3. Customer scans QR or pays via wallet
         ↓
4. PayFlow polls Blockfrost for transactions
         ↓
5. Payment detected → Invoice marked paid
         ↓
6. Webhook sent to merchant (if configured)
         ↓
7. Customer redirected to success URL
```

---

## API Reference

### Authentication
```bash
Authorization: Bearer sk_test_xxxxx
```

### Create Checkout Session
```bash
POST /api/v1/checkout/sessions
{
  "amount": 50.00,
  "currency": "ADA",
  "description": "Order #12345",
  "item_name": "Premium Package",
  "success_url": "https://store.com/success?session={CHECKOUT_SESSION_ID}",
  "cancel_url": "https://store.com/cart"
}
```

### Response
```json
{
  "id": "cs_xxxxx",
  "payment_url": "https://payflow.com/pay/inv_xxxxx",
  "payment_address": "addr1qxxxxx...",
  "amount": 50.00,
  "status": "pending"
}
```

### Webhook Events
- `checkout.session.completed` - Payment received
- `invoice.paid` - Invoice marked as paid
- `invoice.expired` - Invoice expired without payment

---

## Demo Store Integration

The project includes a fully functional demo e-commerce store demonstrating PayFlow integration:

### Features
- 4 products with USD pricing
- Shopping cart with local storage
- PayFlow checkout integration
- Order confirmation page

### Integration Code Example

```typescript
// Create checkout session
const response = await fetch('/api/checkout', {
  method: 'POST',
  body: JSON.stringify({
    items: cartItems,
    totalUsd: 99.99,
    totalAda: 285.71
  })
});

const { payment_url } = await response.json();

// Redirect to PayFlow
window.location.href = payment_url;
```

---

## Security Features

1. **HD Wallet Architecture**: Unique addresses per invoice prevent payment mixing
2. **API Key Hashing**: Secret keys stored as SHA-256 hashes
3. **Webhook Signatures**: HMAC-SHA256 signed webhook payloads
4. **Rate Limiting**: API request throttling per key
5. **Test/Live Modes**: Isolated environments for development

---

## Track 1 Alignment: Wallets as Daily Financial Hubs

PayFlow directly addresses the hackathon's Track 1 focus areas:

### "Wallet tools that make it easier for small businesses to accept payments"
- One-click checkout sessions
- No blockchain knowledge required
- Automatic payment detection
- Simple withdrawal process

### "Chat to pay flows"
- QR code generation for instant sharing
- Mobile-first payment page design
- Any wallet compatibility

### "Track or extend payments and/or receipts"
- Complete transaction history
- Invoice status tracking
- Webhook notifications for real-time updates
- Exportable payment records

---

## Competitive Advantages

| Feature | PayFlow | Traditional Crypto | Stripe |
|---------|---------|-------------------|--------|
| Cardano Native | Yes | Varies | No |
| Stripe-like API | Yes | No | Yes |
| No Custodial | Yes | Varies | No |
| Auto Detection | Yes | Manual | Yes |
| HD Wallet | Yes | Basic | N/A |
| Developer SDK | Yes | Limited | Yes |
| Self-Hosted | Yes | Varies | No |

---

## Getting Started

### Prerequisites
- Node.js 18+
- Supabase account
- Blockfrost API key

### Installation
```bash
# Clone repository
git clone https://github.com/your-repo/payflow

# Install dependencies
cd payflow && npm install

# Configure environment
cp .env.example .env.local
# Add your Supabase and Blockfrost keys

# Run database migrations
# (See api-guide.md for SQL)

# Start development server
npm run dev
```

### Environment Variables
```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_KEY=your_service_key
BLOCKFROST_API_KEY=your_blockfrost_key
CARDANO_NETWORK=preprod
```

---

## Team

**PayFlow** was built for the Cardano Hackathon to demonstrate the potential of Cardano as a viable payment network for everyday commerce.

---

## Links

- **Live Demo**: [PayFlow Dashboard]
- **Demo Store**: [Crypto Merch Store]
- **GitHub**: [Repository]
- **API Docs**: [Documentation]

---

## Conclusion

PayFlow transforms Cardano into a practical payment solution for merchants worldwide. By providing familiar tools (Stripe-like API, webhooks, SDK) with blockchain benefits (low fees, fast settlement, no chargebacks), PayFlow enables the next generation of commerce on Cardano.

**"Making Cardano payments as easy as swiping a card."**
