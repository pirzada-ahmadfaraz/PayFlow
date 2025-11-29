/**
 * API Key Management Endpoints
 * These endpoints use session auth (for dashboard) not API key auth
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { generateApiKeyPair } from "@/lib/api/keys";

// GET /api/v1/keys - List all API keys for the current user
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: keys, error } = await (supabase as any)
      .from("api_keys")
      .select("id, name, public_key, secret_key_prefix, mode, permissions, rate_limit, is_active, last_used_at, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[API Keys] Error fetching keys:", error);
      return NextResponse.json({ error: "Failed to fetch API keys" }, { status: 500 });
    }

    return NextResponse.json({
      object: "list",
      data: keys || [],
    });
  } catch (err) {
    console.error("[API Keys] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// POST /api/v1/keys - Create a new API key
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { name, mode = "test" } = body;

    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    if (!["test", "live"].includes(mode)) {
      return NextResponse.json({ error: "Mode must be 'test' or 'live'" }, { status: 400 });
    }

    // Generate key pair
    const { publicKey, secretKey, secretKeyHash, secretKeyPrefix } = generateApiKeyPair(mode);

    // Store in database using service client to bypass RLS for insert
    const serviceSupabase = await createServiceClient();

    const { data: apiKey, error } = await (serviceSupabase as any)
      .from("api_keys")
      .insert({
        user_id: user.id,
        name,
        public_key: publicKey,
        secret_key_hash: secretKeyHash,
        secret_key_prefix: secretKeyPrefix,
        mode,
        permissions: ["payments:create", "payments:read", "webhooks:manage"],
        rate_limit: 100,
        is_active: true,
      })
      .select("id, name, public_key, secret_key_prefix, mode, permissions, rate_limit, is_active, created_at")
      .single();

    if (error) {
      console.error("[API Keys] Error creating key:", error);
      return NextResponse.json({ error: "Failed to create API key" }, { status: 500 });
    }

    // Return the secret key ONLY on creation (it won't be retrievable later)
    return NextResponse.json({
      ...apiKey,
      secret_key: secretKey, // Only returned once!
      message: "Save your secret key now. It won't be shown again.",
    }, { status: 201 });
  } catch (err) {
    console.error("[API Keys] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// DELETE /api/v1/keys - Delete/revoke an API key (using query param)
export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const keyId = searchParams.get("id");

    if (!keyId) {
      return NextResponse.json({ error: "Key ID is required" }, { status: 400 });
    }

    // Verify ownership and delete
    const { error } = await (supabase as any)
      .from("api_keys")
      .delete()
      .eq("id", keyId)
      .eq("user_id", user.id);

    if (error) {
      console.error("[API Keys] Error deleting key:", error);
      return NextResponse.json({ error: "Failed to delete API key" }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: "API key deleted" });
  } catch (err) {
    console.error("[API Keys] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// PATCH /api/v1/keys - Update an API key (toggle active status)
export async function PATCH(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { id, is_active, name } = body;

    if (!id) {
      return NextResponse.json({ error: "Key ID is required" }, { status: 400 });
    }

    const updates: any = {};
    if (typeof is_active === "boolean") updates.is_active = is_active;
    if (name) updates.name = name;

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No updates provided" }, { status: 400 });
    }

    const { data: apiKey, error } = await (supabase as any)
      .from("api_keys")
      .update(updates)
      .eq("id", id)
      .eq("user_id", user.id)
      .select("id, name, public_key, secret_key_prefix, mode, permissions, rate_limit, is_active, last_used_at, created_at")
      .single();

    if (error) {
      console.error("[API Keys] Error updating key:", error);
      return NextResponse.json({ error: "Failed to update API key" }, { status: 500 });
    }

    return NextResponse.json(apiKey);
  } catch (err) {
    console.error("[API Keys] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
