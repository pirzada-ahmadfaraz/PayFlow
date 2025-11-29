// Platform configuration
export const PLATFORM_ADDRESS = process.env.NEXT_PUBLIC_PLATFORM_ADDRESS || "addr_test1qz2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzer3jcu5d8ps7zex2k2xt3uqxgjqnnj83ws8lhrn648jjxtwq2ytjqp";
export const PLATFORM_FEE = 0.01; // 1% platform fee
export const HMAC_SECRET = process.env.HMAC_SECRET || "payflow-hackathon-secret-key";

// Network configuration
export const NETWORK = process.env.NEXT_PUBLIC_NETWORK || "preprod";
export const BLOCKFROST_URL = NETWORK === "mainnet" 
  ? "https://cardano-mainnet.blockfrost.io/api/v0"
  : "https://cardano-preprod.blockfrost.io/api/v0";

// Asset definitions
export const ASSETS = {
  ADA: {
    symbol: "ADA",
    name: "Cardano",
    decimals: 6,
    policyId: null as null,
    assetName: null as null,
    unit: "lovelace",
  },
  USDM: {
    symbol: "USDM",
    name: "USD (Mehen)",
    decimals: 6,
    policyId: "c48cbb3d5e57ed56e276bc45f99ab39abe94e6cd7ac39fb402da47ad",
    assetName: "5553444d", // "USDM" in hex
    unit: "c48cbb3d5e57ed56e276bc45f99ab39abe94e6cd7ac39fb402da47ad5553444d",
  },
} as const;

export type AssetKey = keyof typeof ASSETS;

// Cardanoscan explorer URLs
export const EXPLORER_URL = NETWORK === "mainnet"
  ? "https://cardanoscan.io"
  : "https://preprod.cardanoscan.io";

// Minimum ADA required for UTXO (in lovelace)
export const MIN_ADA_FOR_TOKEN = 1500000; // 1.5 ADA

// Invoice expiry options (in milliseconds)
export const EXPIRY_OPTIONS = [
  { label: "1 hour", value: 60 * 60 * 1000 },
  { label: "24 hours", value: 24 * 60 * 60 * 1000 },
  { label: "7 days", value: 7 * 24 * 60 * 60 * 1000 },
  { label: "Never", value: 0 },
] as const;

// App metadata
export const APP_NAME = "PayFlow";
export const APP_DESCRIPTION = "Accept crypto payments with shareable payment links. No database required.";
export const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://payflow.app";







