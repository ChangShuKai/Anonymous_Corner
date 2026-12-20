import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit";
import {
  createAdminSession,
  getSecuritySettings,
  setSessionCookie,
  verifyAdminCredentials,
} from "@/lib/auth";
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  recordFailedLoginAttempt,
} from "@/lib/rate-limit";
import { getClientIp, getUserAgent, verifySameOrigin } from "@/lib/request";
import { loginSchema } from "@/lib/validation";

export async function POST(req: Request) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json(
      { error: "Cross-origin login blocked" },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "帳號或密碼錯誤" }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "帳號或密碼錯誤" }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const password = parsed.data.password;
  const ip = getClientIp(req);
  const ua = getUserAgent(req);

  const sec = await getSecuritySettings();
  const rateKeys = [`ip:${ip}`, `ip_acct:${ip}:${email}`, `acct:${email}`];

  const rateCheck = await checkLoginRateLimit(rateKeys);
  if (!rateCheck.allowed) {
    await recordAuditLog({
      actorEmail: email,
      action: "LOGIN_LOCKED",
      ipAddress: ip,
      userAgent: ua,
      metadata: {
        retryAfterSeconds: rateCheck.retryAfterSeconds,
        failedCount: rateCheck.failedCount,
      },
    });
    const res = NextResponse.json(
      { error: "登入失敗次數過多，請稍後再試" },
      { status: 429 }
    );
    res.headers.set("Retry-After", String(rateCheck.retryAfterSeconds));
    return res;
  }

  const admin = await verifyAdminCredentials(email, password);
  if (!admin) {
    const attemptResult = await recordFailedLoginAttempt(
      rateKeys,
      sec.max_login_attempts,
      sec.lockout_minutes
    );
    await recordAuditLog({
      actorEmail: email,
      action: attemptResult.locked ? "LOGIN_LOCKED" : "LOGIN_FAILED",
      ipAddress: ip,
      userAgent: ua,
      metadata: {
        locked: attemptResult.locked,
      },
    });

    if (attemptResult.locked) {
      const res = NextResponse.json(
        { error: "登入失敗次數過多，已暫時鎖定，請稍後再試" },
        { status: 429 }
      );
      res.headers.set("Retry-After", String(attemptResult.retryAfterSeconds));
      return res;
    }

    return NextResponse.json({ error: "帳號或密碼錯誤" }, { status: 401 });
  }

  await clearLoginRateLimit(rateKeys);
  const session = await createAdminSession(admin.id, ip, ua);

  await recordAuditLog({
    actorEmail: admin.email,
    actorId: admin.id,
    action: "LOGIN_SUCCESS",
    targetType: "admin_session",
    targetId: session.sessionId,
    ipAddress: ip,
    userAgent: ua,
  });

  const res = NextResponse.json({
    ok: true,
    csrfToken: session.csrfToken,
    admin: {
      email: admin.email,
      displayName: admin.display_name,
      mustChangePassword: admin.must_change_password,
    },
  });
  setSessionCookie(res, session.rawToken, session.expiresAt);
  return res;
}
