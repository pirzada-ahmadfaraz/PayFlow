/**
 * Checkout Sessions API
 * Public API for merchants to create and manage payment sessions
 */

import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { authenticateApiRequest, apiError, apiSuccess, logApiRequest } from "@/lib/api/auth";
import { generateUniqueAddress } from "@/lib/address-generator";

// POST /api/v1/checkout/sessions - Create a new checkout session
export async function POST(request: NextRequest) {
  const startTime = Date.now();

  try {
    // Authenticate API request
    const authResult = await authenticateApiRequest(request);

    if (!authResult.success || !authResult.apiKey) {
      await logApiRequest({
        method: "POST",
        endpoint: "/api/v1/checkout/sessions",
        responseStatus: authResult.statusCode || 401,
        responseTimeMs: Date.now() - startTime,
        errorMessage: authResult.error,
      });
      return apiError(authResult.error || "Unauthorized", authResult.statusCode || 401);
    }

    const apiKey = authResult.apiKey;
    const body = await request.json();

    // Validate required fields
    const { amount, currency = "ADA", description, item_name, external_id, metadata, success_url, cancel_url, expires_in } = body;

    if (!amount || isNaN(parseFloat(amount)) || parseFloat(amount) <= 0) {
      return apiError("Valid amount is required", 400);
    }

    if (currency !== "ADA") {
      return apiError("Only ADA currency is supported", 400);
    }

    const supabase = await createServiceClient();

    // Generate invoice number for this merchant
    const { data: invoiceNumberData } = await (supabase as any).rpc(
      "get_next_invoice_number",
      { p_user_id: apiKey.user_id }
    );
    const invoiceNumber = invoiceNumberData || 1;

    // Create the underlying invoice
    const { data: invoice, error: invoiceError } = await (supabase as any)
      .from("invoices")
      .insert({
        user_id: apiKey.user_id,
        invoice_number: invoiceNumber,
        amount: amount.toString(),
        currency,
        memo: description || "",
        item_name: item_name || description || "Payment",
        status: "pending",
        expires_at: expires_in ? new Date(Date.now() + expires_in * 1000).toISOString() : null,
      })
      .select()
      .single();

    if (invoiceError) {
      console.error("[Checkout] Error creating invoice:", invoiceError);
      return apiError("Failed to create checkout session", 500);
    }

    // Generate payment address
    let paymentAddress: string | null = null;
    try {
      const addressData = await generateUniqueAddress(invoice.id, invoiceNumber, apiKey.user_id);
      paymentAddress = addressData.address;

      // Save address to invoice_addresses
      await (supabase as any)
        .from("invoice_addresses")
        .insert({
          invoice_id: invoice.id,
          address: paymentAddress,
          derivation_path: addressData.derivationPath,
          derivation_index: addressData.derivationIndex,
        });
    } catch (addrError) {
      console.error("[Checkout] Error generating address:", addrError);
      // Continue without address - it can be generated later
    }

    // Create checkout session
    const expiresAt = expires_in
      ? new Date(Date.now() + expires_in * 1000).toISOString()
      : new Date(Date.now() + 3600 * 1000).toISOString(); // Default 1 hour

    const { data: session, error: sessionError } = await (supabase as any)
      .from("checkout_sessions")
      .insert({
        merchant_id: apiKey.user_id,
        api_key_id: apiKey.id,
        invoice_id: invoice.id,
        external_id: external_id || null,
        amount: parseFloat(amount),
        currency,
        description: description || null,
        item_name: item_name || description || "Payment",
        metadata: metadata || {},
        success_url: success_url || null,
        cancel_url: cancel_url || null,
        payment_address: paymentAddress,
        status: "pending",
        payment_status: "unpaid",
        expires_at: expiresAt,
      })
      .select()
      .single();

    if (sessionError) {
      console.error("[Checkout] Error creating session:", sessionError);
      return apiError("Failed to create checkout session", 500);
    }

    // Log successful request
    await logApiRequest({
      apiKeyId: apiKey.id,
      userId: apiKey.user_id,
      method: "POST",
      endpoint: "/api/v1/checkout/sessions",
      requestBody: { amount, currency, description },
      responseStatus: 201,
      responseTimeMs: Date.now() - startTime,
    });

    // Build response
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;

    return apiSuccess({
      id: session.id,
      object: "checkout.session",
      invoice_id: invoice.id,
      payment_url: `${baseUrl}/pay/${invoice.id}`,
      qr_code_url: `${baseUrl}/api/v1/checkout/sessions/${session.id}/qr`,
      amount: parseFloat(amount),
      currency,
      description: description || null,
      item_name: session.item_name,
      external_id: external_id || null,
      metadata: metadata || {},
      payment_address: paymentAddress,
      status: "pending",
      payment_status: "unpaid",
      success_url: success_url || null,
      cancel_url: cancel_url || null,
      expires_at: expiresAt,
      created_at: session.created_at,
    }, 201);
  } catch (err) {
    console.error("[Checkout] Error:", err);
    return apiError(err instanceof Error ? err.message : "Internal server error", 500);
  }
}

// GET /api/v1/checkout/sessions - List checkout sessions
export async function GET(request: NextRequest) {
  const startTime = Date.now();

  try {
    // Authenticate API request
    const authResult = await authenticateApiRequest(request);

    if (!authResult.success || !authResult.apiKey) {
      return apiError(authResult.error || "Unauthorized", authResult.statusCode || 401);
    }

    const apiKey = authResult.apiKey;
    const { searchParams } = new URL(request.url);

    const limit = Math.min(parseInt(searchParams.get("limit") || "10"), 100);
    const offset = parseInt(searchParams.get("offset") || "0");
    const status = searchParams.get("status");
    const external_id = searchParams.get("external_id");

    const supabase = await createServiceClient();

    let query = (supabase as any)
      .from("checkout_sessions")
      .select("*", { count: "exact" })
      .eq("merchant_id", apiKey.user_id)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (status) {
      query = query.eq("status", status);
    }

    if (external_id) {
      query = query.eq("external_id", external_id);
    }

    const { data: sessions, error, count } = await query;

    if (error) {
      console.error("[Checkout] Error fetching sessions:", error);
      return apiError("Failed to fetch sessions", 500);
    }

    // Log request
    await logApiRequest({
      apiKeyId: apiKey.id,
      userId: apiKey.user_id,
      method: "GET",
      endpoint: "/api/v1/checkout/sessions",
      responseStatus: 200,
      responseTimeMs: Date.now() - startTime,
    });

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;

    return apiSuccess({
      object: "list",
      data: (sessions || []).map((s: any) => ({
        id: s.id,
        object: "checkout.session",
        invoice_id: s.invoice_id,
        payment_url: `${baseUrl}/pay/${s.invoice_id}`,
        amount: parseFloat(s.amount),
        currency: s.currency,
        description: s.description,
        item_name: s.item_name,
        external_id: s.external_id,
        metadata: s.metadata,
        payment_address: s.payment_address,
        status: s.status,
        payment_status: s.payment_status,
        amount_received: s.amount_received ? parseFloat(s.amount_received) : 0,
        tx_hash: s.tx_hash,
        paid_at: s.paid_at,
        expires_at: s.expires_at,
        created_at: s.created_at,
      })),
      has_more: (count || 0) > offset + limit,
      total_count: count || 0,
    });
  } catch (err) {
    console.error("[Checkout] Error:", err);
    return apiError(err instanceof Error ? err.message : "Internal server error", 500);
  }
}
