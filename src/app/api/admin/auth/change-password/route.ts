import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit";
import {
  createAdminSession,
  requireAdminApi,
  revokeOtherAdminSessions,
  revokeSessionById,
  setSessionCookie,
} from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/crypto";
import { query } from "@/lib/db";
import { getClientIp, getUserAgent } from "@/lib/request";
import { changePasswordSchema } from "@/lib/validation";

export async function POST(req: Request) {
  const auth = await requireAdminApi(req);
  if (!auth.ok) {
    return auth.response;
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "無效的請求格式" }, { status: 400 });
  }

  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "新密碼不符合安全強度要求" },
      { status: 400 }
    );
  }

  const { admin, session } = auth.context;
  const ip = getClientIp(req);
  const ua = getUserAgent(req);

  const userRes = await query<{ password_hash: string }>(
    `SELECT password_hash FROM admin_users WHERE id = $1 LIMIT 1`,
    [admin.id]
  );
  const currentHash = userRes.rows[0]?.password_hash;
  if (!currentHash || !(await verifyPassword(currentHash, parsed.data.oldPassword))) {
    await recordAuditLog({
      actorEmail: admin.email,
      actorId: admin.id,
      action: "PASSWORD_CHANGE_FAILED",
      ipAddress: ip,
      userAgent: ua,
      metadata: { reason: "old_password_mismatch" },
    });
    return NextResponse.json({ error: "舊密碼驗證失敗" }, { status: 400 });
  }

  if (parsed.data.oldPassword === parsed.data.newPassword) {
    return NextResponse.json(
      { error: "新密碼不可與舊密碼相同" },
      { status: 400 }
    );
  }

  const newHash = await hashPassword(parsed.data.newPassword);
  await query(
    `UPDATE admin_users
     SET password_hash = $2,
         must_change_password = FALSE,
         password_changed_at = NOW(),
         updated_at = NOW()
     WHERE id = $1`,
    [admin.id, newHash]
  );

  // Revoke all other sessions AND rotate the current session token for defense-in-depth
  const revokedOtherCount = await revokeOtherAdminSessions(
    admin.id,
    session.id,
    "password_changed"
  );
  await revokeSessionById(session.id, "password_changed_rotated");
  const rotatedSession = await createAdminSession(admin.id, ip, ua);

  await recordAuditLog({
    actorEmail: admin.email,
    actorId: admin.id,
    action: "PASSWORD_CHANGED",
    targetType: "admin_user",
    targetId: admin.id,
    ipAddress: ip,
    userAgent: ua,
    metadata: {
      revokedOtherSessions: revokedOtherCount,
      rotatedCurrentSession: true,
    },
  });

  const res = NextResponse.json({
    ok: true,
    csrfToken: rotatedSession.csrfToken,
    revokedOtherSessions: revokedOtherCount,
    message: "密碼已更新，其他所有舊登入階段已強制撤銷。",
  });
  setSessionCookie(res, rotatedSession.rawToken, rotatedSession.expiresAt);
  return res;
}
