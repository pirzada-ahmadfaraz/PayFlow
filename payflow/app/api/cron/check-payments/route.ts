import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { checkAddressForPayments, getTransaction } from "@/lib/blockfrost";
import { SWAP_STATUS } from "@/lib/constants";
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
    const supabase = await createServiceClient();
    const {
      data: pendingInvoices,
      error: fetchError
    } = await supabase.from("invoices").select(`
        id,
        user_id,
        invoice_number,
        amount,
        currency,
        status,
        created_at,
        payout_asset,
        invoice_addresses (address)
      `).eq("status", "pending").limit(50);
    if (fetchError) {
      console.error("Error fetching pending invoices:", fetchError);
      return NextResponse.json({
        error: "Failed to fetch invoices"
      }, {
        status: 500
      });
    }
    if (!pendingInvoices || pendingInvoices.length === 0) {
      return NextResponse.json({
        message: "No pending invoices",
        checked: 0
      });
    }
    const invoices = pendingInvoices as any[];
    let updated = 0;
    let errors = 0;
    for (const invoice of invoices) {
      const address = invoice.invoice_addresses?.[0]?.address;
      if (!address) continue;
      try {
        const createdAtMs = invoice.created_at ? new Date(invoice.created_at).getTime() : undefined;
        const paymentInfo = await checkAddressForPayments(address, createdAtMs);
        if (paymentInfo.hasPayments && paymentInfo.latestTxHash) {
          const txDetails = await getTransaction(paymentInfo.latestTxHash);
          const {
            data: existingPayment
          } = await supabase.from("payments").select("id").eq("tx_hash", paymentInfo.latestTxHash).single();
          if (!existingPayment) {
            await (supabase as any).from("payments").insert({
              invoice_id: invoice.id,
              tx_hash: paymentInfo.latestTxHash,
              amount: paymentInfo.totalAda.toString(),
              currency: "ADA",
              status: "confirmed",
              confirmations: txDetails ? 1 : 0
            });
            const invoiceAmount = parseFloat(invoice.amount);
            let newStatus = "pending";
            if (paymentInfo.totalAda > invoiceAmount) {
              newStatus = "overpaid";
            } else if (paymentInfo.totalAda >= invoiceAmount) {
              newStatus = "paid";
            } else if (paymentInfo.totalAda > 0) {
              newStatus = "partial";
            }
            const updateData: any = {
              status: newStatus
            };
            if ((invoice as any).payout_asset === "USDA" && (newStatus === "paid" || newStatus === "overpaid")) {
              updateData.swap_status = SWAP_STATUS.PENDING;
              console.log(`[Payment Check] Invoice ${invoice.id} queued for USDA swap`);
            }
            await (supabase as any).from("invoices").update(updateData).eq("id", invoice.id);
            updated++;
          }
        }
      } catch (err) {
        console.error(`Error checking invoice ${invoice.id}:`, err);
        errors++;
      }
    }
    const {
      error: expireError
    } = await (supabase as any).from("invoices").update({
      status: "expired"
    }).eq("status", "pending").lt("expires_at", new Date().toISOString()).not("expires_at", "is", null);
    if (expireError) {
      console.error("Error expiring invoices:", expireError);
    }
    return NextResponse.json({
      message: "Payment check completed",
      checked: pendingInvoices.length,
      updated,
      errors
    });
  } catch (err) {
    console.error("Error in payment check cron:", err);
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