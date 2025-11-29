# PayFlow API Integration System

## Overview

A Stripe-like API system that allows merchants to integrate Cardano payments into their e-commerce stores, websites, and applications. The system provides API keys, embeddable payment buttons, webhooks, and a complete SDK for seamless integration.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           MERCHANT DASHBOARD                                 │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐        │
│  │ API Keys    │  │ Webhooks    │  │ Integration │  │ Analytics   │        │
│  │ Management  │  │ Config      │  │ Logs        │  │ & Reports   │        │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘        │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                            PAYFLOW API LAYER                                 │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐        │
│  │ /v1/payments│  │ /v1/invoices│  │ /v1/webhooks│  │ /v1/checkout│        │
│  │ Create/Get  │  │ CRUD        │  │ Register    │  │ Sessions    │        │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘        │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                    ┌─────────────────┼─────────────────┐
                    ▼                 ▼                 ▼
          ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
          │  JS SDK     │    │  REST API   │    │  Webhooks   │
          │  (Button)   │    │  (Direct)   │    │  (Callback) │
          └─────────────┘    └─────────────┘    └─────────────┘
                    │                 │                 │
                    ▼                 ▼                 ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         MERCHANT'S STORE/APP                                 │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  E-commerce Store (Shopify, WooCommerce, Custom)                    │   │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐               │   │
│  │  │ Product Page │  │ Cart         │  │ Checkout     │               │   │
│  │  │ [Pay w/ ADA] │  │              │  │ [PayFlow]    │               │   │
│  │  └──────────────┘  └──────────────┘  └──────────────┘               │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 1. Database Schema

### New Tables Required

```sql
-- API Keys table
CREATE TABLE api_keys (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,                    -- "Production Key", "Test Key"
  public_key VARCHAR(255) UNIQUE NOT NULL,       -- pk_live_xxxx or pk_test_xxxx
  secret_key_hash VARCHAR(255) NOT NULL,         -- Hashed secret key
  secret_key_prefix VARCHAR(12) NOT NULL,        -- sk_live_xxxx (first 12 chars for display)
  mode VARCHAR(20) DEFAULT 'test',               -- 'test' or 'live'
  permissions JSONB DEFAULT '["payments:create", "payments:read"]',
  rate_limit INTEGER DEFAULT 100,                -- Requests per minute
  last_used_at TIMESTAMP,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Webhook endpoints table
CREATE TABLE webhook_endpoints (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  url VARCHAR(500) NOT NULL,
  secret VARCHAR(255) NOT NULL,                  -- For signing webhook payloads
  events TEXT[] DEFAULT ARRAY['payment.completed', 'payment.failed'],
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Webhook delivery logs
CREATE TABLE webhook_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  webhook_endpoint_id UUID REFERENCES webhook_endpoints(id),
  event_type VARCHAR(100) NOT NULL,
  payload JSONB NOT NULL,
  response_status INTEGER,
  response_body TEXT,
  delivered_at TIMESTAMP,
  attempts INTEGER DEFAULT 0,
  next_retry_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

-- API request logs (for debugging & analytics)
CREATE TABLE api_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  api_key_id UUID REFERENCES api_keys(id),
  method VARCHAR(10) NOT NULL,
  endpoint VARCHAR(255) NOT NULL,
  request_body JSONB,
  response_status INTEGER,
  response_time_ms INTEGER,
  ip_address VARCHAR(45),
  user_agent TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Checkout sessions (for hosted checkout)
CREATE TABLE checkout_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  merchant_id UUID REFERENCES auth.users(id),
  api_key_id UUID REFERENCES api_keys(id),
  invoice_id UUID REFERENCES invoices(id),
  external_id VARCHAR(255),                      -- Merchant's order ID
  amount DECIMAL(20, 6) NOT NULL,
  currency VARCHAR(10) DEFAULT 'ADA',
  description TEXT,
  metadata JSONB,                                -- Custom data from merchant
  success_url VARCHAR(500),                      -- Redirect after payment
  cancel_url VARCHAR(500),                       -- Redirect on cancel
  status VARCHAR(50) DEFAULT 'pending',          -- pending, completed, expired
  expires_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_api_keys_public_key ON api_keys(public_key);
CREATE INDEX idx_api_keys_user_id ON api_keys(user_id);
CREATE INDEX idx_checkout_sessions_external_id ON checkout_sessions(external_id);
CREATE INDEX idx_webhook_logs_endpoint ON webhook_logs(webhook_endpoint_id);
```

---

## 2. API Key System

### Key Format
```
Public Key:  pk_live_a1b2c3d4e5f6g7h8i9j0...  (for client-side, safe to expose)
Secret Key:  sk_live_x1y2z3a4b5c6d7e8f9g0...  (server-side only, never expose)

Test Mode:   pk_test_... / sk_test_...
Live Mode:   pk_live_... / sk_live_...
```

