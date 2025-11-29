import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSwapEngine, adaToLovelace, formatUsda } from "@/lib/minswap";
import { MINSWAP_CONFIG } from "@/lib/constants";

/**
 * GET /api/invoices/[id]/quote
 * Get a real-time ADA → USDA swap quote for an invoice
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: invoiceId } = await params;
    const supabase = await createClient();

    // Get invoice details
    const { data: invoice, error: invoiceError } = await supabase
      .from("invoices")
      .select("*")
      .eq("id", invoiceId)
      .single();

    if (invoiceError || !invoice) {
      return NextResponse.json(
        { error: "Invoice not found" },
        { status: 404 }
      );
    }

    const invoiceData = invoice as any;

    // Check if invoice is for USDA payout
    if (invoiceData.payout_asset !== "USDA") {
      return NextResponse.json(
        { error: "Invoice is not configured for USDA payout" },
        { status: 400 }
      );
    }

    // Get the ADA amount to swap
    const adaAmount = parseFloat(invoiceData.amount);
    if (isNaN(adaAmount) || adaAmount <= 0) {
      return NextResponse.json(
        { error: "Invalid invoice amount" },
        { status: 400 }
      );
    }

    // Convert to lovelace (minus estimated fees)
    // Reserve ~2.5 ADA for batcher fee + network fees
    const reservedAda = 2.5;
    const swapAmount = Math.max(adaAmount - reservedAda, 0);

    if (swapAmount <= 0) {
      return NextResponse.json(
        { error: "Invoice amount too small for swap (need > 2.5 ADA)" },
        { status: 400 }
      );
    }

    const amountLovelace = adaToLovelace(swapAmount);

    // Get quote from MinSwap
    const swapEngine = getSwapEngine();
    const quote = await swapEngine.getQuote(
      amountLovelace,
      MINSWAP_CONFIG.defaultSlippage
    );

    // Format response
    return NextResponse.json({
      invoiceId,
      adaAmount: invoiceData.amount,
      swapAmount: swapAmount.toFixed(6),
      estimatedUsda: formatUsda(quote.estimatedOutput).toFixed(6),
      minReceiveUsda: formatUsda(quote.minReceive).toFixed(6),
      slippagePercent: MINSWAP_CONFIG.defaultSlippage,
      priceImpact: quote.priceImpact,
      fees: {
        batcherFee: "2.0", // ADA
        lpFeePercent: "0.3",
        reservedForFees: reservedAda.toFixed(2),
      },
      quoteValidUntil: new Date(quote.validUntil).toISOString(),
      isSimulated: quote.isSimulated || false,
      note: quote.isSimulated
        ? "Quote simulated for demo (testnet). In production with mainnet tokens, real MinSwap rates would apply."
        : "Live quote from MinSwap",
      raw: {
        amountLovelace,
        estimatedOutputRaw: quote.estimatedOutput,
        minReceiveRaw: quote.minReceive,
      },
    });
  } catch (error: any) {
    console.error("[Quote API] Error:", error);

    // Check for specific MinSwap errors
    if (error.message?.includes("liquidity")) {
      return NextResponse.json(
        { error: "Insufficient liquidity in pool" },
        { status: 503 }
      );
    }

    return NextResponse.json(
      { error: error.message || "Failed to get quote" },
      { status: 500 }
    );
  }
}
