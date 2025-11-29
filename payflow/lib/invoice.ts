import { HMAC_SECRET, PLATFORM_FEE, AssetKey } from "./constants";
import { generateNonce } from "./utils";
export interface InvoicePayload {
  r: string;
  a: string;
  c: AssetKey;
  m: string;
  exp: number;
  n: string;
  f: number;
  l?: string;
}
export interface DecodedInvoice {
  payload: InvoicePayload;
  isValid: boolean;
  isExpired: boolean;
  error?: string;
}
function base64UrlEncode(str: string): string {
  const base64 = btoa(unescape(encodeURIComponent(str)));
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function base64UrlDecode(str: string): string {
  let base64 = str.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4) {
    base64 += "=";
  }
  return decodeURIComponent(escape(atob(base64)));
}
async function hmacSign(secret: string, message: string): Promise<string> {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(secret);
  const messageData = encoder.encode(message);
  const cryptoKey = await crypto.subtle.importKey("raw", keyData, {
    name: "HMAC",
    hash: "SHA-256"
  }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", cryptoKey, messageData);
  const hashArray = Array.from(new Uint8Array(signature));
  const hashBase64 = btoa(String.fromCharCode(...hashArray));
  return hashBase64.slice(0, 12).replace(/\+/g, "-").replace(/\//g, "_");
}
async function hmacVerify(secret: string, message: string, signature: string): Promise<boolean> {
  const expectedSig = await hmacSign(secret, message);
  return expectedSig === signature;
}
export function createInvoicePayload(params: {
  recipientAddress: string;
  amount: string;
  currency: AssetKey;
  memo: string;
  expiryMs?: number;
  merchantLabel?: string;
}): InvoicePayload {
  const {
    recipientAddress,
    amount,
    currency,
    memo,
    expiryMs = 0,
    merchantLabel
  } = params;
  return {
    r: recipientAddress,
    a: amount,
    c: currency,
    m: memo,
    exp: expiryMs > 0 ? Date.now() + expiryMs : 0,
    n: generateNonce(),
    f: PLATFORM_FEE,
    ...(merchantLabel && {
      l: merchantLabel
    })
  };
}
export async function encodeInvoice(payload: InvoicePayload): Promise<string> {
  const jsonStr = JSON.stringify(payload);
  const q = base64UrlEncode(jsonStr);
  const s = await hmacSign(HMAC_SECRET, q);
  return `q=${encodeURIComponent(q)}&s=${encodeURIComponent(s)}`;
}
export async function generatePaymentUrl(payload: InvoicePayload, baseUrl: string = typeof window !== "undefined" ? window.location.origin : ""): Promise<string> {
  const queryString = await encodeInvoice(payload);
  return `${baseUrl}/pay?${queryString}`;
}
export async function decodeInvoice(q: string, s: string): Promise<DecodedInvoice> {
  try {
    const isValidSignature = await hmacVerify(HMAC_SECRET, q, s);
    if (!isValidSignature) {
      return {
        payload: {} as InvoicePayload,
        isValid: false,
        isExpired: false,
        error: "Invalid signature - invoice may have been tampered with"
      };
    }
    const jsonStr = base64UrlDecode(q);
    const payload = JSON.parse(jsonStr) as InvoicePayload;
    if (!payload.r || !payload.a || !payload.c || !payload.m || !payload.n) {
      return {
        payload,
        isValid: false,
        isExpired: false,
        error: "Missing required invoice fields"
      };
    }
    const isExpired = payload.exp > 0 && Date.now() > payload.exp;
    if (isExpired) {
      return {
        payload,
        isValid: false,
        isExpired: true,
        error: "Invoice has expired"
      };
    }
    return {
      payload,
      isValid: true,
      isExpired: false
    };
  } catch (err) {
    console.error("Invoice decode error:", err);
    return {
      payload: {} as InvoicePayload,
      isValid: false,
      isExpired: false,
      error: "Invalid invoice format"
    };
  }
}
export function generateOgImageUrl(payload: InvoicePayload, baseUrl: string = typeof window !== "undefined" ? window.location.origin : ""): string {
  const params = new URLSearchParams({
    amount: payload.a,
    currency: payload.c,
    item: payload.m,
    ...(payload.l && {
      merchant: payload.l
    })
  });
  return `${baseUrl}/api/og?${params.toString()}`;
}