### Key Generation Flow
```
1. User clicks "Create API Key" in dashboard
2. System generates:
   - Public key: pk_{mode}_{random_32_chars}
   - Secret key: sk_{mode}_{random_48_chars}
3. Secret key is hashed (bcrypt) and stored
4. Secret key shown ONCE to user (they must save it)
5. Only prefix stored for display: sk_live_xxxx...xxxx
```

### API Endpoints for Key Management

```
POST   /api/v1/keys           - Create new API key
GET    /api/v1/keys           - List all keys (masked)
DELETE /api/v1/keys/:id       - Revoke/delete key
POST   /api/v1/keys/:id/roll  - Roll (regenerate) secret key
```

---

## 3. Public API Endpoints

### Authentication
All API requests must include the secret key in the header:
```
Authorization: Bearer sk_live_xxxxxxxxxxxx
```

### Base URL
```
Production: https://payflow.app/api/v1
Test:       https://payflow.app/api/v1 (with test keys)
```

### Core Endpoints

#### Create Payment / Checkout Session
```http
POST /api/v1/checkout/sessions
Authorization: Bearer sk_live_xxxx

{
  "amount": 50.00,
  "currency": "ADA",
  "description": "Premium Subscription",
  "external_id": "order_12345",           // Your order ID
  "metadata": {
    "customer_email": "buyer@example.com",
    "product_id": "prod_abc123"
  },
  "success_url": "https://yourstore.com/success?session={CHECKOUT_SESSION_ID}",
  "cancel_url": "https://yourstore.com/cancel"
}

Response:
{
  "id": "cs_a1b2c3d4e5f6",
  "object": "checkout.session",
  "payment_url": "https://payflow.app/pay/cs_a1b2c3d4e5f6",
  "qr_code_url": "https://payflow.app/api/v1/checkout/cs_a1b2c3d4e5f6/qr",
  "amount": 50.00,
  "currency": "ADA",
  "status": "pending",
  "payment_address": "addr1qxy...",
  "expires_at": "2024-01-15T12:00:00Z",
  "created_at": "2024-01-15T11:00:00Z"
}
```

#### Get Payment Status
```http
GET /api/v1/checkout/sessions/:id
Authorization: Bearer sk_live_xxxx

Response:
{
  "id": "cs_a1b2c3d4e5f6",
  "status": "completed",           // pending, completed, expired, cancelled
  "payment_status": "paid",        // unpaid, paid, overpaid, partial
  "amount_received": 50.00,
  "tx_hash": "abc123...",
  "paid_at": "2024-01-15T11:30:00Z"
}
```

#### List Payments
```http
GET /api/v1/checkout/sessions?limit=10&status=completed
Authorization: Bearer sk_live_xxxx

Response:
{
  "object": "list",
  "data": [...],
  "has_more": true,
  "total_count": 150
}
```

#### Create Direct Invoice (Alternative)
```http
POST /api/v1/invoices
Authorization: Bearer sk_live_xxxx

{
  "amount": 25.50,
  "currency": "ADA",
  "item_name": "Digital Download",
  "memo": "Order #12345",
  "expires_in": 3600,              // Seconds until expiry
  "recipient_email": "customer@example.com"
}
```

---

## 4. JavaScript SDK / Payment Button

### Installation
```html
<!-- Add to your page -->
<script src="https://js.payflow.app/v1/payflow.js"></script>
```

### Quick Integration (Payment Button)
```html
<div id="payflow-button"></div>

<script>
  PayFlow.init({
    publicKey: 'pk_live_xxxxxxxxxxxx'
  });

  PayFlow.createButton('#payflow-button', {
    amount: 50.00,
    currency: 'ADA',
    description: 'Premium Plan',
    metadata: {
      orderId: 'order_123',
      customerId: 'cust_456'
    },
    onSuccess: function(payment) {
      console.log('Payment successful!', payment.tx_hash);
      // Redirect or update UI
      window.location.href = '/thank-you?tx=' + payment.tx_hash;
    },
    onError: function(error) {
      console.error('Payment failed:', error);
    },
    onCancel: function() {
      console.log('Payment cancelled');
    }
  });
</script>
```

### Programmatic Checkout
```javascript
PayFlow.init({ publicKey: 'pk_live_xxxx' });

// Open checkout modal
PayFlow.checkout({
  amount: 100.00,
  currency: 'ADA',
  description: 'Annual Subscription',
  customerEmail: 'user@example.com',
  metadata: { plan: 'annual' }
}).then(payment => {
  // Payment completed
  verifyPaymentOnServer(payment.session_id);
}).catch(error => {
  // Handle error or cancellation
});
```

