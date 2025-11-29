import { Transaction, IWallet } from "@meshsdk/core";
import { InvoicePayload } from "./invoice";
import { ASSETS, PLATFORM_ADDRESS, MIN_ADA_FOR_TOKEN, EXPLORER_URL, AssetKey } from "./constants";
import { toLovelace } from "./utils";
export interface TransactionResult {
  success: boolean;
  txHash?: string;
  error?: string;
  explorerUrl?: string;
}
export interface FeeBreakdown {
  totalAmount: number;
  merchantAmount: number;
  platformFee: number;
  feePercentage: number;
  currency: AssetKey;
  minAdaRequired: number;
}
export function calculateFeeBreakdown(invoice: InvoicePayload): FeeBreakdown {
  const totalAmount = parseFloat(invoice.a);
  const platformFee = totalAmount * invoice.f;
  const merchantAmount = totalAmount - platformFee;
  const isToken = invoice.c !== "ADA";
  return {
    totalAmount,
    merchantAmount,
    platformFee,
    feePercentage: invoice.f * 100,
    currency: invoice.c,
    minAdaRequired: isToken ? MIN_ADA_FOR_TOKEN * 2 / 1_000_000 : 0
  };
}
export async function buildAndSubmitPayment(wallet: IWallet, invoice: InvoicePayload): Promise<TransactionResult> {
  try {
    const feeBreakdown = calculateFeeBreakdown(invoice);
    const tx = new Transaction({
      initiator: wallet
    });
    if (invoice.c === "ADA") {
      const merchantLovelace = toLovelace(feeBreakdown.merchantAmount);
      const platformLovelace = toLovelace(feeBreakdown.platformFee);
      tx.sendLovelace(invoice.r, merchantLovelace);
      if (feeBreakdown.platformFee >= 1) {
        tx.sendLovelace(PLATFORM_ADDRESS, platformLovelace);
      }
    } else {
      const asset = ASSETS[invoice.c];
      if (!asset || !asset.policyId) {
        return {
          success: false,
          error: "Invalid currency specified"
        };
      }
      const minAdaLovelace = MIN_ADA_FOR_TOKEN.toString();
      const tokenDecimals = asset.decimals;
      const merchantTokenAmount = Math.floor(feeBreakdown.merchantAmount * Math.pow(10, tokenDecimals)).toString();
      const platformTokenAmount = Math.floor(feeBreakdown.platformFee * Math.pow(10, tokenDecimals)).toString();
      tx.sendAssets(invoice.r, [{
        unit: "lovelace",
        quantity: minAdaLovelace
      }, {
        unit: asset.unit,
        quantity: merchantTokenAmount
      }]);
      if (feeBreakdown.platformFee >= 0.01) {
        tx.sendAssets(PLATFORM_ADDRESS, [{
          unit: "lovelace",
          quantity: minAdaLovelace
        }, {
          unit: asset.unit,
          quantity: platformTokenAmount
        }]);
      }
    }
    tx.setMetadata(674, {
      msg: [`PayFlow Invoice`, `Order: ${invoice.m}`, `Amount: ${invoice.a} ${invoice.c}`, `Nonce: ${invoice.n}`]
    });
    const unsignedTx = await tx.build();
    const signedTx = await wallet.signTx(unsignedTx);
    const txHash = await wallet.submitTx(signedTx);
    return {
      success: true,
      txHash,
      explorerUrl: `${EXPLORER_URL}/transaction/${txHash}`
    };
  } catch (err) {
    console.error("Transaction failed:", err);
    let errorMessage = "Transaction failed";
    if (err instanceof Error) {
      const msg = err.message.toLowerCase();
      if (msg.includes("insufficient") || msg.includes("not enough")) {
        errorMessage = "Insufficient funds in your wallet";
      } else if (msg.includes("user declined") || msg.includes("user rejected") || msg.includes("cancelled")) {
        errorMessage = "Transaction was cancelled";
      } else if (msg.includes("network")) {
        errorMessage = "Network error - please try again";
      } else {
        errorMessage = err.message;
      }
    }
    return {
      success: false,
      error: errorMessage
    };
  }
}
export async function checkWalletBalance(wallet: IWallet, invoice: InvoicePayload): Promise<{
  sufficient: boolean;
  balance: number;
  required: number;
  error?: string;
}> {
  try {
    const feeBreakdown = calculateFeeBreakdown(invoice);
    if (invoice.c === "ADA") {
      const lovelaceBalance = await wallet.getLovelace();
      const balance = parseInt(lovelaceBalance) / 1_000_000;
      const required = feeBreakdown.totalAmount + 2;
      return {
        sufficient: balance >= required,
        balance,
        required
      };
    } else {
      const asset = ASSETS[invoice.c];
      if (!asset || !asset.policyId) {
        return {
          sufficient: false,
          balance: 0,
          required: 0,
          error: "Invalid currency"
        };
      }
      const assets = await wallet.getAssets();
      const tokenAsset = assets.find(a => a.unit === asset.unit);
      const tokenBalance = tokenAsset ? parseInt(tokenAsset.quantity) / Math.pow(10, asset.decimals) : 0;
      const lovelaceBalance = await wallet.getLovelace();
      const adaBalance = parseInt(lovelaceBalance) / 1_000_000;
      const adaRequired = feeBreakdown.minAdaRequired + 2;
      const hasEnoughTokens = tokenBalance >= feeBreakdown.totalAmount;
      const hasEnoughAda = adaBalance >= adaRequired;
      return {
        sufficient: hasEnoughTokens && hasEnoughAda,
        balance: tokenBalance,
        required: feeBreakdown.totalAmount,
        error: !hasEnoughTokens ? `Insufficient ${asset.symbol} balance` : !hasEnoughAda ? `Need at least ${adaRequired.toFixed(2)} ADA for transaction fees` : undefined
      };
    }
  } catch (err) {
    console.error("Balance check failed:", err);
    return {
      sufficient: false,
      balance: 0,
      required: 0,
      error: "Failed to check wallet balance"
    };
  }
}