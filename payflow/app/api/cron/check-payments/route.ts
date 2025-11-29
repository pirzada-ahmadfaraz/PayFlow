import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { checkAddressForPayments, getTransaction } from "@/lib/blockfrost";
import { SWAP_STATUS } from "@/lib/constants";

/**
 * Cron job to check pending invoices for payments
 * Should be called periodically (e.g., every minute) by Vercel Cron or similar
 * 
 * To set up in Vercel, add to vercel.json:
 * {
 *   "crons": [{
 *     "path": "/api/cron/check-payments",
 *     "schedule": "* * * * *"
 *   }]
 * }
 */
export async function GET(request: NextRequest) {
  try {
    // Verify cron secret (optional but recommended for security)
    const authHeader = request.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;
    
    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const supabase = await createServiceClient();

    // Get all pending invoices with addresses
    const { data: pendingInvoices, error: fetchError } = await supabase
      .from("invoices")
      .select(
        `
        id,
        user_id,
        invoice_number,
        amount,
        currency,
        status,
        created_at,
        payout_asset,
        invoice_addresses (address)
      `
      )
      .eq("status", "pending")
      .limit(50); // Process in batches

    if (fetchError) {
      console.error("Error fetching pending invoices:", fetchError);
      return NextResponse.json(
        { error: "Failed to fetch invoices" },
        { status: 500 }
      );
    }

    if (!pendingInvoices || pendingInvoices.length === 0) {
      return NextResponse.json({ message: "No pending invoices", checked: 0 });
    }

    // Cast to any to bypass TypeScript type issues with Supabase relations
    const invoices = pendingInvoices as any[];

    let updated = 0;
    let errors = 0;

    // Check each invoice for payments
    for (const invoice of invoices) {
      const address = invoice.invoice_addresses?.[0]?.address;
      if (!address) continue;

      try {
        const createdAtMs = invoice.created_at ? new Date(invoice.created_at).getTime() : undefined;
        const paymentInfo = await checkAddressForPayments(address, createdAtMs);

        if (paymentInfo.hasPayments && paymentInfo.latestTxHash) {
          // Get transaction details
          const txDetails = await getTransaction(paymentInfo.latestTxHash);

          // Check if payment already recorded
          const { data: existingPayment } = await supabase
            .from("payments")
            .select("id")
            .eq("tx_hash", paymentInfo.latestTxHash)
            .single();

          if (!existingPayment) {
            // Record the payment
            await (supabase as any).from("payments").insert({
              invoice_id: invoice.id,
              tx_hash: paymentInfo.latestTxHash,
              amount: paymentInfo.totalAda.toString(),
              currency: "ADA",
              status: "confirmed",
              confirmations: txDetails ? 1 : 0,
            });

            // Check if payment covers the invoice amount
            const invoiceAmount = parseFloat(invoice.amount);
            let newStatus = "pending";

            if (paymentInfo.totalAda > invoiceAmount) {
              newStatus = "overpaid";
            } else if (paymentInfo.totalAda >= invoiceAmount) {
              newStatus = "paid";
            } else if (paymentInfo.totalAda > 0) {
              newStatus = "partial";
            }

            // Build update object - include swap_status for USDA invoices
            const updateData: any = { status: newStatus };

            // If invoice is for USDA payout and payment is sufficient, queue for swap
            if (
              (invoice as any).payout_asset === "USDA" &&
              (newStatus === "paid" || newStatus === "overpaid")
            ) {
              updateData.swap_status = SWAP_STATUS.PENDING;
              console.log(`[Payment Check] Invoice ${invoice.id} queued for USDA swap`);
            }

            await (supabase as any)
              .from("invoices")
              .update(updateData)
              .eq("id", invoice.id);

            updated++;
          }
        }
      } catch (err) {
        console.error(`Error checking invoice ${invoice.id}:`, err);
        errors++;
      }
    }

    // Also check for expired invoices
    const { error: expireError } = await (supabase as any)
      .from("invoices")
      .update({ status: "expired" })
      .eq("status", "pending")
      .lt("expires_at", new Date().toISOString())
      .not("expires_at", "is", null);

    if (expireError) {
      console.error("Error expiring invoices:", expireError);
    }

    return NextResponse.json({
      message: "Payment check completed",
      checked: pendingInvoices.length,
      updated,
      errors,
    });
  } catch (err) {
    console.error("Error in payment check cron:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// Also allow POST for manual triggers
export async function POST(request: NextRequest) {
  return GET(request);
}
