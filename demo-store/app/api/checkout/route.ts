import { NextRequest, NextResponse } from "next/server";

/**
 * Create a checkout session with PayFlow
 * This calls the PayFlow API to create a payment session
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { items, totalUsd, totalAda } = body;

    // Get PayFlow configuration
    const payflowApiUrl = process.env.NEXT_PUBLIC_PAYFLOW_API_URL || "http://localhost:3000";
    const secretKey = process.env.PAYFLOW_SECRET_KEY;

    if (!secretKey) {
      console.error("PAYFLOW_SECRET_KEY not configured");
      return NextResponse.json(
        { error: "Payment system not configured" },
        { status: 500 }
      );
    }

    // Build description from items
    const description = items
      .map((item: any) => `${item.quantity}x ${item.name}`)
      .join(", ");

    // Generate external order ID
    const orderId = `order_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // Get the current host for redirect URLs
    const host = request.headers.get("host") || "localhost:3001";
    const protocol = host.includes("localhost") ? "http" : "https";
    const baseUrl = `${protocol}://${host}`;

    // Create checkout session with PayFlow
    const response = await fetch(`${payflowApiUrl}/api/v1/checkout/sessions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${secretKey}`,
      },
      body: JSON.stringify({
        amount: totalAda,
        currency: "ADA",
        description: `Order: ${description}`,
        item_name: `Order #${orderId.slice(-8)}`,
        external_id: orderId,
        metadata: {
          items,
          total_usd: totalUsd,
          store: "demo-store",
        },
        success_url: `${baseUrl}/success?order=${orderId}&session={CHECKOUT_SESSION_ID}`,
        cancel_url: `${baseUrl}/cart`,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("PayFlow error:", data);
      return NextResponse.json(
        { error: data.error?.message || "Failed to create checkout" },
        { status: response.status }
      );
    }

    // Return the payment URL
    return NextResponse.json({
      payment_url: data.payment_url,
      session_id: data.id,
      order_id: orderId,
    });
  } catch (error) {
    console.error("Checkout error:", error);
    return NextResponse.json(
      { error: "Failed to process checkout" },
      { status: 500 }
    );
  }
}
