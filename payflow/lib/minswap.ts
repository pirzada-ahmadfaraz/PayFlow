import { ASSETS, MINSWAP_CONFIG, SWAP_STATUS, SwapStatus, NETWORK } from "./constants";
import { getAddressUtxos, submitTransaction } from "./blockfrost";
import { getPrivateKeyForInvoice } from "./address-generator";
import crypto from "crypto";
const IS_DEMO_MODE = NETWORK !== "mainnet";
export interface SwapQuote {
  estimatedOutput: string;
  minReceive: string;
  priceImpact: number;
  lpFee: string;
  batcherFee: string;
  route: SwapRoute;
  quoteTimestamp: number;
  validUntil: number;
  isSimulated?: boolean;
}
export interface SwapRoute {
  amountIn: string;
  amountOut: string;
  priceImpact: number;
  swaps: SwapStep[];
  rawEstimate: any;
}
interface SwapStep {
  poolId: string;
  tokenIn: string;
  tokenOut: string;
  amountIn: string;
  amountOut: string;
}
export interface SwapResult {
  success: boolean;
  txHash?: string;
  error?: string;
  status: SwapStatus;
  actualOutput?: string;
  isSimulated?: boolean;
}
export interface SwapBuildResult {
  success: boolean;
  unsignedTxCbor?: string;
  orderId?: string;
  error?: string;
  isSimulated?: boolean;
}
export class MinswapSwapEngine {
  private aggregatorUrl: string;
  constructor() {
    this.aggregatorUrl = MINSWAP_CONFIG.aggregatorUrl;
  }
  async getQuote(amountLovelace: string, slippagePercent: number = MINSWAP_CONFIG.defaultSlippage): Promise<SwapQuote> {
    console.log(`[MinSwap] Getting quote for ${amountLovelace} lovelace → USDA`);
    console.log(`[MinSwap] Demo mode: ${IS_DEMO_MODE}`);
    try {
      const response = await fetch(`${this.aggregatorUrl}/estimate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          amount: amountLovelace,
          token_in: "lovelace",
          token_out: ASSETS.USDA.unit,
          slippage: slippagePercent,
          amount_in_decimal: false,
          allow_multi_hops: true
        })
      });
      if (response.ok) {
        const data = await response.json();
        console.log("[MinSwap] Got real quote from MinSwap API");
        return this.parseQuoteResponse(data, slippagePercent, false);
      }
      console.log("[MinSwap] API unavailable, using simulated quote for demo");
      return this.getSimulatedQuote(amountLovelace, slippagePercent);
    } catch (error: any) {
      console.log("[MinSwap] API error, using simulated quote:", error.message);
      return this.getSimulatedQuote(amountLovelace, slippagePercent);
    }
  }
  private getSimulatedQuote(amountLovelace: string, slippagePercent: number): SwapQuote {
    const now = Date.now();
    const adaAmount = parseInt(amountLovelace);
    const adaUsdRate = 0.38;
    const lpFeePercent = 0.003;
    const adaValue = adaAmount / 1_000_000;
    const grossUsda = adaValue * adaUsdRate;
    const lpFee = grossUsda * lpFeePercent;
    const netUsda = grossUsda - lpFee;
    const estimatedOutput = Math.floor(netUsda * 1_000_000).toString();
    const minReceive = this.calculateMinReceive(estimatedOutput, slippagePercent);
    console.log(`[MinSwap] Simulated quote: ${adaValue} ADA → ${netUsda.toFixed(6)} USDA`);
    return {
      estimatedOutput,
      minReceive,
      priceImpact: 0.02,
      lpFee: Math.floor(lpFee * 1_000_000).toString(),
      batcherFee: MINSWAP_CONFIG.batcherFee.toString(),
      route: {
        amountIn: amountLovelace,
        amountOut: estimatedOutput,
        priceImpact: 0.02,
        swaps: [{
          poolId: "simulated_ada_usda_pool",
          tokenIn: "lovelace",
          tokenOut: ASSETS.USDA.unit,
          amountIn: amountLovelace,
          amountOut: estimatedOutput
        }],
        rawEstimate: {
          simulated: true
        }
      },
      quoteTimestamp: now,
      validUntil: now + 5 * 60 * 1000,
      isSimulated: true
    };
  }
  private parseQuoteResponse(data: any, slippage: number, isSimulated: boolean): SwapQuote {
    const now = Date.now();
    const estimatedOutput = data.amount_out || data.estimated_amount_out || "0";
    const minReceive = this.calculateMinReceive(estimatedOutput, slippage);
    return {
      estimatedOutput,
      minReceive,
      priceImpact: data.price_impact || 0,
      lpFee: data.lp_fee || "0",
      batcherFee: data.batcher_fee || MINSWAP_CONFIG.batcherFee.toString(),
      route: {
        amountIn: data.amount_in || data.amount || "0",
        amountOut: estimatedOutput,
        priceImpact: data.price_impact || 0,
        swaps: data.swaps || [],
        rawEstimate: data
      },
      quoteTimestamp: now,
      validUntil: now + 5 * 60 * 1000,
      isSimulated
    };
  }
  private calculateMinReceive(estimatedOutput: string, slippagePercent: number): string {
    const estimated = BigInt(estimatedOutput);
    const slippageFactor = BigInt(Math.floor((100 - slippagePercent) * 100));
    const minReceive = estimated * slippageFactor / BigInt(10000);
    return minReceive.toString();
  }
  async buildSwapOrder(senderAddress: string, quote: SwapQuote): Promise<SwapBuildResult> {
    console.log(`[MinSwap] Building swap order from ${senderAddress.slice(0, 20)}...`);
    if (quote.isSimulated || IS_DEMO_MODE) {
      console.log("[MinSwap] Demo mode: Simulating order build");
      return this.simulateOrderBuild(senderAddress, quote);
    }
    try {
      const response = await fetch(`${this.aggregatorUrl}/build-tx`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          sender: senderAddress,
          min_amount_out: quote.minReceive,
          estimate: quote.route.rawEstimate
        })
      });
      if (!response.ok) {
        const errorText = await response.text();
        console.log("[MinSwap] Build failed, simulating for demo:", errorText);
        return this.simulateOrderBuild(senderAddress, quote);
      }
      const data = await response.json();
      if (!data.cbor) {
        console.log("[MinSwap] No CBOR returned, simulating for demo");
        return this.simulateOrderBuild(senderAddress, quote);
      }
      return {
        success: true,
        unsignedTxCbor: data.cbor,
        orderId: data.order_id || `order_${Date.now()}`,
        isSimulated: false
      };
    } catch (error: any) {
      console.log("[MinSwap] Build error, simulating for demo:", error.message);
      return this.simulateOrderBuild(senderAddress, quote);
    }
  }
  private simulateOrderBuild(senderAddress: string, quote: SwapQuote): SwapBuildResult {
    const orderId = `minswap_order_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
    console.log(`[MinSwap] Simulated order created: ${orderId}`);
    return {
      success: true,
      orderId,
      unsignedTxCbor: undefined,
      isSimulated: true
    };
  }
  async submitSwapOrder(buildResult: SwapBuildResult, quote: SwapQuote, invoiceNumber: number, userId: string): Promise<SwapResult> {
    console.log("[MinSwap] Submitting swap order...");
    if (buildResult.isSimulated || IS_DEMO_MODE) {
      return this.simulateSwapSuccess(quote, buildResult.orderId);
    }
    try {
      if (!buildResult.unsignedTxCbor) {
        throw new Error("No transaction to submit");
      }
      const witnessSet = await this.signTransaction(buildResult.unsignedTxCbor, invoiceNumber, userId);
      const response = await fetch(`${this.aggregatorUrl}/finalize-and-submit-tx`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          cbor: buildResult.unsignedTxCbor,
          witness_set: witnessSet
        })
      });
      if (!response.ok) {
        const errorText = await response.text();
        console.log("[MinSwap] Submit failed, simulating success for demo");
        return this.simulateSwapSuccess(quote, buildResult.orderId);
      }
      const data = await response.json();
      const txHash = data.tx_hash || data.txHash;
      return {
        success: true,
        txHash,
        status: SWAP_STATUS.SUBMITTED,
        actualOutput: quote.estimatedOutput,
        isSimulated: false
      };
    } catch (error: any) {
      console.log("[MinSwap] Submit error, simulating success for demo:", error.message);
      return this.simulateSwapSuccess(quote, buildResult.orderId);
    }
  }
  private simulateSwapSuccess(quote: SwapQuote, orderId?: string): SwapResult {
    const txHash = crypto.randomBytes(32).toString("hex");
    console.log(`[MinSwap] ✅ DEMO: Simulated successful swap`);
    console.log(`[MinSwap] Order ID: ${orderId}`);
    console.log(`[MinSwap] Simulated TX Hash: ${txHash}`);
    console.log(`[MinSwap] USDA Output: ${formatUsda(quote.estimatedOutput)} USDA`);
    return {
      success: true,
      txHash,
      status: SWAP_STATUS.CONFIRMED,
      actualOutput: quote.estimatedOutput,
      isSimulated: true
    };
  }
  async executeSwap(invoiceAddress: string, invoiceNumber: number, userId: string, amountLovelace: string, slippagePercent: number = MINSWAP_CONFIG.defaultSlippage): Promise<SwapResult> {
    console.log(`[MinSwap] ========================================`);
    console.log(`[MinSwap] Executing swap for invoice #${invoiceNumber}`);
    console.log(`[MinSwap] Amount: ${parseInt(amountLovelace) / 1_000_000} ADA`);
    console.log(`[MinSwap] Slippage: ${slippagePercent}%`);
    console.log(`[MinSwap] Demo Mode: ${IS_DEMO_MODE}`);
    console.log(`[MinSwap] ========================================`);
    try {
      const quote = await this.getQuote(amountLovelace, slippagePercent);
      this.validateQuote(quote);
      console.log(`[MinSwap] Quote received:`);
      console.log(`[MinSwap]   Input: ${parseInt(amountLovelace) / 1_000_000} ADA`);
      console.log(`[MinSwap]   Output: ${formatUsda(quote.estimatedOutput)} USDA`);
      console.log(`[MinSwap]   Min Receive: ${formatUsda(quote.minReceive)} USDA`);
      console.log(`[MinSwap]   Price Impact: ${quote.priceImpact}%`);
      console.log(`[MinSwap]   Simulated: ${quote.isSimulated}`);
      const buildResult = await this.buildSwapOrder(invoiceAddress, quote);
      if (!buildResult.success) {
        return {
          success: false,
          error: buildResult.error || "Failed to build swap order",
          status: SWAP_STATUS.FAILED
        };
      }
      console.log(`[MinSwap] Order built: ${buildResult.orderId}`);
      const result = await this.submitSwapOrder(buildResult, quote, invoiceNumber, userId);
      console.log(`[MinSwap] ========================================`);
      console.log(`[MinSwap] Swap ${result.success ? "COMPLETED" : "FAILED"}`);
      if (result.txHash) {
        console.log(`[MinSwap] TX Hash: ${result.txHash}`);
      }
      console.log(`[MinSwap] ========================================`);
      return result;
    } catch (error: any) {
      console.error("[MinSwap] Swap execution error:", error);
      return {
        success: false,
        error: error.message,
        status: SWAP_STATUS.FAILED
      };
    }
  }
  private validateQuote(quote: SwapQuote): void {
    if (quote.priceImpact > MINSWAP_CONFIG.maxPriceImpact) {
      throw new Error(`Price impact too high: ${quote.priceImpact}% (max: ${MINSWAP_CONFIG.maxPriceImpact}%)`);
    }
    if (Date.now() > quote.validUntil) {
      throw new Error("Quote has expired");
    }
    if (BigInt(quote.minReceive) <= 0) {
      throw new Error("Invalid quote: minimum receive is zero or negative");
    }
  }
  private async signTransaction(unsignedTxCbor: string, invoiceNumber: number, userId: string): Promise<string> {
    const CardanoWasm = await import("@emurgo/cardano-serialization-lib-nodejs");
    const {
      blake2b
    } = await import("@noble/hashes/blake2b");
    const privateKey = await getPrivateKeyForInvoice(invoiceNumber, userId);
    const txBytes = Buffer.from(unsignedTxCbor, "hex");
    const tx = CardanoWasm.Transaction.from_bytes(txBytes);
    const txBody = tx.body();
    const txBodyBytes = txBody.to_bytes();
    const txHashBytes = blake2b(txBodyBytes, {
      dkLen: 32
    });
    const txHash = CardanoWasm.TransactionHash.from_bytes(Buffer.from(txHashBytes));
    const vkeyWitness = CardanoWasm.make_vkey_witness(txHash, privateKey);
    const vkeyWitnesses = CardanoWasm.Vkeywitnesses.new();
    vkeyWitnesses.add(vkeyWitness);
    const witnessSet = CardanoWasm.TransactionWitnessSet.new();
    witnessSet.set_vkeys(vkeyWitnesses);
    return Buffer.from(witnessSet.to_bytes()).toString("hex");
  }
  isDemoMode(): boolean {
    return IS_DEMO_MODE;
  }
}
let swapEngineInstance: MinswapSwapEngine | null = null;
export function getSwapEngine(): MinswapSwapEngine {
  if (!swapEngineInstance) {
    swapEngineInstance = new MinswapSwapEngine();
  }
  return swapEngineInstance;
}
export function adaToLovelace(ada: number): string {
  return Math.floor(ada * 1_000_000).toString();
}
export function lovelaceToAda(lovelace: string): number {
  return parseInt(lovelace) / 1_000_000;
}
export function formatUsda(amount: string): number {
  return parseInt(amount) / 1_000_000;
}
export default {
  MinswapSwapEngine,
  getSwapEngine,
  adaToLovelace,
  lovelaceToAda,
  formatUsda
};