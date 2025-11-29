import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { generateUniqueAddress } from "@/lib/address-generator";
export async function POST(request: NextRequest, {
  params
}: {
  params: Promise<{
    id: string;
  }>;
}) {
  try {
    const {
      id: invoiceId
    } = await params;
    const supabase = await createServiceClient();
    const {
      data: invoice,
      error: invoiceError
    } = await supabase.from("invoices").select("id, invoice_number, user_id").eq("id", invoiceId).single();
    if (invoiceError || !invoice) {
      return NextResponse.json({
        error: "Invoice not found"
      }, {
        status: 404
      });
    }
    const invoiceData = invoice as any;
    const {
      data: existingAddress
    } = await (supabase as any).from("invoice_addresses").select("address").eq("invoice_id", invoiceId).single();
    if (existingAddress?.address) {
      return NextResponse.json({
        address: existingAddress.address
      });
    }
    const addressData = await generateUniqueAddress(invoiceId, invoiceData.invoice_number, invoiceData.user_id);
    const {
      data: savedAddress,
      error: saveError
    } = await (supabase as any).from("invoice_addresses").insert({
      invoice_id: invoiceId,
      address: addressData.address,
      derivation_path: addressData.derivationPath,
      derivation_index: addressData.derivationIndex
    }).select().single();
    if (saveError) {
      console.error("Error saving address:", saveError);
      return NextResponse.json({
        error: "Failed to save address"
      }, {
        status: 500
      });
    }
    return NextResponse.json({
      address: savedAddress.address
    });
  } catch (err) {
    console.error("Error generating address:", err);
    return NextResponse.json({
      error: "Failed to generate address"
    }, {
      status: 500
    });
  }
}