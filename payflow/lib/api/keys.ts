/**
 * API Key Generation and Validation Utilities
 */

import { createHash, randomBytes } from "crypto";

/**
 * Generate a random string of specified length
 */
function generateRandomString(length: number): string {
  return randomBytes(Math.ceil(length / 2))
    .toString("hex")
    .slice(0, length);
}

/**
 * Generate a new API key pair
 * @param mode - 'test' or 'live'
 * @returns Object containing public key, secret key, and hash
 */
export function generateApiKeyPair(mode: "test" | "live" = "test"): {
  publicKey: string;
  secretKey: string;
  secretKeyHash: string;
  secretKeyPrefix: string;
} {
  const prefix = mode === "live" ? "live" : "test";

  // Generate public key: pk_{mode}_{32 chars}
  const publicKey = `pk_${prefix}_${generateRandomString(32)}`;

  // Generate secret key: sk_{mode}_{48 chars}
  const secretKey = `sk_${prefix}_${generateRandomString(48)}`;

  // Hash the secret key for storage
  const secretKeyHash = hashSecretKey(secretKey);

  // Store prefix for display (first 12 chars + last 4 chars)
  const secretKeyPrefix = `${secretKey.slice(0, 12)}...${secretKey.slice(-4)}`;

  return {
    publicKey,
    secretKey,
    secretKeyHash,
    secretKeyPrefix,
  };
}

/**
 * Hash a secret key using SHA-256
 */
export function hashSecretKey(secretKey: string): string {
  return createHash("sha256").update(secretKey).digest("hex");
}

/**
 * Verify a secret key against its hash
 */
export function verifySecretKey(secretKey: string, hash: string): boolean {
  const computedHash = hashSecretKey(secretKey);
  return computedHash === hash;
}

/**
 * Extract mode from API key
 */
export function getKeyMode(key: string): "test" | "live" | null {
  if (key.includes("_test_")) return "test";
  if (key.includes("_live_")) return "live";
  return null;
}

/**
 * Validate API key format
 */
export function isValidKeyFormat(key: string, type: "public" | "secret"): boolean {
  const prefix = type === "public" ? "pk" : "sk";
  const pattern = new RegExp(`^${prefix}_(test|live)_[a-f0-9]{32,48}$`);
  return pattern.test(key);
}

/**
 * Generate webhook secret
 */
export function generateWebhookSecret(): string {
  return `whsec_${generateRandomString(32)}`;
}

/**
 * Generate HMAC signature for webhook payload
 */
export function generateWebhookSignature(
  payload: string,
  secret: string,
  timestamp: number
): string {
  const signedPayload = `${timestamp}.${payload}`;
  const signature = createHash("sha256")
    .update(signedPayload + secret)
    .digest("hex");
  return `t=${timestamp},v1=${signature}`;
}

/**
 * Verify webhook signature
 */
export function verifyWebhookSignature(
  payload: string,
  signature: string,
  secret: string,
  tolerance: number = 300 // 5 minutes
): boolean {
  try {
    // Parse signature
    const parts = signature.split(",");
    const timestampPart = parts.find((p) => p.startsWith("t="));
    const signaturePart = parts.find((p) => p.startsWith("v1="));

    if (!timestampPart || !signaturePart) return false;

    const timestamp = parseInt(timestampPart.split("=")[1], 10);
    const expectedSignature = signaturePart.split("=")[1];

    // Check timestamp tolerance
    const now = Math.floor(Date.now() / 1000);
    if (Math.abs(now - timestamp) > tolerance) return false;

    // Verify signature
    const signedPayload = `${timestamp}.${payload}`;
    const computedSignature = createHash("sha256")
      .update(signedPayload + secret)
      .digest("hex");

    return computedSignature === expectedSignature;
  } catch {
    return false;
  }
}
