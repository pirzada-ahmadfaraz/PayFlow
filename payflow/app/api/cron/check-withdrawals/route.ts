import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getTransaction, getLatestBlock } from "@/lib/blockfrost";
export async function GET(request: NextRequest) {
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
    console.log("[Check Withdrawals] Starting withdrawal status check...");
    const supabase = await createServiceClient();
    const {
      data: pendingWithdrawals,
      error: fetchError
    } = await (supabase as any).from("withdrawals").select("*").eq("status", "pending").not("tx_hash", "is", null).limit(50);
    if (fetchError) {
      console.error("[Check Withdrawals] Error fetching pending withdrawals:", fetchError);
      return NextResponse.json({
        error: "Failed to fetch withdrawals"
      }, {
        status: 500
      });
    }
    if (!pendingWithdrawals || pendingWithdrawals.length === 0) {
      console.log("[Check Withdrawals] No pending withdrawals to check");
      return NextResponse.json({
        message: "No pending withdrawals",
        checked: 0
      });
    }
    console.log(`[Check Withdrawals] Found ${pendingWithdrawals.length} pending withdrawals`);
    let latestBlock;
    try {
      latestBlock = await getLatestBlock();
    } catch (err) {
      console.error("[Check Withdrawals] Error getting latest block:", err);
      return NextResponse.json({
        error: "Failed to get latest block"
      }, {
        status: 500
      });
    }
    let updated = 0;
    let errors = 0;
    for (const withdrawal of pendingWithdrawals) {
      const txHash = withdrawal.tx_hash?.replace(/"/g, "").trim();
      if (!txHash) {
        console.log(`[Check Withdrawals] Withdrawal ${withdrawal.id} has no valid tx_hash`);
        continue;
      }
      try {
        console.log(`[Check Withdrawals] Checking tx: ${txHash.slice(0, 16)}...`);
        const txDetails = await getTransaction(txHash);
        if (txDetails && txDetails.block_height) {
          const confirmations = latestBlock.height - txDetails.block_height + 1;
          console.log(`[Check Withdrawals] TX ${txHash.slice(0, 16)}... has ${confirmations} confirmations`);
          if (confirmations >= 1) {
            const {
              error: updateError
            } = await (supabase as any).from("withdrawals").update({
              status: "completed"
            }).eq("id", withdrawal.id);
            if (updateError) {
              console.error(`[Check Withdrawals] Error updating withdrawal ${withdrawal.id}:`, updateError);
              errors++;
            } else {
              console.log(`[Check Withdrawals] Withdrawal ${withdrawal.id} marked as completed (${confirmations} confirmations)`);
              updated++;
            }
          }
        } else {
          console.log(`[Check Withdrawals] TX ${txHash.slice(0, 16)}... not yet confirmed (no block height)`);
        }
      } catch (err: any) {
        if (err.message?.includes("404") || err.message?.includes("not found")) {
          console.log(`[Check Withdrawals] TX ${txHash.slice(0, 16)}... not yet on chain`);
        } else {
          console.error(`[Check Withdrawals] Error checking withdrawal ${withdrawal.id}:`, err);
          errors++;
        }
      }
    }
    console.log(`[Check Withdrawals] Complete: checked=${pendingWithdrawals.length}, updated=${updated}, errors=${errors}`);
    return NextResponse.json({
      message: "Withdrawal check completed",
      checked: pendingWithdrawals.length,
      updated,
      errors
    });
  } catch (err) {
    console.error("[Check Withdrawals] Error in withdrawal check cron:", err);
    return NextResponse.json({
      error: "Internal server error"
    }, {
      status: 500
    });
  }
}
export async function POST(request: NextRequest) {
  return GET(request);
}