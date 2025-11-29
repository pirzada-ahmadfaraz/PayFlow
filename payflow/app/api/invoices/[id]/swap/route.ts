import { NextRequest, NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getSwapEngine, adaToLovelace, formatUsda } from "@/lib/minswap";
import { getAddressUtxos, calculateAdaBalance } from "@/lib/blockfrost";
import { MINSWAP_CONFIG, SWAP_STATUS } from "@/lib/constants";

/**
 * POST /api/invoices/[id]/swap
 * Trigger a swap for an invoice (manual trigger or retry)
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: invoiceId } = await params;
    const supabase = await createClient();
    const serviceSupabase = await createServiceClient();

    // Get current user
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { force = false, maxSlippage } = body;

    // Get invoice with address
    const { data: invoice, error: invoiceError } = await supabase
      .from("invoices")
      .select(`
        *,
        invoice_addresses (address, derivation_index)
      `)
      .eq("id", invoiceId)
      .eq("user_id", user.id)
      .single();

    if (invoiceError || !invoice) {
      return NextResponse.json(
        { error: "Invoice not found" },
        { status: 404 }
      );
    }

    const invoiceData = invoice as any;

    // Validate invoice can be swapped
    if (invoiceData.payout_asset !== "USDA") {
      return NextResponse.json(
        { error: "Invoice is not configured for USDA payout" },
        { status: 400 }
      );
    }

    // Check status - only allow swap for paid/confirmed invoices
    const validStatuses = ["paid", "overpaid", "confirmed"];
    if (!force && !validStatuses.includes(invoiceData.status)) {
      return NextResponse.json(
        {
          error: `Cannot swap invoice with status: ${invoiceData.status}`,
          validStatuses,
        },
        { status: 400 }
      );
    }

    // Check swap status - don't re-swap if already done
    if (!force && invoiceData.swap_status === "confirmed") {
      return NextResponse.json(
        { error: "Invoice has already been swapped" },
        { status: 400 }
      );
    }

    // Get invoice address
    const invoiceAddress = Array.isArray(invoiceData.invoice_addresses)
      ? invoiceData.invoice_addresses[0]?.address
      : invoiceData.invoice_addresses?.address;

    if (!invoiceAddress) {
      return NextResponse.json(
        { error: "Invoice has no payment address" },
        { status: 400 }
      );
    }

    // Check actual balance on-chain
    const utxos = await getAddressUtxos(invoiceAddress);
    const adaBalance = calculateAdaBalance(utxos);

    if (adaBalance < 3) {
      return NextResponse.json(
        {
          error: "Insufficient ADA balance for swap",
          balance: adaBalance,
          minimumRequired: 3,
        },
        { status: 400 }
      );
    }

    // Reserve fees and calculate swap amount
    const reservedAda = 2.5;
    const swapAmount = adaBalance - reservedAda;
    const amountLovelace = adaToLovelace(swapAmount);

    // Update swap status to pending
    await (serviceSupabase as any)
      .from("invoices")
      .update({ swap_status: SWAP_STATUS.PENDING })
      .eq("id", invoiceId);

    // Execute the swap
    const swapEngine = getSwapEngine();
    const slippage = Math.min(
      maxSlippage || MINSWAP_CONFIG.defaultSlippage,
      MINSWAP_CONFIG.maxSlippage
    );

    console.log(`[Swap API] Executing swap for invoice ${invoiceId}`);
    console.log(`[Swap API] Amount: ${swapAmount} ADA, Slippage: ${slippage}%`);

    const result = await swapEngine.executeSwap(
      invoiceAddress,
      invoiceData.invoice_number,
      user.id,
      amountLovelace,
      slippage
    );

    // Record swap attempt
    const swapAttempt = {
      invoice_id: invoiceId,
      amount_ada_lovelace: amountLovelace,
      estimated_usda: result.actualOutput || "0",
      min_receive_usda: "0",
      slippage_percent: slippage,
      swap_tx_hash: result.txHash || null,
      status: result.status,
      error_reason: result.error || null,
      actual_usda_received: result.isSimulated ? result.actualOutput : null,
    };

    await (serviceSupabase as any)
      .from("swap_attempts")
      .insert(swapAttempt);

    // Update invoice swap status
    // In demo mode, swaps complete immediately
    const newSwapStatus = result.success
      ? (result.isSimulated ? SWAP_STATUS.CONFIRMED : SWAP_STATUS.SUBMITTED)
      : SWAP_STATUS.FAILED;

    await (serviceSupabase as any)
      .from("invoices")
      .update({ swap_status: newSwapStatus })
      .eq("id", invoiceId);

    // In demo mode, update invoice balance
    if (result.success && result.isSimulated && result.actualOutput) {
      await (serviceSupabase as any)
        .from("invoice_balances")
        .upsert({
          invoice_id: invoiceId,
          usda_balance: result.actualOutput,
          last_checked_at: new Date().toISOString(),
        });
    }

    if (result.success) {
      return NextResponse.json({
        success: true,
        txHash: result.txHash,
        status: newSwapStatus,
        estimatedUsda: result.actualOutput
          ? formatUsda(result.actualOutput).toFixed(6)
          : null,
        isSimulated: result.isSimulated,
        message: result.isSimulated
          ? "Swap completed successfully (demo mode - simulated for testnet)."
          : "Swap submitted successfully. It may take a few minutes to confirm.",
      });
    } else {
      return NextResponse.json(
        {
          success: false,
          error: result.error,
          status: result.status,
        },
        { status: 500 }
      );
    }
  } catch (error: any) {
    console.error("[Swap API] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to execute swap" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/invoices/[id]/swap
 * Get swap status for an invoice
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: invoiceId } = await params;
    const supabase = await createClient();

    // Get invoice with swap attempts
    const { data: invoice, error: invoiceError } = await supabase
      .from("invoices")
      .select(`
        id,
        status,
        swap_status,
        payout_asset,
        amount
      `)
      .eq("id", invoiceId)
      .single();

    if (invoiceError || !invoice) {
      return NextResponse.json(
        { error: "Invoice not found" },
        { status: 404 }
      );
    }

    // Get swap attempts
    const { data: swapAttempts } = await (supabase as any)
      .from("swap_attempts")
      .select("*")
      .eq("invoice_id", invoiceId)
      .order("created_at", { ascending: false });

    const invoiceData = invoice as any;
    const latestAttempt = swapAttempts?.[0];

    return NextResponse.json({
      invoiceId,
      payoutAsset: invoiceData.payout_asset,
      invoiceStatus: invoiceData.status,
      swapStatus: invoiceData.swap_status,
      swapAttempts: swapAttempts?.length || 0,
      latestAttempt: latestAttempt
        ? {
            status: latestAttempt.status,
            txHash: latestAttempt.swap_tx_hash,
            estimatedUsda: latestAttempt.estimated_usda
              ? formatUsda(latestAttempt.estimated_usda).toFixed(6)
              : null,
            error: latestAttempt.error_reason,
            createdAt: latestAttempt.created_at,
          }
        : null,
    });
  } catch (error: any) {
    console.error("[Swap Status API] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to get swap status" },
      { status: 500 }
    );
  }
}
