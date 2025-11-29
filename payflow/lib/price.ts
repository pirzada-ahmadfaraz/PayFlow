// ADA price fetching utility

const COINGECKO_API = "https://api.coingecko.com/api/v3";

export interface PriceData {
  ada_usd: number;
  last_updated: Date;
}

let cachedPrice: PriceData | null = null;
let cacheExpiry = 0;
const CACHE_DURATION = 60 * 1000; // 1 minute cache

export async function getAdaPrice(): Promise<number> {
  const now = Date.now();
  
  // Return cached price if still valid
  if (cachedPrice && now < cacheExpiry) {
    return cachedPrice.ada_usd;
  }

  try {
    const response = await fetch(
      `${COINGECKO_API}/simple/price?ids=cardano&vs_currencies=usd`,
      {
        next: { revalidate: 60 }, // Cache for 60 seconds in Next.js
      }
    );

    if (!response.ok) {
      throw new Error("Failed to fetch ADA price");
    }

    const data = await response.json();
    const price = data.cardano?.usd;

    if (typeof price !== "number") {
      throw new Error("Invalid price data");
    }

    cachedPrice = {
      ada_usd: price,
      last_updated: new Date(),
    };
    cacheExpiry = now + CACHE_DURATION;

    return price;
  } catch (error) {
    console.error("Error fetching ADA price:", error);
    // Return cached price if available, otherwise use fallback
    if (cachedPrice) {
      return cachedPrice.ada_usd;
    }
    // Fallback price (should be updated regularly)
    return 0.35;
  }
}

export function convertUsdToAda(usdAmount: number, adaPrice: number): number {
  if (adaPrice <= 0) return 0;
  return usdAmount / adaPrice;
}

export function convertAdaToUsd(adaAmount: number, adaPrice: number): number {
  return adaAmount * adaPrice;
}

export function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatAda(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 6,
  }).format(amount);
}

