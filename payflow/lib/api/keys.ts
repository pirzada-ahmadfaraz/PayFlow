import { createHash, randomBytes } from "crypto";
function generateRandomString(length: number): string {
  return randomBytes(Math.ceil(length / 2)).toString("hex").slice(0, length);
}
export function generateApiKeyPair(mode: "test" | "live" = "test"): {
  publicKey: string;
  secretKey: string;
  secretKeyHash: string;
  secretKeyPrefix: string;
} {
  const prefix = mode === "live" ? "live" : "test";
  const publicKey = `pk_${prefix}_${generateRandomString(32)}`;
  const secretKey = `sk_${prefix}_${generateRandomString(48)}`;
  const secretKeyHash = hashSecretKey(secretKey);
  const secretKeyPrefix = `${secretKey.slice(0, 12)}...${secretKey.slice(-4)}`;
  return {
    publicKey,
    secretKey,
    secretKeyHash,
    secretKeyPrefix
  };
}
export function hashSecretKey(secretKey: string): string {
  return createHash("sha256").update(secretKey).digest("hex");
}
export function verifySecretKey(secretKey: string, hash: string): boolean {
  const computedHash = hashSecretKey(secretKey);
  return computedHash === hash;
}
export function getKeyMode(key: string): "test" | "live" | null {
  if (key.includes("_test_")) return "test";
  if (key.includes("_live_")) return "live";
  return null;
}
export function isValidKeyFormat(key: string, type: "public" | "secret"): boolean {
  const prefix = type === "public" ? "pk" : "sk";
  const pattern = new RegExp(`^${prefix}_(test|live)_[a-f0-9]{32,48}$`);
  return pattern.test(key);
}
export function generateWebhookSecret(): string {
  return `whsec_${generateRandomString(32)}`;
}
export function generateWebhookSignature(payload: string, secret: string, timestamp: number): string {
  const signedPayload = `${timestamp}.${payload}`;
  const signature = createHash("sha256").update(signedPayload + secret).digest("hex");
  return `t=${timestamp},v1=${signature}`;
}
export function verifyWebhookSignature(payload: string, signature: string, secret: string, tolerance: number = 300): boolean {
  try {
    const parts = signature.split(",");
    const timestampPart = parts.find(p => p.startsWith("t="));
    const signaturePart = parts.find(p => p.startsWith("v1="));
    if (!timestampPart || !signaturePart) return false;
    const timestamp = parseInt(timestampPart.split("=")[1], 10);
    const expectedSignature = signaturePart.split("=")[1];
    const now = Math.floor(Date.now() / 1000);
    if (Math.abs(now - timestamp) > tolerance) return false;
    const signedPayload = `${timestamp}.${payload}`;
    const computedSignature = createHash("sha256").update(signedPayload + secret).digest("hex");
    return computedSignature === expectedSignature;
  } catch {
    return false;
  }
}