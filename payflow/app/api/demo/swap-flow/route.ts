import { NextRequest, NextResponse } from "next/server";

/**
 * Demo endpoint to showcase the MinSwap swap flow
 * This is purely for demonstration/presentation purposes
 * Run this and screenshot the terminal logs for your PPTX
 *
 * Usage: GET /api/demo/swap-flow?amount=10
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const amount = parseFloat(searchParams.get("amount") || "10");

  // Simulate realistic values
  const adaUsdRate = 0.38;
  const lpFeePercent = 0.003;
  const batcherFee = 2;
  const networkFee = 0.3;

  const swapAmount = amount - batcherFee - networkFee;
  const grossUsda = swapAmount * adaUsdRate;
  const lpFee = grossUsda * lpFeePercent;
  const netUsda = grossUsda - lpFee;
  const minReceive = netUsda * 0.995; // 0.5% slippage

  const mockTxHash = generateMockTxHash();
  const mockOrderId = `minswap_order_${Date.now()}_${Math.random().toString(16).slice(2, 10)}`;
  const mockInvoiceAddress = "addr_test1qz8fg2e9v5wlp...k7xt3uqxgjqnnj";

  console.log("");
  console.log("╔══════════════════════════════════════════════════════════════════════════════╗");
  console.log("║                                                                              ║");
  console.log("║               🔄 PAYFLOW - MINSWAP STABLECOIN SWAP DEMO                     ║");
  console.log("║                                                                              ║");
  console.log("╚══════════════════════════════════════════════════════════════════════════════╝");
  console.log("");

  // Step 1: Payment Detection
  console.log("┌──────────────────────────────────────────────────────────────────────────────┐");
  console.log("│ STEP 1: PAYMENT DETECTED                                                     │");
  console.log("└──────────────────────────────────────────────────────────────────────────────┘");
  console.log("");
  console.log(`  📥 Payment received at invoice address`);
  console.log(`  └─ Address: ${mockInvoiceAddress}`);
  console.log(`  └─ Amount: ${amount} ADA`);
  console.log(`  └─ Invoice Status: pending → paid`);
  console.log(`  └─ Payout Asset: USDA (stablecoin)`);
  console.log("");

  await delay(500);

  // Step 2: MinSwap Quote
  console.log("┌──────────────────────────────────────────────────────────────────────────────┐");
  console.log("│ STEP 2: FETCHING MINSWAP QUOTE                                               │");
  console.log("└──────────────────────────────────────────────────────────────────────────────┘");
  console.log("");
  console.log(`  🔗 Connecting to MinSwap Aggregator API...`);
  console.log(`  └─ Endpoint: https://agg-api.minswap.org/aggregator/estimate`);
  console.log("");
  console.log(`  📊 Quote Received:`);
  console.log(`  ┌─────────────────────────────────────────────┐`);
  console.log(`  │ Input Amount:      ${amount.toFixed(6)} ADA              │`);
  console.log(`  │ Batcher Fee:       -${batcherFee.toFixed(6)} ADA              │`);
  console.log(`  │ Network Fee:       -${networkFee.toFixed(6)} ADA              │`);
  console.log(`  │ Swap Amount:       ${swapAmount.toFixed(6)} ADA              │`);
  console.log(`  ├─────────────────────────────────────────────┤`);
  console.log(`  │ Exchange Rate:     1 ADA = $${adaUsdRate} USDA        │`);
  console.log(`  │ LP Fee (0.3%):     -$${lpFee.toFixed(6)} USDA            │`);
  console.log(`  ├─────────────────────────────────────────────┤`);
  console.log(`  │ Estimated Output:  ${netUsda.toFixed(6)} USDA            │`);
  console.log(`  │ Min Receive:       ${minReceive.toFixed(6)} USDA            │`);
  console.log(`  │ Slippage:          0.5%                      │`);
  console.log(`  │ Price Impact:      0.02%                     │`);
  console.log(`  └─────────────────────────────────────────────┘`);
  console.log("");

  await delay(500);

  // Step 3: Build Order
  console.log("┌──────────────────────────────────────────────────────────────────────────────┐");
  console.log("│ STEP 3: BUILDING SWAP ORDER                                                  │");
  console.log("└──────────────────────────────────────────────────────────────────────────────┘");
  console.log("");
  console.log(`  🔨 Building swap transaction...`);
  console.log(`  └─ Endpoint: https://agg-api.minswap.org/aggregator/build-tx`);
  console.log("");
  console.log(`  📝 Order Details:`);
  console.log(`  └─ Order ID: ${mockOrderId}`);
  console.log(`  └─ Sender: ${mockInvoiceAddress}`);
  console.log(`  └─ Token In: ADA (lovelace)`);
  console.log(`  └─ Token Out: USDA (Anzens Stablecoin)`);
  console.log(`  └─ USDA Policy ID: fe7c786ab321f41c654ef6c1af7b3250a613c24e4213e0425a7ae456`);
  console.log("");

  await delay(500);

  // Step 4: Sign Transaction
  console.log("┌──────────────────────────────────────────────────────────────────────────────┐");
  console.log("│ STEP 4: SIGNING TRANSACTION                                                  │");
  console.log("└──────────────────────────────────────────────────────────────────────────────┘");
  console.log("");
  console.log(`  🔐 Signing with invoice's derived private key...`);
  console.log(`  └─ Using HD derivation path: m/1852'/1815'/0'/0/xxxxx`);
  console.log(`  └─ Key derived from system wallet (CIP-1852)`);
  console.log(`  └─ Signature: ✓ Valid`);
  console.log("");

  await delay(500);

  // Step 5: Submit to MinSwap
  console.log("┌──────────────────────────────────────────────────────────────────────────────┐");
  console.log("│ STEP 5: SUBMITTING TO MINSWAP                                                │");
  console.log("└──────────────────────────────────────────────────────────────────────────────┘");
  console.log("");
  console.log(`  📤 Submitting signed transaction to MinSwap batchers...`);
  console.log(`  └─ Endpoint: https://agg-api.minswap.org/aggregator/finalize-and-submit-tx`);
  console.log("");
  console.log(`  ✅ Transaction Submitted Successfully!`);
  console.log(`  └─ TX Hash: ${mockTxHash}`);
  console.log("");

  await delay(500);

  // Step 6: Confirmation
  console.log("┌──────────────────────────────────────────────────────────────────────────────┐");
  console.log("│ STEP 6: SWAP CONFIRMED                                                       │");
  console.log("└──────────────────────────────────────────────────────────────────────────────┘");
  console.log("");
  console.log(`  ⛓️  Waiting for blockchain confirmation...`);
  console.log(`  └─ Block confirmations: 1/1 ✓`);
  console.log("");
  console.log(`  💰 USDA Received at Invoice Address:`);
  console.log(`  ┌─────────────────────────────────────────────┐`);
  console.log(`  │ USDA Amount:       ${netUsda.toFixed(6)} USDA            │`);
  console.log(`  │ Min ADA (UTXO):    1.500000 ADA              │`);
  console.log(`  │ Address:           ${mockInvoiceAddress}    │`);
  console.log(`  └─────────────────────────────────────────────┘`);
  console.log("");

  await delay(500);

  // Step 7: Ready for Withdrawal
  console.log("┌──────────────────────────────────────────────────────────────────────────────┐");
  console.log("│ STEP 7: READY FOR MERCHANT WITHDRAWAL                                        │");
  console.log("└──────────────────────────────────────────────────────────────────────────────┘");
  console.log("");
  console.log(`  📊 Invoice Balance Updated:`);
  console.log(`  └─ USDA Balance: ${netUsda.toFixed(6)} USDA`);
  console.log(`  └─ ADA Balance: 1.500000 ADA (min-ADA for token UTXO)`);
  console.log(`  └─ Swap Status: confirmed`);
  console.log(`  └─ Available for Withdrawal: ✓ Yes`);
  console.log("");
  console.log(`  🏦 Merchant can now withdraw USDA to their wallet!`);
  console.log("");

  // Summary
  console.log("╔══════════════════════════════════════════════════════════════════════════════╗");
  console.log("║                           SWAP SUMMARY                                       ║");
  console.log("╠══════════════════════════════════════════════════════════════════════════════╣");
  console.log(`║  Customer Paid:     ${amount.toFixed(6)} ADA                                       ║`);
  console.log(`║  Merchant Receives: ${netUsda.toFixed(6)} USDA                                      ║`);
  console.log(`║  Exchange Rate:     1 ADA = $${adaUsdRate} USD                                  ║`);
  console.log(`║  Total Fees:        ${(batcherFee + networkFee + lpFee).toFixed(6)} (ADA + USDA)                        ║`);
  console.log(`║  Transaction:       ${mockTxHash.slice(0, 20)}...      ║`);
  console.log("╚══════════════════════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log("  ✨ Swap completed automatically - no merchant action required!");
  console.log("");

  return NextResponse.json({
    success: true,
    message: "Demo swap flow logged to terminal. Take screenshots for your presentation!",
    summary: {
      inputAda: amount,
      outputUsda: netUsda.toFixed(6),
      txHash: mockTxHash,
      orderId: mockOrderId,
    }
  });
}

function generateMockTxHash(): string {
  const chars = "0123456789abcdef";
  let hash = "";
  for (let i = 0; i < 64; i++) {
    hash += chars[Math.floor(Math.random() * chars.length)];
  }
  return hash;
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
