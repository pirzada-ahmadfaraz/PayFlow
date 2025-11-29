import { ImageResponse } from "@vercel/og";
import { NextRequest } from "next/server";

export const runtime = "edge";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    
    // Get invoice params
    const amount = searchParams.get("amount") || "0";
    const currency = searchParams.get("currency") || "ADA";
    const item = searchParams.get("item") || "Payment Request";
    const merchant = searchParams.get("merchant") || "";

    return new ImageResponse(
      (
        <div
          style={{
            height: "100%",
            width: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
            fontFamily: "system-ui, -apple-system, sans-serif",
          }}
        >
          {/* Card container */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              background: "white",
              borderRadius: "24px",
              padding: "60px 80px",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
              maxWidth: "90%",
            }}
          >
            {/* PayFlow Logo */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                marginBottom: "32px",
              }}
            >
              <div
                style={{
                  width: "48px",
                  height: "48px",
                  borderRadius: "12px",
                  background: "#635BFF",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <svg
                  width="28"
                  height="28"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="white"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <span
                style={{
                  fontSize: "28px",
                  fontWeight: "700",
                  color: "#1a1a2e",
                }}
              >
                PayFlow
              </span>
            </div>

            {/* Invoice badge */}
            <div
              style={{
                background: "#f0f4ff",
                color: "#635BFF",
                padding: "8px 20px",
                borderRadius: "100px",
                fontSize: "16px",
                fontWeight: "600",
                marginBottom: "24px",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
              }}
            >
              Payment Invoice
            </div>

            {/* Item name */}
            <div
              style={{
                fontSize: "24px",
                color: "#697386",
                marginBottom: "16px",
                textAlign: "center",
              }}
            >
              {item}
            </div>

            {/* Amount */}
            <div
              style={{
                fontSize: "72px",
                fontWeight: "800",
                color: "#1a1a2e",
                marginBottom: "16px",
                display: "flex",
                alignItems: "baseline",
                gap: "12px",
              }}
            >
              <span>{amount}</span>
              <span
                style={{
                  fontSize: "36px",
                  fontWeight: "600",
                  color: "#635BFF",
                }}
              >
                {currency}
              </span>
            </div>

            {/* Merchant */}
            {merchant && (
              <div
                style={{
                  fontSize: "20px",
                  color: "#697386",
                  marginTop: "8px",
                }}
              >
                Pay to: <span style={{ fontWeight: "600", color: "#1a1a2e" }}>{merchant}</span>
              </div>
            )}

            {/* CTA hint */}
            <div
              style={{
                marginTop: "32px",
                padding: "12px 24px",
                background: "#30D158",
                color: "white",
                borderRadius: "8px",
                fontSize: "18px",
                fontWeight: "600",
              }}
            >
              Click to Pay with Cardano
            </div>
          </div>

          {/* Cardano badge */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              marginTop: "32px",
              color: "rgba(255,255,255,0.9)",
              fontSize: "16px",
            }}
          >
            <span>Secured by</span>
            <span style={{ fontWeight: "700" }}>Cardano Blockchain</span>
          </div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
      }
    );
  } catch (e) {
    console.error("OG Image generation error:", e);
    
    // Return a fallback image
    return new ImageResponse(
      (
        <div
          style={{
            height: "100%",
            width: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            background: "#635BFF",
            color: "white",
            fontFamily: "system-ui",
          }}
        >
          <div style={{ fontSize: 64, fontWeight: 700 }}>PayFlow</div>
          <div style={{ fontSize: 24, marginTop: 16 }}>Accept Crypto Payments Instantly</div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
      }
    );
  }
}







