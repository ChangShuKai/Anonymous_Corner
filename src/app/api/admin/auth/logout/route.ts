import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit";
import {
  clearSessionCookie,
  requireAdminApi,
  revokeSessionById,
} from "@/lib/auth";
import { getClientIp, getUserAgent } from "@/lib/request";

export async function POST(req: Request) {
  const auth = await requireAdminApi(req);
  if (!auth.ok) {
    return auth.response;
  }

  const { admin, session } = auth.context;
  await revokeSessionById(session.id, "user_logout");

  await recordAuditLog({
    actorEmail: admin.email,
    actorId: admin.id,
    action: "LOGOUT",
    targetType: "admin_session",
    targetId: session.id,
    ipAddress: getClientIp(req),
    userAgent: getUserAgent(req),
  });

  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
