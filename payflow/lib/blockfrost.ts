/**
 * Blockfrost API Wrapper
 * Handles communication with Blockfrost for address monitoring and transaction submission
 */

import { NETWORK } from "./constants";

const BLOCKFROST_API_KEY = process.env.BLOCKFROST_API_KEY || process.env.NEXT_PUBLIC_BLOCKFROST_API_KEY || "";
const BLOCKFROST_BASE_URL =
  NETWORK === "mainnet"
    ? "https://cardano-mainnet.blockfrost.io/api/v0"
    : "https://cardano-preprod.blockfrost.io/api/v0";

interface BlockfrostError {
  status_code: number;
  error: string;
  message: string;
}

interface AddressUtxo {
  tx_hash: string;
  tx_index: number;
  output_index: number;
  amount: {
    unit: string;
    quantity: string;
  }[];
  block: string;
  data_hash: string | null;
}

interface AddressInfo {
  address: string;
  amount: {
    unit: string;
    quantity: string;
  }[];
  stake_address: string | null;
  type: string;
  script: boolean;
}

interface Transaction {
  hash: string;
  block: string;
  block_height: number;
  block_time: number;
  slot: number;
  index: number;
  output_amount: {
    unit: string;
    quantity: string;
  }[];
  fees: string;
  deposit: string;
  size: number;
  invalid_before: string | null;
  invalid_hereafter: string | null;
  utxo_count: number;
  withdrawal_count: number;
  mir_cert_count: number;
  delegation_count: number;
  stake_cert_count: number;
  pool_update_count: number;
  pool_retire_count: number;
  asset_mint_or_burn_count: number;
  redeemer_count: number;
  valid_contract: boolean;
}

interface LatestBlock {
  time: number;
  height: number;
  hash: string;
  slot: number;
  epoch: number;
  epoch_slot: number;
  slot_leader: string;
  size: number;
  tx_count: number;
  output: string;
  fees: string;
  block_vrf: string;
  op_cert: string;
  op_cert_counter: string;
  previous_block: string;
  next_block: string | null;
  confirmations: number;
}

async function blockfrostFetch<T>(endpoint: string): Promise<T> {
  if (!BLOCKFROST_API_KEY) {
    throw new Error("BLOCKFROST_API_KEY is not configured");
  }

  const response = await fetch(`${BLOCKFROST_BASE_URL}${endpoint}`, {
    headers: {
      project_id: BLOCKFROST_API_KEY,
    },
    cache: 'no-store', // Disable caching for real-time payment detection
  });

  if (!response.ok) {
    const errorText = await response.text();
    let errorMessage = `Blockfrost error (${response.status})`;
    try {
      const error = JSON.parse(errorText) as BlockfrostError;
      errorMessage = `Blockfrost error: ${error.message}`;
    } catch {
      errorMessage = `Blockfrost error: ${errorText}`;
    }
    throw new Error(errorMessage);
  }

  return response.json();
}

/**
 * Get address information including balance
 */
export async function getAddressInfo(address: string): Promise<AddressInfo | null> {
  try {
    return await blockfrostFetch<AddressInfo>(`/addresses/${address}`);
  } catch (error: any) {
    if (error.message?.includes("404") || error.message?.includes("not found")) {
      return null; // Address has no transactions yet
    }
    throw error;
  }
}

/**
 * Get UTXOs for an address
 */
export async function getAddressUtxos(address: string): Promise<AddressUtxo[]> {
  try {
    return await blockfrostFetch<AddressUtxo[]>(`/addresses/${address}/utxos`);
  } catch (error: any) {
    if (error.message?.includes("404") || error.message?.includes("not found")) {
      return []; // No UTXOs
    }
    throw error;
  }
}

/**
 * Get transactions for an address
 */
export async function getAddressTransactions(
  address: string,
  count: number = 10
): Promise<{ tx_hash: string; tx_index: number; block_height: number; block_time: number }[]> {
  try {
    return await blockfrostFetch(
      `/addresses/${address}/transactions?count=${count}&order=desc`
    );
  } catch (error: any) {
    if (error.message?.includes("404") || error.message?.includes("not found")) {
      return [];
    }
    throw error;
  }
}

/**
 * Get transaction details
 */