### Button Customization
```javascript
PayFlow.createButton('#pay-btn', {
  amount: 50,
  style: {
    theme: 'dark',           // 'light', 'dark', 'auto'
    size: 'large',           // 'small', 'medium', 'large'
    shape: 'rounded',        // 'square', 'rounded', 'pill'
    label: 'Pay with Cardano' // Custom label
  }
});
```

---

## 5. Webhooks

### Supported Events
```
payment.created      - New payment session created
payment.pending      - Waiting for blockchain confirmation
payment.completed    - Payment confirmed (1+ confirmations)
payment.failed       - Payment failed or expired
payment.overpaid     - Customer paid more than required
payment.underpaid    - Partial payment received
```

### Webhook Payload
```json
{
  "id": "evt_1234567890",
  "object": "event",
  "type": "payment.completed",
  "created": 1705312800,
  "data": {
    "object": {
      "id": "cs_a1b2c3d4e5f6",
      "object": "checkout.session",
      "amount": 50.00,
      "amount_received": 50.00,
      "currency": "ADA",
      "status": "completed",
      "tx_hash": "abc123def456...",
      "external_id": "order_12345",
      "metadata": {
        "customer_email": "buyer@example.com"
      },
      "paid_at": "2024-01-15T11:30:00Z"
    }
  }
}
```

### Webhook Signature Verification
```javascript
// Node.js example
const crypto = require('crypto');

function verifyWebhookSignature(payload, signature, secret) {
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');

  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(`sha256=${expectedSignature}`)
  );
}

// In your webhook handler
app.post('/webhooks/payflow', (req, res) => {
  const signature = req.headers['x-payflow-signature'];
  const isValid = verifyWebhookSignature(
    JSON.stringify(req.body),
    signature,
    process.env.PAYFLOW_WEBHOOK_SECRET
  );

  if (!isValid) {
    return res.status(401).send('Invalid signature');
  }

  // Process the webhook
  const event = req.body;
  switch (event.type) {
    case 'payment.completed':
      // Fulfill the order
      break;
    case 'payment.failed':
      // Handle failure
      break;
  }

  res.status(200).send('OK');
});
```

---

## 6. Implementation Plan

### Phase 1: Core API Infrastructure (Priority: High)

#### 1.1 Database Setup
- [ ] Create migration for new tables (api_keys, webhook_endpoints, etc.)
- [ ] Add RLS policies for security
- [ ] Create indexes for performance

#### 1.2 API Key Management
- [ ] `POST /api/v1/keys` - Generate new API key
- [ ] `GET /api/v1/keys` - List keys (masked)
- [ ] `DELETE /api/v1/keys/:id` - Revoke key
- [ ] Dashboard UI for key management

#### 1.3 API Authentication Middleware
- [ ] Create middleware to validate API keys
- [ ] Rate limiting per API key
- [ ] Request logging

### Phase 2: Payment API Endpoints

#### 2.1 Checkout Sessions
- [ ] `POST /api/v1/checkout/sessions` - Create checkout
- [ ] `GET /api/v1/checkout/sessions/:id` - Get status
- [ ] `GET /api/v1/checkout/sessions` - List sessions
- [ ] Auto-generate payment addresses for API-created sessions

#### 2.2 Public Payment Page
- [ ] `/pay/:session_id` - Hosted checkout page
- [ ] QR code generation endpoint
- [ ] Real-time status updates via polling

### Phase 3: JavaScript SDK

#### 3.1 SDK Development
- [ ] Create `payflow.js` SDK
- [ ] Payment button component
- [ ] Checkout modal/popup
- [ ] Event callbacks (onSuccess, onError, onCancel)

#### 3.2 CDN Hosting
- [ ] Host SDK on CDN (Vercel Edge)
- [ ] Version management (v1, v2, etc.)

### Phase 4: Webhooks

#### 4.1 Webhook System
- [ ] `POST /api/v1/webhooks` - Register endpoint
- [ ] `GET /api/v1/webhooks` - List endpoints
- [ ] `DELETE /api/v1/webhooks/:id` - Remove endpoint
- [ ] Webhook delivery with retry logic

#### 4.2 Event Triggers
- [ ] Trigger webhooks on payment status changes
- [ ] Signature generation for security
- [ ] Delivery logging and retry queue

### Phase 5: Dashboard & Developer Tools

#### 5.1 API Dashboard Section
- [ ] API keys management page
- [ ] Webhook configuration UI
- [ ] Request logs viewer
- [ ] Test mode toggle

#### 5.2 Developer Documentation
- [ ] API reference docs
- [ ] Integration guides
- [ ] Code examples (Node.js, Python, PHP)
- [ ] Postman collection

---

## 7. File Structure

