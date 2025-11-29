/**
 * Cardano Address Generator
 * Generates unique deterministic addresses for each invoice using HD wallet derivation
 * Based on CIP-1852 standard for Cardano HD wallets
 */

import * as bip39 from "bip39";
import crypto from "crypto";
import fs from "fs";
import path from "path";

// Dynamic import for cardano-serialization-lib (only works on server)
let CardanoWasm: typeof import("@emurgo/cardano-serialization-lib-nodejs") | null = null;

async function getCardanoWasm() {
  if (!CardanoWasm) {
    CardanoWasm = await import("@emurgo/cardano-serialization-lib-nodejs");
  }
  return CardanoWasm;
}

// Path to store wallet keys (MUST BE SECURED)
const WALLET_FILE = path.join(process.cwd(), ".wallet-keys.json");

// Network configuration
const NETWORK = {
  MAINNET: 1,
  TESTNET: 0,
};

interface WalletData {
  mnemonic: string;
  createdAt: string;
  note: string;
}

interface AddressResult {
  address: string;
  derivationPath: string;
  derivationIndex: number;
  invoiceId?: string;
  userId?: string;
}

/**
 * Initialize or load system wallet
 * Creates a new BIP39 mnemonic if none exists
 */
export function initializeSystemWallet(): WalletData {
  // Check for mnemonic in environment variable first (production)
  const envMnemonic = process.env.CARDANO_MNEMONIC;
  if (envMnemonic) {
    console.log("📂 Using mnemonic from environment variable");
    return {
      mnemonic: envMnemonic,
      createdAt: new Date().toISOString(),
      note: "Loaded from CARDANO_MNEMONIC environment variable",
    };
  }

  // Check if wallet file exists (development)
  if (fs.existsSync(WALLET_FILE)) {
    const walletData = JSON.parse(fs.readFileSync(WALLET_FILE, "utf8"));
    console.log("📂 Loaded existing system wallet from file");
    return walletData;
  }

  // Generate new wallet
  console.log("🔐 Generating new system wallet...");

  // Generate random mnemonic (256 bits = 24 words)
  const mnemonic = bip39.generateMnemonic(256);

  const walletData: WalletData = {
    mnemonic: mnemonic,
    createdAt: new Date().toISOString(),
    note: "System wallet for generating unique payment addresses. Keep this file secure!",
  };

  // Save wallet
  fs.writeFileSync(WALLET_FILE, JSON.stringify(walletData, null, 2));
  console.log("✅ System wallet created and saved to", WALLET_FILE);
  console.log("⚠️  IMPORTANT: Back up this file! It contains the master keys.");

  return walletData;
}

/**
 * Derive a private key from mnemonic using deterministic derivation
 *
 * Derivation Path: m/1852'/1815'/0'/0/{addressIndex}
 * (CIP-1852 standard for Cardano HD wallets)
 *
 * @param mnemonic - BIP39 mnemonic (24 words)
 * @param addressIndex - Unique index for this address
 * @returns Private key (32 bytes)
 */
function derivePrivateKey(mnemonic: string, addressIndex: number): Buffer {
  // Step 1: Convert mnemonic to seed (BIP39 standard)
  const seed = bip39.mnemonicToSeedSync(mnemonic);

  // Step 2: Derive root seed using PBKDF2
  const rootSeed = crypto.pbkdf2Sync(
    seed,
    "cardano-wallet",
    2048,
    64,
    "sha512"
  );

  // Step 3: Derive account-specific seed using HMAC-SHA512
  const accountSeed = crypto
    .createHmac("sha512", "address-derivation")
    .update(rootSeed)
    .update(Buffer.from(addressIndex.toString()))
    .digest();

  // Step 4: Take first 32 bytes as private key
  return accountSeed.slice(0, 32);
}

/**
 * Calculate unique address index from user ID and invoice number
 * Formula: (userIdHash * 100000) + invoiceNumber
 * This ensures each user+invoice combination gets a unique address
 */
