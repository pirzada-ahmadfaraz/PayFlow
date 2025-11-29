import { NextRequest, NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { sendInvoiceEmail } from "@/lib/email/send-invoice";

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const limit = parseInt(searchParams.get("limit") || "50");
    const offset = parseInt(searchParams.get("offset") || "0");

    let query = supabase
      .from("invoices")
      .select(
        `
        *,
        invoice_addresses (address, derivation_path),
        payments (id, tx_hash, amount, status, confirmations)
      `
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (status) {
      query = query.eq("status", status);
    }

    const { data: invoices, error } = await query;

    if (error) {
      console.error("Error fetching invoices:", error);
      return NextResponse.json({ error: "Failed to fetch invoices" }, { status: 500 });
    }

    return NextResponse.json({ invoices });
  } catch (err) {
    console.error("Error in GET /api/invoices:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { amount, currency, memo, itemName, expiresAt, recipientEmail, payoutAsset } = body;

    // Validate required fields
    if (!amount || !currency || !itemName) {
      return NextResponse.json(
        { error: "Missing required fields: amount, currency, itemName" },
        { status: 400 }
      );
    }

    // Validate payout asset if provided
    const validPayoutAssets = ["ADA", "USDA"];
    if (payoutAsset && !validPayoutAssets.includes(payoutAsset)) {
      return NextResponse.json(
        { error: "Invalid payout asset. Must be ADA or USDA" },
        { status: 400 }
      );
    }

    // Validate email format if provided
    if (recipientEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
      return NextResponse.json(
        { error: "Invalid email format" },
        { status: 400 }
      );
    }

    // Get next invoice number for this user
    const { data: invoiceNumberData, error: invoiceNumberError } = await (supabase as any).rpc(
      "get_next_invoice_number",
      { p_user_id: user.id }
    );

    if (invoiceNumberError) {
      console.error("Error getting invoice number:", invoiceNumberError);
      return NextResponse.json({ error: "Failed to generate invoice number" }, { status: 500 });
    }

    const invoiceNumber = invoiceNumberData || 1;

    // Create the invoice
    const { data: invoice, error: invoiceError } = await (supabase as any)
      .from("invoices")
      .insert({
        user_id: user.id,
        invoice_number: invoiceNumber,
        amount: amount.toString(),
        currency,
        memo: memo || "",
        item_name: itemName,
        status: "pending",
        expires_at: expiresAt || null,
        recipient_email: recipientEmail || null,
        payout_asset: payoutAsset || "ADA", // Default to ADA if not specified
      })
      .select()
      .single();

    if (invoiceError) {
      console.error("Error creating invoice:", invoiceError);
      return NextResponse.json({ error: "Failed to create invoice" }, { status: 500 });
    }

    // Generate unique address for this invoice
    // We'll call the address generation API endpoint
    const addressResponse = await fetch(
      `${request.nextUrl.origin}/api/invoices/${invoice.id}/address`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: request.headers.get("cookie") || "",
        },
        body: JSON.stringify({
          invoiceId: invoice.id,
          invoiceNumber,
          userId: user.id,
        }),
      }
    );

    let address = null;
    if (addressResponse.ok) {
      const addressData = await addressResponse.json();
      address = addressData.address;
    }

    // Send invoice email if recipient email is provided
    let emailSent = false;
    let emailError = null;

    if (recipientEmail) {
      // Get merchant/business name from profile
      const { data: profile } = await supabase
        .from("profiles")
        .select("business_name, display_name")
        .eq("id", user.id)
        .single();

      const profileData = profile as { business_name?: string | null; display_name?: string | null } | null;
      const merchantName = profileData?.business_name || profileData?.display_name || "PayFlow Merchant";

      const emailResult = await sendInvoiceEmail({
        to: recipientEmail,
        invoiceId: invoice.id,
        invoiceNumber,
        itemName,
        amount: amount.toString(),
        currency,
        merchantName,
        memo: memo || undefined,
        expiresAt: expiresAt || undefined,
      });

      emailSent = emailResult.success;
      if (!emailResult.success) {
        emailError = emailResult.error;
        console.error("Failed to send invoice email:", emailResult.error);
      }
    }

    return NextResponse.json({
      invoice: {
        ...invoice,
        invoice_addresses: address ? [address] : [],
      },
      emailSent,
      emailError,
    });
  } catch (err) {
    console.error("Error in POST /api/invoices:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