```
/app
  /api
    /v1
      /keys
        route.ts              # API key management
      /checkout
        /sessions
          route.ts            # Create/list sessions
          /[id]
            route.ts          # Get session status
            /qr
              route.ts        # Generate QR code
      /webhooks
        route.ts              # Webhook management
        /deliver
          route.ts            # Internal webhook delivery
      /invoices
        route.ts              # Direct invoice API
  /dashboard
    /api-keys
      page.tsx                # API keys management UI
    /webhooks
      page.tsx                # Webhook configuration UI
    /logs
      page.tsx                # API request logs
/lib
  /api
    auth.ts                   # API key validation middleware
    rate-limit.ts             # Rate limiting logic
    webhook.ts                # Webhook delivery utilities
/public
  /sdk
    payflow.js                # JavaScript SDK
    payflow.min.js            # Minified version
```

---

## 8. Security Considerations

### API Key Security
- Secret keys hashed with bcrypt before storage
- Keys only shown once at creation
- Automatic key rotation recommendations
- IP allowlist option for production keys

### Rate Limiting
- 100 requests/minute per API key (default)
- Configurable limits per merchant plan
- 429 Too Many Requests response with retry-after header

### Webhook Security
- HMAC SHA-256 signatures on all webhooks
- Timestamp validation (reject old webhooks)
- TLS/HTTPS required for webhook endpoints

### CORS Policy
- Public key endpoints allow CORS (for JS SDK)
- Secret key endpoints block CORS (server-only)

---

## 9. Example Integration: Shopify-like Store

### Backend (Node.js/Express)
```javascript
const express = require('express');
const PayFlow = require('payflow-node');

const payflow = new PayFlow('sk_live_xxxx');
const app = express();

// Create checkout when customer clicks "Pay with ADA"
app.post('/create-checkout', async (req, res) => {
  const { cartItems, customerId } = req.body;
  const total = calculateTotal(cartItems);

  const session = await payflow.checkout.sessions.create({
    amount: total,
    currency: 'ADA',
    description: `Order for ${cartItems.length} items`,
    external_id: `order_${Date.now()}`,
    metadata: {
      customer_id: customerId,
      items: cartItems
    },
    success_url: 'https://mystore.com/success?session={CHECKOUT_SESSION_ID}',
    cancel_url: 'https://mystore.com/cart'
  });

  res.json({ checkoutUrl: session.payment_url });
});

// Webhook handler
app.post('/webhooks/payflow', express.raw({ type: 'application/json' }), (req, res) => {
  const sig = req.headers['x-payflow-signature'];

  try {
    const event = payflow.webhooks.constructEvent(req.body, sig, webhookSecret);

    if (event.type === 'payment.completed') {
      const session = event.data.object;
      fulfillOrder(session.external_id, session.metadata);
    }

    res.status(200).send('OK');
  } catch (err) {
    res.status(400).send(`Webhook Error: ${err.message}`);
  }
});
```

### Frontend (HTML + JS SDK)
```html
<!DOCTYPE html>
<html>
<head>
  <title>Checkout - My Store</title>
  <script src="https://js.payflow.app/v1/payflow.js"></script>
</head>
<body>
  <h1>Complete Your Purchase</h1>
  <p>Total: <span id="total">50.00</span> ADA</p>

  <div id="payflow-button"></div>

  <script>
    PayFlow.init({ publicKey: 'pk_live_xxxx' });

    PayFlow.createButton('#payflow-button', {
      amount: 50.00,
      currency: 'ADA',
      description: 'Your Order',
      style: {
        theme: 'dark',
        size: 'large'
      },
      onSuccess: function(payment) {
        window.location.href = '/order-confirmed?tx=' + payment.tx_hash;
      }
    });
  </script>
</body>
</html>
```

---

## 10. Demo Store for Hackathon

For the hackathon presentation, create a simple demo store:

### Demo Store Features
1. **Product catalog** - 3-5 sample products
2. **Shopping cart** - Add/remove items
3. **Checkout page** - Integrated PayFlow button
4. **Order confirmation** - Show payment details
5. **Webhook handler** - Update order status

### Demo Flow
```
1. User browses products → Adds to cart
2. User clicks "Checkout with ADA"
3. PayFlow modal/redirect opens
4. User scans QR with Cardano wallet
5. Payment confirmed → Redirect to success page
6. Webhook updates order status in background
```

---

## Summary

This API integration system provides:

1. **API Keys** - Secure key pair system (public/secret) for authentication
2. **REST API** - Full CRUD operations for payments and invoices
3. **JS SDK** - Easy-to-embed payment buttons and checkout modals
4. **Webhooks** - Real-time payment notifications with signatures
5. **Dashboard** - Merchant tools for key management and logs

The system mirrors Stripe's developer experience, making it familiar and easy to adopt for developers already experienced with payment integrations.
