import { ASSETS, AssetKey, MIN_ADA_FOR_TOKEN } from "./constants";
export function toLovelace(ada: number | string): string {
  const adaNum = typeof ada === "string" ? parseFloat(ada) : ada;
  return Math.floor(adaNum * 1_000_000).toString();
}
export function fromLovelace(lovelace: number | string): number {
  const lovelaceNum = typeof lovelace === "string" ? parseInt(lovelace, 10) : lovelace;
  return lovelaceNum / 1_000_000;
}
export function formatAmount(amount: number | string, assetKey: AssetKey): string {
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  const asset = ASSETS[assetKey];
  if (assetKey === "ADA") {
    return `${num.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 6
    })} ${asset.symbol}`;
  }
  return `${num.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })} ${asset.symbol}`;
}
export function truncateAddress(address: string, startChars = 8, endChars = 8): string {
  if (address.length <= startChars + endChars) return address;
  return `${address.slice(0, startChars)}...${address.slice(-endChars)}`;
}
export function generateNonce(length = 8): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}
export function calculateMinAda(hasToken: boolean): string {
  return hasToken ? MIN_ADA_FOR_TOKEN.toString() : "0";
}
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (err) {
    console.error("Failed to copy:", err);
    return false;
  }
}
export function formatRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diff = timestamp - now;
  if (diff <= 0) return "Expired";
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d ${hours % 24}h`;
  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
  return `${seconds}s`;
}
export function isExpired(expiryTimestamp: number): boolean {
  if (expiryTimestamp === 0) return false;
  return Date.now() > expiryTimestamp;
}
export function isValidAddress(address: string): boolean {
  return /^addr(_test)?1[a-z0-9]+$/.test(address);
}
export function formatTxHash(hash: string): string {
  return `${hash.slice(0, 8)}...${hash.slice(-8)}`;
}
export function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
export function safeJsonParse<T>(str: string, fallback: T): T {
  try {
    return JSON.parse(str) as T;
  } catch {
    return fallback;
  }
}
export function getAsset(key: string): typeof ASSETS[AssetKey] | null {
  if (key in ASSETS) {
    return ASSETS[key as AssetKey];
  }
  return null;
}
export function calculateFees(amount: number, feePercentage: number) {
  const platformFee = amount * feePercentage;
  const merchantAmount = amount - platformFee;
  return {
    total: amount,
    platformFee,
    merchantAmount,
    feePercentage
  };
}