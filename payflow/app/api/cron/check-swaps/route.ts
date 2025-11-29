import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getTransaction, getAddressUtxos } from "@/lib/blockfrost";
import { SWAP_STATUS, ASSETS, NETWORK } from "@/lib/constants";
const IS_DEMO_MODE = NETWORK !== "mainnet";
export async function GET(request: NextRequest) {
  const startTime = Date.now();
  console.log("[Check Swaps] Starting cron job...");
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
        invoice_number,
        swap_status,
        invoice_addresses (address)
      `).eq("swap_status", SWAP_STATUS.SUBMITTED).limit(20);
    if (fetchError) {
      console.error("[Check Swaps] Error fetching invoices:", fetchError);
      return NextResponse.json({
        error: "Failed to fetch invoices"
      }, {
        status: 500
      });
    }
    if (!invoices || invoices.length === 0) {
      console.log("[Check Swaps] No pending swaps to check");
      return NextResponse.json({
        message: "No pending swaps",
        checked: 0,
        duration: Date.now() - startTime
      });
    }
    console.log(`[Check Swaps] Checking ${invoices.length} pending swaps`);
    let checked = 0;
    let confirmed = 0;
    let stillPending = 0;
    const results: any[] = [];
    for (const invoice of invoices) {
      const invoiceData = invoice as any;
      checked++;
      try {
        const invoiceAddress = Array.isArray(invoiceData.invoice_addresses) ? invoiceData.invoice_addresses[0]?.address : invoiceData.invoice_addresses?.address;
        if (!invoiceAddress) {
          console.log(`[Check Swaps] Invoice ${invoiceData.id} has no address`);
          continue;
        }
        const {
          data: swapAttempt
        } = await (supabase as any).from("swap_attempts").select("*").eq("invoice_id", invoiceData.id).eq("status", SWAP_STATUS.SUBMITTED).order("created_at", {
          ascending: false
        }).limit(1).maybeSingle();
        if (!swapAttempt || !swapAttempt.swap_tx_hash) {
          console.log(`[Check Swaps] No swap tx hash for invoice ${invoiceData.id}`);
          continue;
        }
        try {
          const tx = await getTransaction(swapAttempt.swap_tx_hash);
          if (tx && tx.block) {
            console.log(`[Check Swaps] Swap confirmed for invoice ${invoiceData.id}`);
            const utxos = await getAddressUtxos(invoiceAddress);
            let usdaBalance = BigInt(0);
            for (const utxo of utxos) {
              const usdaAmount = utxo.amount.find((a: any) => a.unit === ASSETS.USDA.unit);
              if (usdaAmount) {
                usdaBalance += BigInt(usdaAmount.quantity);
              }
            }
            await (supabase as any).from("swap_attempts").update({
              status: SWAP_STATUS.CONFIRMED,
              actual_usda_received: usdaBalance.toString()
            }).eq("id", swapAttempt.id);
            await (supabase as any).from("invoices").update({
              swap_status: SWAP_STATUS.CONFIRMED
            }).eq("id", invoiceData.id);
            await (supabase as any).from("invoice_balances").upsert({
              invoice_id: invoiceData.id,
              usda_balance: usdaBalance.toString(),
              last_checked_at: new Date().toISOString()
            });
            confirmed++;
            results.push({
              invoiceId: invoiceData.id,
              status: "confirmed",
              usdaBalance: usdaBalance.toString()
            });
          } else {
            stillPending++;
            results.push({
              invoiceId: invoiceData.id,
              status: "pending"
            });
          }
        } catch (txError: any) {
          if (txError.message?.includes("404")) {
            console.log(`[Check Swaps] Tx ${swapAttempt.swap_tx_hash} not yet on-chain`);
            stillPending++;
            const swapAge = Date.now() - new Date(swapAttempt.created_at).getTime();
            if (swapAge > 30 * 60 * 1000) {
              console.log(`[Check Swaps] Swap for invoice ${invoiceData.id} timed out`);
              await (supabase as any).from("swap_attempts").update({
                status: SWAP_STATUS.FAILED,
                error_reason: "Transaction not confirmed within 30 minutes"
              }).eq("id", swapAttempt.id);
              await (supabase as any).from("invoices").update({
                swap_status: SWAP_STATUS.FAILED
              }).eq("id", invoiceData.id);
              results.push({
                invoiceId: invoiceData.id,
                status: "failed",
                reason: "timeout"
              });
            } else {
              results.push({
                invoiceId: invoiceData.id,
                status: "pending"
              });
            }
          } else {
            throw txError;
          }
        }
      } catch (err: any) {
        console.error(`[Check Swaps] Error checking invoice ${invoiceData.id}:`, err);
        results.push({
          invoiceId: invoiceData.id,
          status: "error",
          error: err.message
        });
      }
    }
    const duration = Date.now() - startTime;
    console.log(`[Check Swaps] Completed. Checked: ${checked}, Confirmed: ${confirmed}, Pending: ${stillPending}`);
    return NextResponse.json({
      message: "Swap check completed",
      checked,
      confirmed,
      stillPending,
      duration,
      results
    });
  } catch (err: any) {
    console.error("[Check Swaps] Cron error:", err);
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