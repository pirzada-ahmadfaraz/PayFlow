import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
export async function GET(request: NextRequest, {
  params
}: {
  params: Promise<{
    id: string;
  }>;
}) {
  try {
    const {
      id
    } = await params;
    const supabase = await createClient();
    const {
      data: {
        user
      }
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({
        error: "Unauthorized"
      }, {
        status: 401
      });
    }
    const {
      data: invoice,
      error
    } = await supabase.from("invoices").select(`
        *,
        invoice_addresses (address, derivation_path, derivation_index),
        payments (id, tx_hash, amount, currency, status, confirmations, created_at)
      `).eq("id", id).eq("user_id", user.id).single();
    if (error || !invoice) {
      return NextResponse.json({
        error: "Invoice not found"
      }, {
        status: 404
      });
    }
    return NextResponse.json({
      invoice
    });
  } catch (err) {
    console.error("Error in GET /api/invoices/[id]:", err);
    return NextResponse.json({
      error: "Internal server error"
    }, {
      status: 500
    });
  }
}
export async function PATCH(request: NextRequest, {
  params
}: {
  params: Promise<{
    id: string;
  }>;
}) {
  try {
    const {
      id
    } = await params;
    const supabase = await createClient();
    const {
      data: {
        user
      }
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({
        error: "Unauthorized"
      }, {
        status: 401
      });
    }
    const body = await request.json();
    const {
      status
    } = body;
    const validStatuses = ["pending", "paid", "partial", "overpaid", "expired", "cancelled"];
    if (status && !validStatuses.includes(status)) {
      return NextResponse.json({
        error: "Invalid status"
      }, {
        status: 400
      });
    }
    const {
      data: invoice,
      error
    } = await (supabase as any).from("invoices").update({
      status
    }).eq("id", id).eq("user_id", user.id).select().single();
    if (error || !invoice) {
      return NextResponse.json({
        error: "Failed to update invoice"
      }, {
        status: 500
      });
    }
    return NextResponse.json({
      invoice
    });
  } catch (err) {
    console.error("Error in PATCH /api/invoices/[id]:", err);
    return NextResponse.json({
      error: "Internal server error"
    }, {
      status: 500
    });
  }
}
export async function DELETE(request: NextRequest, {
  params
}: {
  params: Promise<{
    id: string;
  }>;
}) {
  try {
    const {
      id
    } = await params;
    const supabase = await createClient();
    const {
      data: {
        user
      }
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({
        error: "Unauthorized"
      }, {
        status: 401
      });
    }
    const {
      error
    } = await supabase.from("invoices").delete().eq("id", id).eq("user_id", user.id);
    if (error) {
      return NextResponse.json({
        error: "Failed to delete invoice"
      }, {
        status: 500
      });
    }
    return NextResponse.json({
      success: true
    });
  } catch (err) {
    console.error("Error in DELETE /api/invoices/[id]:", err);
    return NextResponse.json({
      error: "Internal server error"
    }, {
      status: 500
    });
  }
}