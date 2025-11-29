import { NextRequest, NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { generateWebhookSecret } from "@/lib/api/keys";
export async function GET(request: NextRequest) {
  try {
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
      data: webhooks,
      error
    } = await (supabase as any).from("webhook_endpoints").select("id, url, description, events, is_active, created_at, updated_at").eq("user_id", user.id).order("created_at", {
      ascending: false
    });
    if (error) {
      console.error("[Webhooks] Error fetching webhooks:", error);
      return NextResponse.json({
        error: "Failed to fetch webhooks"
      }, {
        status: 500
      });
    }
    return NextResponse.json({
      object: "list",
      data: webhooks || []
    });
  } catch (err) {
    console.error("[Webhooks] Error:", err);
    return NextResponse.json({
      error: "Internal server error"
    }, {
      status: 500
    });
  }
}
export async function POST(request: NextRequest) {
  try {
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
      url,
      description,
      events
    } = body;
    if (!url) {
      return NextResponse.json({
        error: "URL is required"
      }, {
        status: 400
      });
    }
    try {
      new URL(url);
    } catch {
      return NextResponse.json({
        error: "Invalid URL format"
      }, {
        status: 400
      });
    }
    if (!url.startsWith("https://") && !url.includes("localhost")) {
      return NextResponse.json({
        error: "Webhook URL must use HTTPS"
      }, {
        status: 400
      });
    }
    const validEvents = ["payment.created", "payment.pending", "payment.completed", "payment.failed", "payment.overpaid", "payment.underpaid"];
    const selectedEvents = events && events.length > 0 ? events : ["payment.completed", "payment.failed"];
    for (const event of selectedEvents) {
      if (!validEvents.includes(event)) {
        return NextResponse.json({
          error: `Invalid event: ${event}`
        }, {
          status: 400
        });
      }
    }
    const secret = generateWebhookSecret();
    const serviceSupabase = await createServiceClient();
    const {
      data: webhook,
      error
    } = await (serviceSupabase as any).from("webhook_endpoints").insert({
      user_id: user.id,
      url,
      description: description || null,
      secret,
      events: selectedEvents,
      is_active: true
    }).select("id, url, description, events, is_active, created_at").single();
    if (error) {
      console.error("[Webhooks] Error creating webhook:", error);
      return NextResponse.json({
        error: "Failed to create webhook"
      }, {
        status: 500
      });
    }
    return NextResponse.json({
      ...webhook,
      secret,
      message: "Save your webhook secret now. It won't be shown again."
    }, {
      status: 201
    });
  } catch (err) {
    console.error("[Webhooks] Error:", err);
    return NextResponse.json({
      error: "Internal server error"
    }, {
      status: 500
    });
  }
}
export async function DELETE(request: NextRequest) {
  try {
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
      searchParams
    } = new URL(request.url);
    const webhookId = searchParams.get("id");
    if (!webhookId) {
      return NextResponse.json({
        error: "Webhook ID is required"
      }, {
        status: 400
      });
    }
    const {
      error
    } = await (supabase as any).from("webhook_endpoints").delete().eq("id", webhookId).eq("user_id", user.id);
    if (error) {
      console.error("[Webhooks] Error deleting webhook:", error);
      return NextResponse.json({
        error: "Failed to delete webhook"
      }, {
        status: 500
      });
    }
    return NextResponse.json({
      success: true,
      message: "Webhook deleted"
    });
  } catch (err) {
    console.error("[Webhooks] Error:", err);
    return NextResponse.json({
      error: "Internal server error"
    }, {
      status: 500
    });
  }
}
export async function PATCH(request: NextRequest) {
  try {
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
      id,
      url,
      description,
      events,
      is_active
    } = body;
    if (!id) {
      return NextResponse.json({
        error: "Webhook ID is required"
      }, {
        status: 400
      });
    }
    const updates: any = {};
    if (url !== undefined) {
      try {
        new URL(url);
      } catch {
        return NextResponse.json({
          error: "Invalid URL format"
        }, {
          status: 400
        });
      }
      if (!url.startsWith("https://") && !url.includes("localhost")) {
        return NextResponse.json({
          error: "Webhook URL must use HTTPS"
        }, {
          status: 400
        });
      }
      updates.url = url;
    }
    if (description !== undefined) updates.description = description;
    if (events !== undefined) updates.events = events;
    if (typeof is_active === "boolean") updates.is_active = is_active;
    if (Object.keys(updates).length === 0) {
      return NextResponse.json({
        error: "No updates provided"
      }, {
        status: 400
      });
    }
    const {
      data: webhook,
      error
    } = await (supabase as any).from("webhook_endpoints").update(updates).eq("id", id).eq("user_id", user.id).select("id, url, description, events, is_active, created_at, updated_at").single();
    if (error) {
      console.error("[Webhooks] Error updating webhook:", error);
      return NextResponse.json({
        error: "Failed to update webhook"
      }, {
        status: 500
      });
    }
    return NextResponse.json(webhook);
  } catch (err) {
    console.error("[Webhooks] Error:", err);
    return NextResponse.json({
      error: "Internal server error"
    }, {
      status: 500
    });
  }
}