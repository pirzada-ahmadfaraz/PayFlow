import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { checkAddressForPayments } from "@/lib/blockfrost";

// Disable caching for this route
export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * Public API endpoint to check payment status for an invoice
 * Used by the payment page to poll for updates
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    console.log(`[Status API] Checking payment status for invoice: ${id}`);
    
    const supabase = await createServiceClient();

    // Fetch invoice
    const { data: invoice, error } = await supabase
      .from("invoices")
      .select("id, amount, currency, status, created_at")
      .eq("id", id)
      .single();

    if (error || !invoice) {
      console.log(`[Status API] Invoice not found: ${id}`, error);
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    const invoiceData = invoice as any;
    
    // Fetch address separately to avoid RLS issues with joins
    const { data: addressData, error: addressError } = await supabase
      .from("invoice_addresses")
      .select("address")
      .eq("invoice_id", id)
      .single();
    
    if (addressError) {
      console.log(`[Status API] Address query error:`, addressError);
    }
    
    const addressRecord = addressData as { address: string } | null;
    const address = addressRecord?.address || null;
    console.log(`[Status API] Invoice status: ${invoiceData.status}, address: ${address ? address.slice(0, 20) + '...' : 'none'}`);

    // If invoice is already in a final state, return immediately
    if (["paid", "overpaid", "expired", "cancelled"].includes(invoiceData.status)) {
      return NextResponse.json({
        status: invoiceData.status,
        amountRequired: invoiceData.amount,
        amountReceived: null,
        address,
      });
    }

    // Check for payments on the blockchain
    if (!address) {
      console.log(`[Status API] No address for invoice ${id}`);
      return NextResponse.json({
        status: invoiceData.status,
        amountRequired: invoiceData.amount,
        amountReceived: 0,
        address: null,
      });
    }

    const createdAtMs = invoiceData.created_at ? new Date(invoiceData.created_at).getTime() : undefined;
    const paymentInfo = await checkAddressForPayments(address, createdAtMs);
    const invoiceAmount = parseFloat(invoiceData.amount);
    const receivedAmount = paymentInfo.totalAda;

    console.log(`[Status API] Payment check result - hasPayments: ${paymentInfo.hasPayments}, totalAda: ${receivedAmount}, required: ${invoiceAmount}, txHash: ${paymentInfo.latestTxHash}`);

    // Return error if blockfrost check failed
    if (paymentInfo.error) {
      console.error(`[Status API] Blockfrost error: ${paymentInfo.error}`);
      return NextResponse.json({
        status: invoiceData.status,
        amountRequired: invoiceData.amount,
        amountReceived: 0,
        address,
        error: paymentInfo.error,
      });
    }

    // Determine the current payment status
    let newStatus = invoiceData.status;
    const hasTx = Boolean(paymentInfo.latestTxHash);
    const hasFunds = receivedAmount > 0;

    if (hasTx && hasFunds) {
      if (receivedAmount >= invoiceAmount) {
        newStatus = receivedAmount > invoiceAmount ? "overpaid" : "paid";
      } else if (receivedAmount > 0) {
        newStatus = "partial";
      }
    }

    console.log(`[Status API] Status decision - current: ${invoiceData.status}, new: ${newStatus}`);

    // If status changed, update the database
    if (hasTx && hasFunds && newStatus !== invoiceData.status) {
      console.log(`[Status API] Updating invoice status to: ${newStatus}`);
      
      // Record the payment if not already recorded
      if (paymentInfo.latestTxHash) {
        const { data: existingPayment } = await supabase
          .from("payments")
          .select("id")
          .eq("tx_hash", paymentInfo.latestTxHash)
          .single();

        if (!existingPayment) {
          console.log(`[Status API] Recording new payment: ${paymentInfo.latestTxHash}`);
          const { error: insertError } = await (supabase as any).from("payments").insert({
            invoice_id: id,
            tx_hash: paymentInfo.latestTxHash,
            amount: receivedAmount.toString(),
            currency: "ADA",
            status: "confirmed",
            confirmations: 1,
          });
          if (insertError) {
            console.error(`[Status API] Failed to insert payment:`, insertError);
          }
        }
      }

      // Update invoice status
      const { error: updateError } = await (supabase as any)
        .from("invoices")
        .update({ status: newStatus })
        .eq("id", id);
      
      if (updateError) {
        console.error(`[Status API] Failed to update invoice status:`, updateError);
      }
    }

    return NextResponse.json({
      status: newStatus,
      amountRequired: invoiceData.amount,
      amountReceived: receivedAmount,
      address,
      txHash: paymentInfo.latestTxHash,
      hasPayments: paymentInfo.hasPayments,
      transactionCount: paymentInfo.transactionCount,
    });
  } catch (err: any) {
    console.error("[Status API] Error checking payment status:", err.message);
    return NextResponse.json(
      { error: `Failed to check payment status: ${err.message}` },
      { status: 500 }
    );
  }
}
