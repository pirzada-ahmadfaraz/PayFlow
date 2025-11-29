/**
 * Webhook Delivery Utilities
 * Handles sending webhooks to merchant endpoints
 */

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

/**
 * Deliver a webhook to all registered endpoints for a user
 */
export async function deliverWebhook(params: {
  userId: string;
  eventType: string;
  data: any;
}): Promise<void> {
  const { userId, eventType, data } = params;

  try {
    const supabase = await createServiceClient();

    // Get all active webhook endpoints for this user that are subscribed to this event
    const { data: endpoints, error } = await (supabase as any)
      .from("webhook_endpoints")
      .select("*")
      .eq("user_id", userId)
      .eq("is_active", true)
      .contains("events", [eventType]);

    if (error || !endpoints || endpoints.length === 0) {
      console.log(`[Webhook] No active endpoints for event ${eventType}`);
      return;
    }

    // Create event payload
    const event: WebhookEvent = {
      id: `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      object: "event",
      type: eventType,
      created: Math.floor(Date.now() / 1000),
      data: {
        object: data,
      },
    };

    const payload = JSON.stringify(event);

    // Deliver to each endpoint
    for (const endpoint of endpoints) {
      await deliverToEndpoint(supabase, endpoint, eventType, payload);
    }
  } catch (err) {
    console.error("[Webhook] Error delivering webhooks:", err);
  }
}

/**
 * Deliver webhook to a single endpoint
 */
async function deliverToEndpoint(
  supabase: any,
  endpoint: any,
  eventType: string,
  payload: string
): Promise<void> {
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = generateWebhookSignature(payload, endpoint.secret, timestamp);

  // Log the delivery attempt
  const { data: log, error: logError } = await supabase
    .from("webhook_logs")
    .insert({
      webhook_endpoint_id: endpoint.id,
      event_type: eventType,
      payload: JSON.parse(payload),
      attempts: 1,
    })
    .select()
    .single();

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
        "User-Agent": "PayFlow-Webhook/1.0",
      },
      body: payload,
    });

    const responseBody = await response.text().catch(() => "");

    // Update log with response
    if (log) {
      await supabase
        .from("webhook_logs")
        .update({
          response_status: response.status,
          response_body: responseBody.slice(0, 1000), // Limit response body
          delivered_at: response.ok ? new Date().toISOString() : null,
        })
        .eq("id", log.id);
    }

    if (!response.ok) {
      console.error(`[Webhook] Delivery failed to ${endpoint.url}: ${response.status}`);
      // Schedule retry if needed (could implement exponential backoff)
    } else {
      console.log(`[Webhook] Successfully delivered ${eventType} to ${endpoint.url}`);
    }
  } catch (err) {
    console.error(`[Webhook] Error delivering to ${endpoint.url}:`, err);

    // Update log with error
    if (log) {
      await supabase
        .from("webhook_logs")
        .update({
          response_status: 0,
          response_body: err instanceof Error ? err.message : "Network error",
        })
        .eq("id", log.id);
    }
  }
}

/**
 * Trigger payment webhook events
 */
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
      paid_at: params.status === "completed" ? new Date().toISOString() : null,
    },
  });
}