export async function getTransaction(txHash: string): Promise<Transaction> {
  return blockfrostFetch<Transaction>(`/txs/${txHash}`);
}

/**
 * Get transaction UTXOs (needed to calculate amount sent to a specific address)
 */
export async function getTransactionUtxos(txHash: string): Promise<{
  hash: string;
  inputs: { address: string; amount: { unit: string; quantity: string }[] }[];
  outputs: { address: string; amount: { unit: string; quantity: string }[] }[];
}> {
  return blockfrostFetch(`/txs/${txHash}/utxos`);
}

/**
 * Get latest block info
 */
export async function getLatestBlock(): Promise<LatestBlock> {
  return blockfrostFetch<LatestBlock>("/blocks/latest");
}

/**
 * Submit a signed transaction
 */
export async function submitTransaction(txCbor: Uint8Array): Promise<string> {
  if (!BLOCKFROST_API_KEY) {
    throw new Error("BLOCKFROST_API_KEY is not configured");
  }

  const response = await fetch(`${BLOCKFROST_BASE_URL}/tx/submit`, {
    method: "POST",
    headers: {
      project_id: BLOCKFROST_API_KEY,
      "Content-Type": "application/cbor",
    },
    body: Buffer.from(txCbor),
  });

  if (!response.ok) {
    const error = (await response.json()) as BlockfrostError;
    throw new Error(`Transaction submission failed: ${error.message}`);
  }

  // Returns the transaction hash
  return response.text();
}

/**
 * Calculate total ADA balance from UTXOs
 */
export function calculateAdaBalance(utxos: AddressUtxo[]): number {
  let totalLovelace = 0;

  for (const utxo of utxos) {
    const adaAmount = utxo.amount.find((a) => a.unit === "lovelace");
    if (adaAmount) {
      totalLovelace += parseInt(adaAmount.quantity);
    }
  }

  return totalLovelace / 1_000_000; // Convert to ADA
}

/**
 * Check if an address has received any payments
 */
export async function checkAddressForPayments(
  address: string,
  minBlockTimeMs?: number
): Promise<{
  hasPayments: boolean;
  totalAda: number;
  transactionCount: number;
  latestTxHash: string | null;
  error?: string;
}> {
  try {
    console.log(`[Blockfrost] Checking payments for address: ${address.slice(0, 20)}...`);
    const txs = await getAddressTransactions(address, 20);

    // Filter out transactions older than the invoice creation (if provided)
    const filteredTxs =
      minBlockTimeMs != null
        ? txs.filter((tx) => (tx.block_time || 0) * 1000 >= minBlockTimeMs)
        : txs;

    if (filteredTxs.length === 0) {
      return {
        hasPayments: false,
        totalAda: 0,
        transactionCount: txs.length,
        latestTxHash: null,
      };
    }

    // Fetch UTXOs for relevant txs and sum outputs sent to this address
    let totalAda = 0;
    for (const tx of filteredTxs) {
      try {
        const utxoDetails = await getTransactionUtxos(tx.tx_hash);
        const outputsToAddr = utxoDetails.outputs.filter((o) => o.address === address);
        for (const out of outputsToAddr) {
          const adaAmount = out.amount.find((a) => a.unit === "lovelace");
          if (adaAmount) {
            totalAda += parseInt(adaAmount.quantity) / 1_000_000;
          }
        }
      } catch (err: any) {
        console.error(`[Blockfrost] Failed to fetch utxos for tx ${tx.tx_hash}:`, err?.message || err);
      }
    }

    console.log(
      `[Blockfrost] Filtered txs: ${filteredTxs.length}, totalAda to address since threshold: ${totalAda}`
    );

    return {
      hasPayments: filteredTxs.length > 0 && totalAda > 0,
      totalAda,
      transactionCount: filteredTxs.length,
      latestTxHash: filteredTxs[0]?.tx_hash || null,
    };
  } catch (error: any) {
    console.error("[Blockfrost] Error checking address for payments:", error.message);
    return {
      hasPayments: false,
      totalAda: 0,
      transactionCount: 0,
      latestTxHash: null,
      error: error.message,
    };
  }
}

export default {
  getAddressInfo,
  getAddressUtxos,
  getAddressTransactions,
  getTransaction,
  getLatestBlock,
  submitTransaction,
  calculateAdaBalance,
  checkAddressForPayments,
};
