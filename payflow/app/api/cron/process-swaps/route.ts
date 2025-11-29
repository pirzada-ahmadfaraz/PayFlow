import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getSwapEngine, adaToLovelace, formatUsda } from "@/lib/minswap";
import { getAddressUtxos, calculateAdaBalance } from "@/lib/blockfrost";
import { MINSWAP_CONFIG, SWAP_STATUS } from "@/lib/constants";
export async function GET(request: NextRequest) {
  const startTime = Date.now();
  console.log("[Process Swaps] Starting cron job...");
  try {
    const authHeader = request.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({
        error: "Unauthorized"
      }, {
        status: 401
      });
    }
    const supabase = await createServiceClient();
    const {
      data: invoices,
      error: fetchError
    } = await (supabase as any).from("invoices").select(`
        id,
        user_id,
        invoice_number,
        amount,
        status,
        swap_status,
        payout_asset,
        invoice_addresses (address, derivation_index)
      `).eq("payout_asset", "USDA").in("status", ["paid", "overpaid"]).or("swap_status.is.null,swap_status.eq.pending,swap_status.eq.failed").limit(10);
    if (fetchError) {
      console.error("[Process Swaps] Error fetching invoices:", fetchError);
      return NextResponse.json({
        error: "Failed to fetch invoices"
      }, {
        status: 500
      });
    }
    if (!invoices || invoices.length === 0) {
      console.log("[Process Swaps] No invoices to process");
      return NextResponse.json({
        message: "No invoices to process",
        processed: 0,
        duration: Date.now() - startTime
      });
    }
    console.log(`[Process Swaps] Found ${invoices.length} invoices to process`);
    const swapEngine = getSwapEngine();
    let processed = 0;
    let succeeded = 0;
    let failed = 0;
    const results: any[] = [];
    for (const invoice of invoices) {
      const invoiceData = invoice as any;
      console.log(`[Process Swaps] Processing invoice #${invoiceData.invoice_number}`);
      try {
        const invoiceAddress = Array.isArray(invoiceData.invoice_addresses) ? invoiceData.invoice_addresses[0]?.address : invoiceData.invoice_addresses?.address;
        if (!invoiceAddress) {
          console.log(`[Process Swaps] Invoice ${invoiceData.id} has no address, skipping`);
          continue;
        }
        const {
          data: existingAttempt
        } = await (supabase as any).from("swap_attempts").select("id, status").eq("invoice_id", invoiceData.id).eq("status", SWAP_STATUS.SUBMITTED).maybeSingle();
        if (existingAttempt) {
          console.log(`[Process Swaps] Invoice ${invoiceData.id} has in-flight swap, skipping`);
          continue;
        }
        if (invoiceData.swap_status === SWAP_STATUS.FAILED) {
          const {
            count
          } = await (supabase as any).from("swap_attempts").select("id", {
            count: "exact"
          }).eq("invoice_id", invoiceData.id).eq("status", SWAP_STATUS.FAILED);
          if (count && count >= MINSWAP_CONFIG.maxRetries) {
            console.log(`[Process Swaps] Invoice ${invoiceData.id} exceeded max retries, skipping`);
            continue;
          }
        }
        const utxos = await getAddressUtxos(invoiceAddress);
        const adaBalance = calculateAdaBalance(utxos);
        if (adaBalance < 3) {
          console.log(`[Process Swaps] Invoice ${invoiceData.id} has insufficient balance: ${adaBalance} ADA`);
          continue;
        }
        const reservedAda = 2.5;
        const swapAmount = adaBalance - reservedAda;
        const amountLovelace = adaToLovelace(swapAmount);
        await (supabase as any).from("invoices").update({
          swap_status: SWAP_STATUS.BUILDING
        }).eq("id", invoiceData.id);
        console.log(`[Process Swaps] Swapping ${swapAmount} ADA for invoice ${invoiceData.id}`);
        const result = await swapEngine.executeSwap(invoiceAddress, invoiceData.invoice_number, invoiceData.user_id, amountLovelace, MINSWAP_CONFIG.defaultSlippage);
        await (supabase as any).from("swap_attempts").insert({
          invoice_id: invoiceData.id,
          amount_ada_lovelace: amountLovelace,
          estimated_usda: result.actualOutput || "0",
          min_receive_usda: "0",
          slippage_percent: MINSWAP_CONFIG.defaultSlippage,
          swap_tx_hash: result.txHash || null,
          status: result.status,
          error_reason: result.error || null,
          actual_usda_received: result.isSimulated ? result.actualOutput : null
        });
        const newSwapStatus = result.success ? result.isSimulated ? SWAP_STATUS.CONFIRMED : SWAP_STATUS.SUBMITTED : SWAP_STATUS.FAILED;
        await (supabase as any).from("invoices").update({
          swap_status: newSwapStatus
        }).eq("id", invoiceData.id);
        if (result.success && result.isSimulated && result.actualOutput) {
          await (supabase as any).from("invoice_balances").upsert({
            invoice_id: invoiceData.id,
            usda_balance: result.actualOutput,
            last_checked_at: new Date().toISOString()
          });
        }
        processed++;
        if (result.success) {
          succeeded++;
          results.push({
            invoiceId: invoiceData.id,
            success: true,
            txHash: result.txHash,
            estimatedUsda: result.actualOutput,
            isSimulated: result.isSimulated
          });
        } else {
          failed++;
          results.push({
            invoiceId: invoiceData.id,
            success: false,
            error: result.error
          });
        }
      } catch (err: any) {
        console.error(`[Process Swaps] Error processing invoice ${invoiceData.id}:`, err);
        failed++;
        results.push({
          invoiceId: invoiceData.id,
          success: false,
          error: err.message
        });
        await (supabase as any).from("invoices").update({
          swap_status: SWAP_STATUS.FAILED
        }).eq("id", invoiceData.id);
      }
    }
    const duration = Date.now() - startTime;
    console.log(`[Process Swaps] Completed. Processed: ${processed}, Succeeded: ${succeeded}, Failed: ${failed}`);
    return NextResponse.json({
      message: "Swap processing completed",
      processed,
      succeeded,
      failed,
      duration,
      results
    });
  } catch (err: any) {
    console.error("[Process Swaps] Cron error:", err);
    return NextResponse.json({
      error: "Internal server error",
      details: err.message
    }, {
      status: 500
    });
  }
}
export async function POST(request: NextRequest) {
  return GET(request);
}