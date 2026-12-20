import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  generateOpaqueToken,
  hashSessionToken,
  timingSafeEqualStr,
  verifyPassword,
} from "./crypto";
import { query } from "./db";
import { isProductionCookie } from "./env";
import { verifySameOrigin } from "./request";

export const SESSION_COOKIE_NAME = "ac_admin_sid";

// Valid Argon2id hash used solely to equalize timing when email does not exist
const DUMMY_ARGON2_HASH =
  "$argon2id$v=19$m=65536,t=3,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

export interface SecuritySettingsRow {
  id: string;
  session_ttl_minutes: number;
  session_idle_minutes: number;
  max_login_attempts: number;
  lockout_minutes: number;
  submission_rate_limit_per_10m: number;
  enforce_strict_csrf: boolean;
}

export interface AuthenticatedAdminContext {
  admin: {
    id: string;
    email: string;
    displayName: string;
    mustChangePassword: boolean;
  };
  session: {
    id: string;
    csrfToken: string;
    expiresAt: string;
    lastActiveAt: string;
  };
}

export async function getSecuritySettings(): Promise<SecuritySettingsRow> {
  const res = await query<SecuritySettingsRow>(
    `SELECT id, session_ttl_minutes, session_idle_minutes, max_login_attempts,
            lockout_minutes, submission_rate_limit_per_10m, enforce_strict_csrf
     FROM security_settings
     WHERE id = 'default'
     LIMIT 1`
  );
  if (res.rows[0]) {
    return res.rows[0];
  }
  return {
    id: "default",
    session_ttl_minutes: 480,
    session_idle_minutes: 30,
    max_login_attempts: 5,
    lockout_minutes: 15,
    submission_rate_limit_per_10m: 5,
    enforce_strict_csrf: true,
  };
}

export async function verifyAdminCredentials(
  email: string,
  plainPassword: string
): Promise<{
  id: string;
  email: string;
  display_name: string;
  must_change_password: boolean;
} | null> {
  const normalizedEmail = email.trim().toLowerCase();
  const res = await query<{
    id: string;
    email: string;
    password_hash: string;
    display_name: string;
    must_change_password: boolean;
  }>(
    `SELECT id, email, password_hash, display_name, must_change_password
     FROM admin_users
     WHERE LOWER(email) = $1
     LIMIT 1`,
    [normalizedEmail]
  );

  const user = res.rows[0];
  if (!user) {
    // Always run Argon2id verification to prevent timing side-channel enumeration
    await verifyPassword(DUMMY_ARGON2_HASH, plainPassword);
    return null;
  }

  const valid = await verifyPassword(user.password_hash, plainPassword);
  if (!valid) {
    return null;
  }

  return {
    id: user.id,
    email: user.email,
    display_name: user.display_name,
    must_change_password: user.must_change_password,
  };
}

