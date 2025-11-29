import { HMAC_SECRET, PLATFORM_FEE, AssetKey } from "./constants";
import { generateNonce } from "./utils";

/**
 * Invoice payload structure
 * Using short keys to minimize URL length
 */
export interface InvoicePayload {
  r: string;      // recipient address
  a: string;      // amount (string for precision)
  c: AssetKey;    // currency ("ADA" or "USDM")
  m: string;      // memo/order ID
  exp: number;    // expiry timestamp (0 = never)
  n: string;      // nonce (8 chars)
  f: number;      // fee percentage (0.01 = 1%)
  l?: string;     // optional label/merchant name
}

/**
 * Decoded invoice with validation status
 */
export interface DecodedInvoice {
  payload: InvoicePayload;
  isValid: boolean;
  isExpired: boolean;
  error?: string;
}

/**
 * Base64 URL-safe encoding
 */
function base64UrlEncode(str: string): string {
  // Browser-compatible base64
  const base64 = btoa(unescape(encodeURIComponent(str)));
  // Make URL-safe
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Base64 URL-safe decoding
 */
function base64UrlDecode(str: string): string {
  // Restore standard base64
  let base64 = str.replace(/-/g, "+").replace(/_/g, "/");
  // Add padding if needed
  while (base64.length % 4) {
    base64 += "=";
  }
  return decodeURIComponent(escape(atob(base64)));
}

/**
 * HMAC-SHA256 signing using Web Crypto API
 */
async function hmacSign(secret: string, message: string): Promise<string> {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(secret);
  const messageData = encoder.encode(message);
  
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  
  const signature = await crypto.subtle.sign("HMAC", cryptoKey, messageData);
  
  // Convert to base64 and truncate for shorter URLs
  const hashArray = Array.from(new Uint8Array(signature));
  const hashBase64 = btoa(String.fromCharCode(...hashArray));
  
  // Return first 12 chars for URL brevity while maintaining security
  return hashBase64.slice(0, 12).replace(/\+/g, "-").replace(/\//g, "_");
}

/**
 * Verify HMAC signature
 */
async function hmacVerify(secret: string, message: string, signature: string): Promise<boolean> {
  const expectedSig = await hmacSign(secret, message);
  return expectedSig === signature;
}

/**
 * Create a new invoice payload
 */
export function createInvoicePayload(params: {
  recipientAddress: string;
  amount: string;
  currency: AssetKey;
  memo: string;
  expiryMs?: number;
  merchantLabel?: string;
}): InvoicePayload {
  const { recipientAddress, amount, currency, memo, expiryMs = 0, merchantLabel } = params;
  
  return {
    r: recipientAddress,
    a: amount,
    c: currency,
    m: memo,
    exp: expiryMs > 0 ? Date.now() + expiryMs : 0,
    n: generateNonce(),
    f: PLATFORM_FEE,
    ...(merchantLabel && { l: merchantLabel }),
  };
}

/**
 * Encode invoice payload to URL query string
 * Returns: q=<base64-encoded-payload>&s=<hmac-signature>
 */
export async function encodeInvoice(payload: InvoicePayload): Promise<string> {
  const jsonStr = JSON.stringify(payload);
  const q = base64UrlEncode(jsonStr);
  const s = await hmacSign(HMAC_SECRET, q);
  
  return `q=${encodeURIComponent(q)}&s=${encodeURIComponent(s)}`;
}

/**
 * Generate full payment URL
 */
export async function generatePaymentUrl(
  payload: InvoicePayload,
  baseUrl: string = typeof window !== "undefined" ? window.location.origin : ""
): Promise<string> {
  const queryString = await encodeInvoice(payload);
  return `${baseUrl}/pay?${queryString}`;
}

/**
 * Decode and validate invoice from URL parameters
 */
export async function decodeInvoice(q: string, s: string): Promise<DecodedInvoice> {
  try {
    // Verify HMAC signature first
    const isValidSignature = await hmacVerify(HMAC_SECRET, q, s);
    
    if (!isValidSignature) {
      return {
        payload: {} as InvoicePayload,
        isValid: false,
        isExpired: false,
        error: "Invalid signature - invoice may have been tampered with",
      };
    }
    
    // Decode payload
    const jsonStr = base64UrlDecode(q);
    const payload = JSON.parse(jsonStr) as InvoicePayload;
    
    // Validate required fields
    if (!payload.r || !payload.a || !payload.c || !payload.m || !payload.n) {
      return {
        payload,
        isValid: false,
        isExpired: false,
        error: "Missing required invoice fields",
      };
    }
    
    // Check expiry
    const isExpired = payload.exp > 0 && Date.now() > payload.exp;
    
    if (isExpired) {
      return {
        payload,
        isValid: false,
        isExpired: true,
        error: "Invoice has expired",
      };
    }
    
    return {
      payload,
      isValid: true,
      isExpired: false,
    };
  } catch (err) {
    console.error("Invoice decode error:", err);
    return {
      payload: {} as InvoicePayload,
      isValid: false,
      isExpired: false,
      error: "Invalid invoice format",
    };
  }
}

/**
 * Generate OG image URL for invoice
 */
export function generateOgImageUrl(
  payload: InvoicePayload,
  baseUrl: string = typeof window !== "undefined" ? window.location.origin : ""
): string {
  const params = new URLSearchParams({
    amount: payload.a,
    currency: payload.c,
    item: payload.m,
    ...(payload.l && { merchant: payload.l }),
  });
  
  return `${baseUrl}/api/og?${params.toString()}`;
}







