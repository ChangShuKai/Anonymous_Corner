import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit";
import {
  requireAdminApi,
  revokeOtherAdminSessions,
  revokeSessionById,
} from "@/lib/auth";
import { query } from "@/lib/db";
import { getClientIp, getUserAgent } from "@/lib/request";
import { securitySettingsSchema } from "@/lib/validation";

export async function GET(req: Request) {
  const auth = await requireAdminApi(req, { requireCsrf: false });
  if (!auth.ok) return auth.response;

  const [settingsRes, sessionsRes] = await Promise.all([
    query(`SELECT * FROM security_settings WHERE id = 'default' LIMIT 1`),
    query<{
      id: string;
      ip_address: string;
      user_agent: string;
      expires_at: string;
      last_active_at: string;
      created_at: string;
    }>(
      `SELECT id, ip_address, user_agent, expires_at, last_active_at, created_at
       FROM admin_sessions
       WHERE admin_id = $1 AND revoked_at IS NULL AND expires_at > NOW()
       ORDER BY last_active_at DESC`,
      [auth.context.admin.id]
    ),
  ]);

  const activeSessions = sessionsRes.rows.map((s) => ({
    ...s,
    isCurrent: s.id === auth.context.session.id,
  }));

  return NextResponse.json({
    settings: settingsRes.rows[0] ?? null,
    activeSessions,
    initialPasswordEnvStillSet: Boolean(process.env.ADMIN_INITIAL_PASSWORD),
  });
}

export async function PUT(req: Request) {
  const auth = await requireAdminApi(req);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "無效的請求格式" }, { status: 400 });
  }

  const parsed = securitySettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "安全設定格式錯誤" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const updated = await query(
    `UPDATE security_settings
     SET session_ttl_minutes = $1,
         session_idle_minutes = $2,
         max_login_attempts = $3,
         lockout_minutes = $4,
         submission_rate_limit_per_10m = $5,
         enforce_strict_csrf = $6,
         updated_at = NOW()
     WHERE id = 'default'
     RETURNING *`,
    [
      d.session_ttl_minutes,
      d.session_idle_minutes,
      d.max_login_attempts,
      d.lockout_minutes,
      d.submission_rate_limit_per_10m,
      d.enforce_strict_csrf,
    ]
  );

  await recordAuditLog({
    actorEmail: auth.context.admin.email,
    actorId: auth.context.admin.id,
    action: "SECURITY_SETTINGS_UPDATED",
    targetType: "security_settings",
    targetId: "default",
    ipAddress: getClientIp(req),
    userAgent: getUserAgent(req),
    metadata: {
      sessionIdleMinutes: d.session_idle_minutes,
      maxLoginAttempts: d.max_login_attempts,
    },
  });

  return NextResponse.json({ settings: updated.rows[0] });
}

export async function DELETE(req: Request) {
  const auth = await requireAdminApi(req);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  if (searchParams.get("revokeAllOthers") === "1") {
    const count = await revokeOtherAdminSessions(
      auth.context.admin.id,
      auth.context.session.id,
      "revoked_all_others_by_admin"
    );
    await recordAuditLog({
      actorEmail: auth.context.admin.email,
      actorId: auth.context.admin.id,
      action: "ALL_OTHER_SESSIONS_REVOKED",
      ipAddress: getClientIp(req),
      userAgent: getUserAgent(req),
      metadata: { revokedCount: count },
    });
    return NextResponse.json({ ok: true, revokedCount: count });
  }

  const sessionId = (searchParams.get("sessionId") || "").trim();
  if (!sessionId) {
    return NextResponse.json({ error: "缺少 sessionId" }, { status: 400 });
  }
  if (sessionId === auth.context.session.id) {
    return NextResponse.json(
      { error: "無法在此處撤銷目前使用中的 Session，請使用登出功能" },
      { status: 400 }
    );
  }

  await revokeSessionById(sessionId, "revoked_by_admin");

  await recordAuditLog({
    actorEmail: auth.context.admin.email,
    actorId: auth.context.admin.id,
    action: "SESSION_REVOKED",
    targetType: "admin_session",
    targetId: sessionId,
    ipAddress: getClientIp(req),
    userAgent: getUserAgent(req),
  });

  return NextResponse.json({ ok: true });
}
