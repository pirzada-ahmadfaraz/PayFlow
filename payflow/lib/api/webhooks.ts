import { createServiceClient } from "@/lib/supabase/server";
import { generateWebhookSignature } from "./keys";
export interface WebhookEvent {
  id: string;
  object: "event";
  type: string;
  created: number;
  data: {
    object: any;
  };
}
export async function deliverWebhook(params: {
  userId: string;
  eventType: string;
  data: any;
}): Promise<void> {
  const {
    userId,
    eventType,
    data
  } = params;
  try {
    const supabase = await createServiceClient();
    const {
      data: endpoints,
      error
    } = await (supabase as any).from("webhook_endpoints").select("*").eq("user_id", userId).eq("is_active", true).contains("events", [eventType]);
    if (error || !endpoints || endpoints.length === 0) {
      console.log(`[Webhook] No active endpoints for event ${eventType}`);
      return;
    }
    const event: WebhookEvent = {
      id: `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      object: "event",
      type: eventType,
      created: Math.floor(Date.now() / 1000),
      data: {
        object: data
      }
    };
    const payload = JSON.stringify(event);
    for (const endpoint of endpoints) {
      await deliverToEndpoint(supabase, endpoint, eventType, payload);
    }
  } catch (err) {
    console.error("[Webhook] Error delivering webhooks:", err);
  }
}
async function deliverToEndpoint(supabase: any, endpoint: any, eventType: string, payload: string): Promise<void> {
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = generateWebhookSignature(payload, endpoint.secret, timestamp);
  const {
    data: log,
    error: logError
  } = await supabase.from("webhook_logs").insert({
    webhook_endpoint_id: endpoint.id,
    event_type: eventType,
    payload: JSON.parse(payload),
    attempts: 1
  }).select().single();
  if (logError) {
    console.error("[Webhook] Error creating log:", logError);
  }
  try {
    const response = await fetch(endpoint.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-PayFlow-Signature": signature,
        "X-PayFlow-Timestamp": timestamp.toString(),
        "User-Agent": "PayFlow-Webhook/1.0"
      },
      body: payload
    });
    const responseBody = await response.text().catch(() => "");
    if (log) {
      await supabase.from("webhook_logs").update({
        response_status: response.status,
        response_body: responseBody.slice(0, 1000),
        delivered_at: response.ok ? new Date().toISOString() : null
      }).eq("id", log.id);
    }
    if (!response.ok) {
      console.error(`[Webhook] Delivery failed to ${endpoint.url}: ${response.status}`);
    } else {
      console.log(`[Webhook] Successfully delivered ${eventType} to ${endpoint.url}`);
    }
  } catch (err) {
    console.error(`[Webhook] Error delivering to ${endpoint.url}:`, err);
    if (log) {
      await supabase.from("webhook_logs").update({
        response_status: 0,
        response_body: err instanceof Error ? err.message : "Network error"
      }).eq("id", log.id);
    }
  }
}
export async function triggerPaymentWebhook(params: {
  userId: string;
  sessionId: string;
  invoiceId: string;
  status: "created" | "pending" | "completed" | "failed" | "overpaid" | "underpaid";
  amount: number;
  amountReceived?: number;
  txHash?: string;
  externalId?: string;
  metadata?: any;
}): Promise<void> {
  const eventType = `payment.${params.status}`;
  await deliverWebhook({
    userId: params.userId,
    eventType,
    data: {
      id: params.sessionId,
      object: "checkout.session",
      invoice_id: params.invoiceId,
      status: params.status === "completed" ? "completed" : params.status === "failed" ? "expired" : "pending",
      payment_status: params.status,
      amount: params.amount,
      amount_received: params.amountReceived || 0,
      tx_hash: params.txHash || null,
      external_id: params.externalId || null,
      metadata: params.metadata || {},
      paid_at: params.status === "completed" ? new Date().toISOString() : null
    }
  });
}