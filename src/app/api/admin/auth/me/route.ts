import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";

export async function GET(req: Request) {
  const auth = await requireAdminApi(req, { requireCsrf: false });
  if (!auth.ok) {
    return auth.response;
  }

  return NextResponse.json({
    admin: auth.context.admin,
    csrfToken: auth.context.session.csrfToken,
    session: {
      id: auth.context.session.id,
      expiresAt: auth.context.session.expiresAt,
      lastActiveAt: auth.context.session.lastActiveAt,
    },
  });
}