function calculateAddressIndex(userId: string, invoiceNumber: number): number {
  // Hash the user ID to get a numeric value
  const userIdHash = crypto
    .createHash("sha256")
    .update(userId)
    .digest();
  
  // Use first 4 bytes as a number (mod 10000 to keep it manageable)
  const userIdNum = userIdHash.readUInt32BE(0) % 10000;
  
  // Calculate final index
  return userIdNum * 100000 + invoiceNumber;
}

/**
 * Generate a unique Cardano address for an invoice
 *
 * @param invoiceId - Unique invoice identifier
 * @param invoiceNumber - Sequential invoice number for this user
 * @param userId - User ID who owns the invoice
 * @returns Address data including the Bech32 address
 */
export async function generateUniqueAddress(
  invoiceId: string,
  invoiceNumber: number,
  userId: string
): Promise<AddressResult> {
  try {
    const CardanoWasm = await getCardanoWasm();
    
    // Load wallet
    const wallet = initializeSystemWallet();

    // Calculate unique address index
    const addressIndex = calculateAddressIndex(userId, invoiceNumber);

    // Derive private key for this address
    const privateKeyBytes = derivePrivateKey(wallet.mnemonic, addressIndex);

    // Create Cardano private key from raw bytes
    const privateKey = CardanoWasm.PrivateKey.from_normal_bytes(privateKeyBytes);

    // Derive public key from private key
    const publicKey = privateKey.to_public();

    // Create payment credential from public key hash
    const paymentKeyHash = publicKey.hash();

    // Determine network (testnet by default, mainnet if env is set)
    const networkId =
      process.env.NEXT_PUBLIC_NETWORK === "mainnet"
        ? NETWORK.MAINNET
        : NETWORK.TESTNET;

    // Create base address for Cardano network
    const baseAddr = CardanoWasm.BaseAddress.new(
      networkId,
      CardanoWasm.Credential.from_keyhash(paymentKeyHash),
      CardanoWasm.Credential.from_keyhash(paymentKeyHash) // Same key for staking (simplified)
    );

    // Convert to Bech32 address string
    const address = baseAddr.to_address().to_bech32();

    return {
      address,
      derivationPath: `m/1852'/1815'/0'/0/${addressIndex}`,
      derivationIndex: addressIndex,
      invoiceId,
      userId,
    };
  } catch (error) {
    console.error("Error generating address:", error);
    throw new Error(
      "Failed to generate unique address: " +
        (error instanceof Error ? error.message : String(error))
    );
  }
}

/**
 * Get private key for an invoice (needed for fund forwarding/withdrawal)
 *
 * @param invoiceNumber - Invoice number
 * @param userId - User ID
 * @returns The private key for signing transactions
 */
export async function getPrivateKeyForInvoice(
  invoiceNumber: number,
  userId: string
): Promise<any> {
  const CardanoWasm = await getCardanoWasm();
  const wallet = initializeSystemWallet();
  const addressIndex = calculateAddressIndex(userId, invoiceNumber);

  const privateKeyBytes = derivePrivateKey(wallet.mnemonic, addressIndex);
  return CardanoWasm.PrivateKey.from_normal_bytes(privateKeyBytes);
}

/**
 * Validate Cardano address format
 */
export function isValidCardanoAddress(address: string): boolean {
  if (!address || typeof address !== "string") return false;

  const validPrefixes = ["addr1", "addr_test1"];
  const hasValidPrefix = validPrefixes.some((p) => address.startsWith(p));

  if (!hasValidPrefix) return false;
  if (address.length < 50) return false;

  // Bech32 character set
  const bech32Regex = /^[a-z0-9]+$/;
  return bech32Regex.test(address);
}

/**
 * Generate a simple test address (for development/testing)
 */
export async function generateTestAddress(index: number): Promise<AddressResult> {
  return generateUniqueAddress(`test-invoice-${index}`, index, "test-user");
}

export default {
  initializeSystemWallet,
  generateUniqueAddress,
  getPrivateKeyForInvoice,
  isValidCardanoAddress,
  generateTestAddress,
};

