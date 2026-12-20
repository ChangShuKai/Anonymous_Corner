import crypto from "node:crypto";
import { query } from "./db";

export interface AuditLogInput {
  actorEmail?: string | null;
  actorId?: string | null;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  ipAddress: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}

const SENSITIVE_KEYS = new Set([
  "password",
  "oldPassword",
  "newPassword",
  "passwordHash",
  "password_hash",
  "token",
  "token_hash",
  "csrfToken",
  "csrf_token",
  "secret",
  "session",
]);

function sanitizeMetadata(
  obj: Record<string, unknown> | undefined
): Record<string, unknown> {
  if (!obj) return {};
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.has(k)) {
      clean[k] = "[REDACTED]";
    } else if (typeof v === "string") {
      clean[k] = v.slice(0, 300);
    } else if (
      typeof v === "number" ||
      typeof v === "boolean" ||
      v === null
    ) {
      clean[k] = v;
    } else if (Array.isArray(v)) {
      clean[k] = v.slice(0, 20);
    }
  }
  return clean;
}

export async function recordAuditLog(input: AuditLogInput): Promise<void> {
  try {
    const safeMeta = sanitizeMetadata(input.metadata);
    await query(
      `INSERT INTO audit_logs (
        id, actor_email, actor_id, action, target_type, target_id,
        ip_address, user_agent, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)`,
      [
        crypto.randomUUID(),
        input.actorEmail ?? null,
        input.actorId ?? null,
        input.action.slice(0, 80),
        input.targetType ?? null,
        input.targetId ?? null,
        input.ipAddress.slice(0, 64),
        (input.userAgent || "").slice(0, 256),
        JSON.stringify(safeMeta),
      ]
    );
  } catch (err) {
    // Never leak secrets in fallback stderr logging
    console.error(
      "[audit_log] write failed:",
      err instanceof Error ? err.message : "unknown error"
    );
  }
}
