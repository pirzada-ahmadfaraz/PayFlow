export const PLATFORM_ADDRESS = process.env.NEXT_PUBLIC_PLATFORM_ADDRESS || "addr_test1qz2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzer3jcu5d8ps7zex2k2xt3uqxgjqnnj83ws8lhrn648jjxtwq2ytjqp";
export const PLATFORM_FEE = 0.01;
export const HMAC_SECRET = process.env.HMAC_SECRET || "payflow-hackathon-secret-key";
export const NETWORK = process.env.NEXT_PUBLIC_NETWORK || "preprod";
export const BLOCKFROST_URL = NETWORK === "mainnet" ? "https://cardano-mainnet.blockfrost.io/api/v0" : "https://cardano-preprod.blockfrost.io/api/v0";
export const ASSETS = {
  ADA: {
    symbol: "ADA",
    name: "Cardano",
    decimals: 6,
    policyId: null as null,
    assetName: null as null,
    unit: "lovelace"
  },
  USDA: {
    symbol: "USDA",
    name: "USD Stablecoin (Anzens)",
    decimals: 6,
    policyId: "fe7c786ab321f41c654ef6c1af7b3250a613c24e4213e0425a7ae456",
    assetName: "55534441",
    unit: "fe7c786ab321f41c654ef6c1af7b3250a613c24e4213e0425a7ae45655534441"
  },
  USDM: {
    symbol: "USDM",
    name: "USD (Mehen)",
    decimals: 6,
    policyId: "c48cbb3d5e57ed56e276bc45f99ab39abe94e6cd7ac39fb402da47ad",
    assetName: "0014df105553444d",
    unit: "c48cbb3d5e57ed56e276bc45f99ab39abe94e6cd7ac39fb402da47ad0014df105553444d"
  }
} as const;
export type AssetKey = keyof typeof ASSETS;
export const EXPLORER_URL = NETWORK === "mainnet" ? "https://cardanoscan.io" : "https://preprod.cardanoscan.io";
export const MIN_ADA_FOR_TOKEN = 1500000;
export const EXPIRY_OPTIONS = [{
  label: "1 hour",
  value: 60 * 60 * 1000
}, {
  label: "24 hours",
  value: 24 * 60 * 60 * 1000
}, {
  label: "7 days",
  value: 7 * 24 * 60 * 60 * 1000
}, {
  label: "Never",
  value: 0
}] as const;
export const APP_NAME = "PayFlow";
export const APP_DESCRIPTION = "Accept crypto payments with shareable payment links. No database required.";
export const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://payflow.app";
export const MINSWAP_CONFIG = {
  aggregatorUrl: process.env.MINSWAP_AGGREGATOR_URL || "https://agg-api.minswap.org/aggregator",
  defaultSlippage: parseFloat(process.env.SWAP_DEFAULT_SLIPPAGE || "0.5"),
  maxSlippage: parseFloat(process.env.SWAP_MAX_SLIPPAGE || "1.0"),
  maxPriceImpact: 5.0,
  maxRetries: parseInt(process.env.SWAP_MAX_RETRIES || "3"),
  retryDelayMs: parseInt(process.env.SWAP_RETRY_DELAY_MS || "300000"),
  batcherFee: 2_000_000,
  minLiquidity: 100_000_000_000
} as const;
export const SWAP_STATUS = {
  PENDING: "pending",
  QUOTED: "quoted",
  BUILDING: "building",
  SUBMITTED: "submitted",
  CONFIRMED: "confirmed",
  FAILED: "failed"
} as const;
export type SwapStatus = typeof SWAP_STATUS[keyof typeof SWAP_STATUS];
export const PAYOUT_ASSETS = ["ADA", "USDA"] as const;
export type PayoutAsset = typeof PAYOUT_ASSETS[number];