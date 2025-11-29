/**
 * Individual Checkout Session API
 * Get session details and status
 */

import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { authenticateApiRequest, apiError, apiSuccess, logApiRequest } from "@/lib/api/auth";
import { checkAddressForPayments } from "@/lib/blockfrost";

// GET /api/v1/checkout/sessions/:id - Get session details
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const startTime = Date.now();

  try {
    const { id: sessionId } = await params;

    // Authenticate API request
    const authResult = await authenticateApiRequest(request);

    if (!authResult.success || !authResult.apiKey) {
      return apiError(authResult.error || "Unauthorized", authResult.statusCode || 401);
    }

    const apiKey = authResult.apiKey;
    const supabase = await createServiceClient();

    // Get session
    const { data: session, error } = await (supabase as any)
      .from("checkout_sessions")
      .select("*")
      .eq("id", sessionId)
      .eq("merchant_id", apiKey.user_id)
      .single();

    if (error || !session) {
      return apiError("Checkout session not found", 404);
    }

    // Check for real-time payment status if session is pending
    if (session.status === "pending" && session.payment_address) {
      try {
        const paymentInfo = await checkAddressForPayments(session.payment_address);

        if (paymentInfo.hasPayments && paymentInfo.totalAda > 0) {
          const amount = parseFloat(session.amount);

          let newStatus = session.status;
          let newPaymentStatus = session.payment_status;

          if (paymentInfo.totalAda >= amount) {
            newStatus = "completed";
            newPaymentStatus = paymentInfo.totalAda > amount * 1.01 ? "overpaid" : "paid";
          } else if (paymentInfo.totalAda > 0) {
            newPaymentStatus = "partial";
          }

          // Update session if status changed
          if (newStatus !== session.status || newPaymentStatus !== session.payment_status) {
            await (supabase as any)
              .from("checkout_sessions")
              .update({
                status: newStatus,
                payment_status: newPaymentStatus,
                amount_received: paymentInfo.totalAda,
                tx_hash: paymentInfo.latestTxHash,
                paid_at: newStatus === "completed" ? new Date().toISOString() : null,
              })
              .eq("id", sessionId);

            // Also update the underlying invoice
            if (session.invoice_id) {
              await (supabase as any)
                .from("invoices")
                .update({ status: newPaymentStatus === "overpaid" ? "overpaid" : newPaymentStatus === "paid" ? "paid" : "partial" })
                .eq("id", session.invoice_id);
            }

            session.status = newStatus;
            session.payment_status = newPaymentStatus;
            session.amount_received = paymentInfo.totalAda;
            session.tx_hash = paymentInfo.latestTxHash;
          }
        }
      } catch (paymentErr) {
        console.error("[Checkout] Error checking payment:", paymentErr);
        // Continue without real-time update
      }
    }

    // Log request
    await logApiRequest({
      apiKeyId: apiKey.id,
      userId: apiKey.user_id,
      method: "GET",
      endpoint: `/api/v1/checkout/sessions/${sessionId}`,
      responseStatus: 200,
      responseTimeMs: Date.now() - startTime,
    });

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;

    return apiSuccess({
      id: session.id,
      object: "checkout.session",
      invoice_id: session.invoice_id,
      payment_url: `${baseUrl}/pay/${session.invoice_id}`,
      amount: parseFloat(session.amount),
      currency: session.currency,
      description: session.description,
      item_name: session.item_name,
      external_id: session.external_id,
      metadata: session.metadata,
      payment_address: session.payment_address,
      status: session.status,
      payment_status: session.payment_status,
      amount_received: session.amount_received ? parseFloat(session.amount_received) : 0,
      tx_hash: session.tx_hash,
      success_url: session.success_url,
      cancel_url: session.cancel_url,
      paid_at: session.paid_at,
      expires_at: session.expires_at,
      created_at: session.created_at,
    });
  } catch (err) {
    console.error("[Checkout] Error:", err);
    return apiError(err instanceof Error ? err.message : "Internal server error", 500);
  }
}

// POST /api/v1/checkout/sessions/:id/cancel - Cancel a session
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const startTime = Date.now();

  try {
    const { id: sessionId } = await params;

    // Authenticate API request
    const authResult = await authenticateApiRequest(request);

    if (!authResult.success || !authResult.apiKey) {
      return apiError(authResult.error || "Unauthorized", authResult.statusCode || 401);
    }

    const apiKey = authResult.apiKey;
    const supabase = await createServiceClient();

    // Get session
    const { data: session, error: fetchError } = await (supabase as any)
      .from("checkout_sessions")
      .select("*")
      .eq("id", sessionId)
      .eq("merchant_id", apiKey.user_id)
      .single();

    if (fetchError || !session) {
      return apiError("Checkout session not found", 404);
    }

    if (session.status !== "pending") {
      return apiError("Cannot cancel a session that is not pending", 400);
    }

    // Cancel the session
    const { error: updateError } = await (supabase as any)
      .from("checkout_sessions")
      .update({ status: "cancelled" })
      .eq("id", sessionId);

    if (updateError) {
      return apiError("Failed to cancel session", 500);
    }

    // Cancel the underlying invoice too
    if (session.invoice_id) {
      await (supabase as any)
        .from("invoices")
        .update({ status: "cancelled" })
        .eq("id", session.invoice_id);
    }

    await logApiRequest({
      apiKeyId: apiKey.id,
      userId: apiKey.user_id,
      method: "POST",
      endpoint: `/api/v1/checkout/sessions/${sessionId}/cancel`,
      responseStatus: 200,
      responseTimeMs: Date.now() - startTime,
    });

    return apiSuccess({
      id: sessionId,
      status: "cancelled",
      message: "Checkout session cancelled",
    });
  } catch (err) {
    console.error("[Checkout] Error:", err);
    return apiError(err instanceof Error ? err.message : "Internal server error", 500);
  }
}
