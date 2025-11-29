import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { hashSecretKey, isValidKeyFormat, getKeyMode } from "./keys";
export interface ApiKeyData {
  id: string;
  user_id: string;
  name: string;
  public_key: string;
  mode: "test" | "live";
  permissions: string[];
  rate_limit: number;
  is_active: boolean;
}
export interface AuthResult {
  success: boolean;
  apiKey?: ApiKeyData;
  error?: string;
  statusCode?: number;
}
export async function authenticateApiRequest(request: NextRequest): Promise<AuthResult> {
  const authHeader = request.headers.get("authorization");
  if (!authHeader) {
    return {
      success: false,
      error: "Missing Authorization header",
      statusCode: 401
    };
  }
  const parts = authHeader.split(" ");
  if (parts.length !== 2 || parts[0].toLowerCase() !== "bearer") {
    return {
      success: false,
      error: "Invalid Authorization header format. Use: Bearer sk_xxx",
      statusCode: 401
    };
  }
  const secretKey = parts[1];
  if (!isValidKeyFormat(secretKey, "secret")) {
    return {
      success: false,
      error: "Invalid API key format",
      statusCode: 401
    };
  }
  const keyHash = hashSecretKey(secretKey);
  try {
    const supabase = await createServiceClient();
    const {
      data: apiKey,
      error
    } = await (supabase as any).from("api_keys").select("id, user_id, name, public_key, mode, permissions, rate_limit, is_active").eq("secret_key_hash", keyHash).single();
    if (error || !apiKey) {
      return {
        success: false,
        error: "Invalid API key",
        statusCode: 401
      };
    }
    if (!apiKey.is_active) {
      return {
        success: false,
        error: "API key has been revoked",
        statusCode: 401
      };
    }
    await (supabase as any).from("api_keys").update({
      last_used_at: new Date().toISOString()
    }).eq("id", apiKey.id);
    return {
      success: true,
      apiKey: apiKey as ApiKeyData
    };
  } catch (err) {
    console.error("[API Auth] Error:", err);
    return {
      success: false,
      error: "Authentication failed",
      statusCode: 500
    };
  }
}
export function hasPermission(apiKey: ApiKeyData, permission: string): boolean {
  return apiKey.permissions.includes(permission) || apiKey.permissions.includes("*");
}
export async function logApiRequest(params: {
  apiKeyId?: string;
  userId?: string;
  method: string;
  endpoint: string;
  requestBody?: any;
  responseStatus: number;
  responseTimeMs: number;
  ipAddress?: string;
  userAgent?: string;
  errorMessage?: string;
}): Promise<void> {
  try {
    const supabase = await createServiceClient();
    await (supabase as any).from("api_logs").insert({
      api_key_id: params.apiKeyId || null,
      user_id: params.userId || null,
      method: params.method,
      endpoint: params.endpoint,
      request_body: params.requestBody || null,
      response_status: params.responseStatus,
      response_time_ms: params.responseTimeMs,
      ip_address: params.ipAddress || null,
      user_agent: params.userAgent || null,
      error_message: params.errorMessage || null
    });
  } catch (err) {
    console.error("[API Log] Error logging request:", err);
  }
}
export function apiError(message: string, statusCode: number = 400, details?: any): NextResponse {
  return NextResponse.json({
    error: {
      message,
      ...(details && {
        details
      })
    }
  }, {
    status: statusCode
  });
}
export function apiSuccess(data: any, statusCode: number = 200): NextResponse {
  return NextResponse.json(data, {
    status: statusCode
  });
}
export function withApiAuth(handler: (request: NextRequest, apiKey: ApiKeyData, context?: any) => Promise<NextResponse>, options?: {
  requiredPermission?: string;
}) {
  return async (request: NextRequest, context?: any): Promise<NextResponse> => {
    const startTime = Date.now();
    const authResult = await authenticateApiRequest(request);
    if (!authResult.success || !authResult.apiKey) {
      await logApiRequest({
        method: request.method,
        endpoint: request.nextUrl.pathname,
        responseStatus: authResult.statusCode || 401,
        responseTimeMs: Date.now() - startTime,
        ipAddress: request.headers.get("x-forwarded-for") || undefined,
        userAgent: request.headers.get("user-agent") || undefined,
        errorMessage: authResult.error
      });
      return apiError(authResult.error || "Unauthorized", authResult.statusCode || 401);
    }
    if (options?.requiredPermission) {
      if (!hasPermission(authResult.apiKey, options.requiredPermission)) {
        return apiError(`Missing required permission: ${options.requiredPermission}`, 403);
      }
    }
    try {
      const response = await handler(request, authResult.apiKey, context);
      await logApiRequest({
        apiKeyId: authResult.apiKey.id,
        userId: authResult.apiKey.user_id,
        method: request.method,
        endpoint: request.nextUrl.pathname,
        responseStatus: response.status,
        responseTimeMs: Date.now() - startTime,
        ipAddress: request.headers.get("x-forwarded-for") || undefined,
        userAgent: request.headers.get("user-agent") || undefined
      });
      return response;
    } catch (err) {
      console.error("[API Handler] Error:", err);
      await logApiRequest({
        apiKeyId: authResult.apiKey.id,
        userId: authResult.apiKey.user_id,
        method: request.method,
        endpoint: request.nextUrl.pathname,
        responseStatus: 500,
        responseTimeMs: Date.now() - startTime,
        errorMessage: err instanceof Error ? err.message : "Unknown error"
      });
      return apiError(err instanceof Error ? err.message : "Internal server error", 500);
    }
  };
}