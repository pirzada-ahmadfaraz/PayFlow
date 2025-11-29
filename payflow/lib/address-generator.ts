import * as bip39 from "bip39";
import crypto from "crypto";
import fs from "fs";
import path from "path";
let CardanoWasm: typeof import("@emurgo/cardano-serialization-lib-nodejs") | null = null;
async function getCardanoWasm() {
  if (!CardanoWasm) {
    CardanoWasm = await import("@emurgo/cardano-serialization-lib-nodejs");
  }
  return CardanoWasm;
}
const WALLET_FILE = path.join(process.cwd(), ".wallet-keys.json");
const NETWORK = {
  MAINNET: 1,
  TESTNET: 0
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
export function initializeSystemWallet(): WalletData {
  const envMnemonic = process.env.CARDANO_MNEMONIC;
  if (envMnemonic) {
    console.log("📂 Using mnemonic from environment variable");
    return {
      mnemonic: envMnemonic,
      createdAt: new Date().toISOString(),
      note: "Loaded from CARDANO_MNEMONIC environment variable"
    };
  }
  if (fs.existsSync(WALLET_FILE)) {
    const walletData = JSON.parse(fs.readFileSync(WALLET_FILE, "utf8"));
    console.log("📂 Loaded existing system wallet from file");
    return walletData;
  }
  console.log("🔐 Generating new system wallet...");
  const mnemonic = bip39.generateMnemonic(256);
  const walletData: WalletData = {
    mnemonic: mnemonic,
    createdAt: new Date().toISOString(),
    note: "System wallet for generating unique payment addresses. Keep this file secure!"
  };
  fs.writeFileSync(WALLET_FILE, JSON.stringify(walletData, null, 2));
  console.log("✅ System wallet created and saved to", WALLET_FILE);
  console.log("⚠️  IMPORTANT: Back up this file! It contains the master keys.");
  return walletData;
}
function derivePrivateKey(mnemonic: string, addressIndex: number): Buffer {
  const seed = bip39.mnemonicToSeedSync(mnemonic);
  const rootSeed = crypto.pbkdf2Sync(seed, "cardano-wallet", 2048, 64, "sha512");
  const accountSeed = crypto.createHmac("sha512", "address-derivation").update(rootSeed).update(Buffer.from(addressIndex.toString())).digest();
  return accountSeed.slice(0, 32);
}
function calculateAddressIndex(userId: string, invoiceNumber: number): number {
  const userIdHash = crypto.createHash("sha256").update(userId).digest();
  const userIdNum = userIdHash.readUInt32BE(0) % 10000;
  return userIdNum * 100000 + invoiceNumber;
}
export async function generateUniqueAddress(invoiceId: string, invoiceNumber: number, userId: string): Promise<AddressResult> {
  try {
    const CardanoWasm = await getCardanoWasm();
    const wallet = initializeSystemWallet();
    const addressIndex = calculateAddressIndex(userId, invoiceNumber);
    const privateKeyBytes = derivePrivateKey(wallet.mnemonic, addressIndex);
    const privateKey = CardanoWasm.PrivateKey.from_normal_bytes(privateKeyBytes);
    const publicKey = privateKey.to_public();
    const paymentKeyHash = publicKey.hash();
    const networkId = process.env.NEXT_PUBLIC_NETWORK === "mainnet" ? NETWORK.MAINNET : NETWORK.TESTNET;
    const baseAddr = CardanoWasm.BaseAddress.new(networkId, CardanoWasm.Credential.from_keyhash(paymentKeyHash), CardanoWasm.Credential.from_keyhash(paymentKeyHash));
    const address = baseAddr.to_address().to_bech32();
    return {
      address,
      derivationPath: `m/1852'/1815'/0'/0/${addressIndex}`,
      derivationIndex: addressIndex,
      invoiceId,
      userId
    };
  } catch (error) {
    console.error("Error generating address:", error);
    throw new Error("Failed to generate unique address: " + (error instanceof Error ? error.message : String(error)));
  }
}
export async function getPrivateKeyForInvoice(invoiceNumber: number, userId: string): Promise<any> {
  const CardanoWasm = await getCardanoWasm();
  const wallet = initializeSystemWallet();
  const addressIndex = calculateAddressIndex(userId, invoiceNumber);
  const privateKeyBytes = derivePrivateKey(wallet.mnemonic, addressIndex);
  return CardanoWasm.PrivateKey.from_normal_bytes(privateKeyBytes);
}
export function isValidCardanoAddress(address: string): boolean {
  if (!address || typeof address !== "string") return false;
  const validPrefixes = ["addr1", "addr_test1"];
  const hasValidPrefix = validPrefixes.some(p => address.startsWith(p));
  if (!hasValidPrefix) return false;
  if (address.length < 50) return false;
  const bech32Regex = /^[a-z0-9]+$/;
  return bech32Regex.test(address);
}
export async function generateTestAddress(index: number): Promise<AddressResult> {
  return generateUniqueAddress(`test-invoice-${index}`, index, "test-user");
}
export default {
  initializeSystemWallet,
  generateUniqueAddress,
  getPrivateKeyForInvoice,
  isValidCardanoAddress,
  generateTestAddress
};