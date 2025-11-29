# Demo Store - PayFlow Integration Example

This is a demo e-commerce store that demonstrates how to integrate PayFlow for Cardano payments.

## Features

- 4 sample products with USD pricing
- Shopping cart with localStorage persistence
- PayFlow checkout integration
- Success page after payment

## Setup

### 1. Install Dependencies

```bash
cd demo-store
npm install
```

### 2. Configure Environment

Edit `.env.local` with your PayFlow API keys:

```env
# Get these from PayFlow Dashboard -> API Keys
NEXT_PUBLIC_PAYFLOW_PUBLIC_KEY=pk_test_your_public_key
PAYFLOW_SECRET_KEY=sk_test_your_secret_key

# PayFlow API URL (your PayFlow instance)
NEXT_PUBLIC_PAYFLOW_API_URL=http://localhost:3000
```

### 3. Run Both Servers

**Terminal 1 - PayFlow (port 3000):**
```bash
cd payflow
npm run dev
```

**Terminal 2 - Demo Store (port 3001):**
```bash
cd demo-store
npm run dev
```

### 4. Test the Integration

1. Open http://localhost:3001
2. Add products to cart
3. Click "Pay with Cardano"
4. You'll be redirected to PayFlow payment page
5. Scan QR with your Cardano wallet
6. Payment confirms -> redirected to success page

## File Structure

```
demo-store/
├── app/
│   ├── page.tsx           # Homepage with products
│   ├── cart/page.tsx      # Shopping cart
│   ├── success/page.tsx   # Payment success page
│   ├── api/checkout/      # Checkout API (calls PayFlow)
│   ├── layout.tsx
│   └── globals.css
├── components/
│   ├── Header.tsx         # Navigation with cart icon
│   └── ProductCard.tsx    # Product display card
├── lib/
│   ├── products.ts        # Product data & USD-to-ADA conversion
│   └── cart-context.tsx   # Cart state management
└── .env.local             # Configuration
```

## How the Integration Works

1. **Cart Page** - User clicks "Pay with Cardano"
2. **API Route** (`/api/checkout`) - Creates PayFlow checkout session:
   ```js
   POST /api/v1/checkout/sessions
   {
     amount: 85.69,  // ADA amount
     currency: "ADA",
     description: "Order: 1x T-Shirt, 2x Mug",
     success_url: "http://localhost:3001/success?order=xxx",
     cancel_url: "http://localhost:3001/cart"
   }
   ```
3. **PayFlow** - Returns payment URL with QR code
4. **User** - Scans QR, pays with Cardano wallet
5. **PayFlow** - Confirms payment on blockchain
6. **Redirect** - User sent to success page

## Production Deployment

1. Deploy PayFlow to Vercel/your server
2. Deploy Demo Store to Vercel
3. Update `NEXT_PUBLIC_PAYFLOW_API_URL` to production URL
4. Create **live** API keys (not test keys)
5. Update `.env.local` with live keys
