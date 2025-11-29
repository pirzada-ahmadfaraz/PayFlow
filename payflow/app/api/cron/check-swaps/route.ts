import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getTransaction, getAddressUtxos } from "@/lib/blockfrost";
import { SWAP_STATUS, ASSETS, NETWORK } from "@/lib/constants";

// Demo mode for hackathon - testnet tokens can't swap on mainnet DEX
const IS_DEMO_MODE = NETWORK !== "mainnet";

/**
 * Cron job to check status of submitted swaps
 * Updates swap_status from 'submitted' to 'confirmed' once tx is on-chain
 *
 * To set up in Vercel, add to vercel.json:
 * { "crons": [{ "path": "/api/cron/check-swaps", "schedule": "every 2 minutes" }] }
 */
export async function GET(request: NextRequest) {
  const startTime = Date.now();
  console.log("[Check Swaps] Starting cron job...");

  try {
    // Verify cron secret
    const authHeader = request.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;

    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const supabase = await createServiceClient();

    // Find invoices with submitted swaps
    const { data: invoices, error: fetchError } = await (supabase as any)
      .from("invoices")
      .select(`
        id,
        invoice_number,
        swap_status,
        invoice_addresses (address)
      `)
      .eq("swap_status", SWAP_STATUS.SUBMITTED)
      .limit(20);

    if (fetchError) {
      console.error("[Check Swaps] Error fetching invoices:", fetchError);
      return NextResponse.json(
        { error: "Failed to fetch invoices" },
        { status: 500 }
      );
    }

    if (!invoices || invoices.length === 0) {
      console.log("[Check Swaps] No pending swaps to check");
      return NextResponse.json({
        message: "No pending swaps",
        checked: 0,
        duration: Date.now() - startTime,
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
        // Get invoice address
        const invoiceAddress = Array.isArray(invoiceData.invoice_addresses)
          ? invoiceData.invoice_addresses[0]?.address
          : invoiceData.invoice_addresses?.address;

        if (!invoiceAddress) {
          console.log(`[Check Swaps] Invoice ${invoiceData.id} has no address`);
          continue;
        }

        // Get latest swap attempt for this invoice
        const { data: swapAttempt } = await (supabase as any)
          .from("swap_attempts")
          .select("*")
          .eq("invoice_id", invoiceData.id)
          .eq("status", SWAP_STATUS.SUBMITTED)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!swapAttempt || !swapAttempt.swap_tx_hash) {
          console.log(`[Check Swaps] No swap tx hash for invoice ${invoiceData.id}`);
          continue;
        }

        // Check if transaction is confirmed
        try {
          const tx = await getTransaction(swapAttempt.swap_tx_hash);

          if (tx && tx.block) {
            console.log(`[Check Swaps] Swap confirmed for invoice ${invoiceData.id}`);

            // Get USDA balance at address
            const utxos = await getAddressUtxos(invoiceAddress);
            let usdaBalance = BigInt(0);

            for (const utxo of utxos) {
              const usdaAmount = utxo.amount.find(
                (a: any) => a.unit === ASSETS.USDA.unit
              );
              if (usdaAmount) {
                usdaBalance += BigInt(usdaAmount.quantity);
              }
            }

            // Update swap attempt
            await (supabase as any)
              .from("swap_attempts")
              .update({
                status: SWAP_STATUS.CONFIRMED,
                actual_usda_received: usdaBalance.toString(),
              })
              .eq("id", swapAttempt.id);

            // Update invoice
            await (supabase as any)
              .from("invoices")
              .update({ swap_status: SWAP_STATUS.CONFIRMED })
              .eq("id", invoiceData.id);

            // Update or create invoice balance record
            await (supabase as any)
              .from("invoice_balances")
              .upsert({
                invoice_id: invoiceData.id,
                usda_balance: usdaBalance.toString(),
                last_checked_at: new Date().toISOString(),
              });

            confirmed++;
            results.push({
              invoiceId: invoiceData.id,
              status: "confirmed",
              usdaBalance: usdaBalance.toString(),
            });
          } else {
            stillPending++;
            results.push({
              invoiceId: invoiceData.id,
              status: "pending",
            });
          }
        } catch (txError: any) {
          // Transaction not found - might still be in mempool
          if (txError.message?.includes("404")) {
            console.log(`[Check Swaps] Tx ${swapAttempt.swap_tx_hash} not yet on-chain`);
            stillPending++;

            // Check if swap is too old (>30 mins) - mark as failed
            const swapAge = Date.now() - new Date(swapAttempt.created_at).getTime();
            if (swapAge > 30 * 60 * 1000) {
              console.log(`[Check Swaps] Swap for invoice ${invoiceData.id} timed out`);

              await (supabase as any)
                .from("swap_attempts")
                .update({
                  status: SWAP_STATUS.FAILED,
                  error_reason: "Transaction not confirmed within 30 minutes",
                })
                .eq("id", swapAttempt.id);

              await (supabase as any)
                .from("invoices")
                .update({ swap_status: SWAP_STATUS.FAILED })
                .eq("id", invoiceData.id);

              results.push({
                invoiceId: invoiceData.id,
                status: "failed",
                reason: "timeout",
              });
            } else {
              results.push({
                invoiceId: invoiceData.id,
                status: "pending",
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
          error: err.message,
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
      results,
    });
  } catch (err: any) {
    console.error("[Check Swaps] Cron error:", err);
    return NextResponse.json(
      { error: "Internal server error", details: err.message },
      { status: 500 }
    );
  }
}

// Allow POST for manual triggers
export async function POST(request: NextRequest) {
  return GET(request);
}