export async function createAdminSession(
  adminId: string,
  ipAddress: string,
  userAgent: string
): Promise<{
  sessionId: string;
  rawToken: string;
  csrfToken: string;
  expiresAt: Date;
}> {
  const sec = await getSecuritySettings();
  const sessionId = crypto.randomUUID();
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashSessionToken(rawToken);
  const csrfToken = generateOpaqueToken(24);
  const expiresAt = new Date(
    Date.now() + Math.max(5, Number(sec.session_ttl_minutes)) * 60 * 1000
  );

  await query(
    `INSERT INTO admin_sessions (
      id, admin_id, token_hash, csrf_token, ip_address, user_agent, expires_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      sessionId,
      adminId,
      tokenHash,
      csrfToken,
      ipAddress.slice(0, 64),
      userAgent.slice(0, 256),
      expiresAt,
    ]
  );

  return { sessionId, rawToken, csrfToken, expiresAt };
}

export async function getSessionFromRawToken(
  rawToken: string
): Promise<AuthenticatedAdminContext | null> {
  if (!rawToken || rawToken.length < 20) {
    return null;
  }

  const tokenHash = hashSessionToken(rawToken);
  const res = await query<{
    session_id: string;
    csrf_token: string;
    expires_at: string | Date;
    last_active_at: string | Date;
    revoked_at: string | Date | null;
    admin_id: string;
    email: string;
    display_name: string;
    must_change_password: boolean;
  }>(
    `SELECT s.id AS session_id, s.csrf_token, s.expires_at, s.last_active_at,
            s.revoked_at, u.id AS admin_id, u.email, u.display_name,
            u.must_change_password
     FROM admin_sessions s
     INNER JOIN admin_users u ON u.id = s.admin_id
     WHERE s.token_hash = $1
     LIMIT 1`,
    [tokenHash]
  );

  const row = res.rows[0];
  if (!row || row.revoked_at) {
    return null;
  }

  const now = Date.now();
  const expiresMs = new Date(row.expires_at).getTime();
  if (expiresMs <= now) {
    await query(
      `UPDATE admin_sessions
       SET revoked_at = NOW(), revoke_reason = 'expired'
       WHERE id = $1 AND revoked_at IS NULL`,
      [row.session_id]
    );
    return null;
  }

  const sec = await getSecuritySettings();
  const idleLimitMs = Math.max(1, Number(sec.session_idle_minutes)) * 60 * 1000;
  const lastActiveMs = new Date(row.last_active_at).getTime();
  if (now - lastActiveMs > idleLimitMs) {
    await query(
      `UPDATE admin_sessions
       SET revoked_at = NOW(), revoke_reason = 'idle_timeout'
       WHERE id = $1 AND revoked_at IS NULL`,
      [row.session_id]
    );
    return null;
  }

  await query(
    `UPDATE admin_sessions SET last_active_at = NOW() WHERE id = $1`,
    [row.session_id]
  );

  return {
    admin: {
      id: row.admin_id,
      email: row.email,
      displayName: row.display_name,
      mustChangePassword: row.must_change_password,
    },
    session: {
      id: row.session_id,
      csrfToken: row.csrf_token,
      expiresAt: new Date(row.expires_at).toISOString(),
      lastActiveAt: new Date().toISOString(),
    },
  };
}

export async function getAuthenticatedAdmin(): Promise<AuthenticatedAdminContext | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) {
    return null;
  }
  return getSessionFromRawToken(rawToken);
}

export async function requireAdminApi(
  req: Request,
  options: { requireCsrf?: boolean } = {}
): Promise<
  | { ok: true; context: AuthenticatedAdminContext }
  | { ok: false; response: NextResponse }
> {
  const context = await getAuthenticatedAdmin();
  if (!context) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const method = req.method.toUpperCase();
  const isMutation =
    method === "POST" ||
    method === "PUT" ||
    method === "PATCH" ||
    method === "DELETE";

  const shouldCheckCsrf = options.requireCsrf ?? isMutation;
  if (shouldCheckCsrf) {
    const sec = await getSecuritySettings();
    if (sec.enforce_strict_csrf) {
      if (!verifySameOrigin(req)) {
        return {
          ok: false,
          response: NextResponse.json(
            { error: "Cross-origin request blocked" },
            { status: 403 }
          ),
        };
      }
      const headerCsrf = req.headers.get("x-csrf-token") || "";
      if (
        !headerCsrf ||
        !timingSafeEqualStr(headerCsrf, context.session.csrfToken)
      ) {
        return {
          ok: false,
          response: NextResponse.json(
            { error: "Invalid CSRF token" },
            { status: 403 }
          ),
        };
      }
    }
  }

  return { ok: true, context };
}

export async function revokeSessionById(
  sessionId: string,
  reason: string
): Promise<void> {
  await query(
    `UPDATE admin_sessions
     SET revoked_at = NOW(), revoke_reason = $2
     WHERE id = $1 AND revoked_at IS NULL`,
    [sessionId, reason]
  );
}

export async function revokeOtherAdminSessions(
  adminId: string,
  keepSessionId: string,
  reason: string
): Promise<number> {
  const res = await query(
    `UPDATE admin_sessions
     SET revoked_at = NOW(), revoke_reason = $3
     WHERE admin_id = $1 AND id <> $2 AND revoked_at IS NULL`,
    [adminId, keepSessionId, reason]
  );
  return res.rowCount;
}

export function setSessionCookie(
  res: NextResponse,
  rawToken: string,
  expiresAt: Date
): void {
  res.cookies.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: isProductionCookie(),
    sameSite: "strict",
    path: "/",
    expires: expiresAt,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: isProductionCookie(),
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
}
