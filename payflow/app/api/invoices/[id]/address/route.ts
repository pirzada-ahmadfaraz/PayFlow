import { NextRequest, NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { generateUniqueAddress } from "@/lib/address-generator";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: invoiceId } = await params;
    const supabase = await createClient();
    const serviceSupabase = await createServiceClient();

    // Get the current user
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get the invoice to verify ownership and get invoice number
    const { data: invoice, error: invoiceError } = await supabase
      .from("invoices")
      .select("id, invoice_number, user_id")
      .eq("id", invoiceId)
      .eq("user_id", user.id)
      .single();

    if (invoiceError || !invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    // Cast invoice to access properties
    const invoiceData = invoice as any;

    // Check if address already exists for this invoice
    const { data: existingAddress } = await (supabase as any)
      .from("invoice_addresses")
      .select("*")
      .eq("invoice_id", invoiceId)
      .single();

    if (existingAddress) {
      return NextResponse.json({ address: existingAddress });
    }

    // Generate unique address for this invoice
    const addressData = await generateUniqueAddress(
      invoiceId,
      invoiceData.invoice_number,
      user.id
    );

    // Store the address in the database using service client (bypasses RLS for insert)
    const { data: savedAddress, error: saveError } = await (serviceSupabase as any)
      .from("invoice_addresses")
      .insert({
        invoice_id: invoiceId,
        address: addressData.address,
        derivation_path: addressData.derivationPath,
        derivation_index: addressData.derivationIndex,
      })
      .select()
      .single();

    if (saveError) {
      console.error("Error saving address:", saveError);
      return NextResponse.json(
        { error: "Failed to save address" },
        { status: 500 }
      );
    }

    return NextResponse.json({ address: savedAddress });
  } catch (err) {
    console.error("Error in POST /api/invoices/[id]/address:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: invoiceId } = await params;
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get address for this invoice
    const { data: address, error } = await (supabase as any)
      .from("invoice_addresses")
      .select("*")
      .eq("invoice_id", invoiceId)
      .single();

    if (error || !address) {
      return NextResponse.json({ error: "Address not found" }, { status: 404 });
    }

    return NextResponse.json({ address });
  } catch (err) {
    console.error("Error in GET /api/invoices/[id]/address:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

