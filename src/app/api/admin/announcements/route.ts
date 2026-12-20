import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { query } from "@/lib/db";
import { getClientIp, getUserAgent } from "@/lib/request";
import { announcementSchema } from "@/lib/validation";

export async function GET(req: Request) {
  const auth = await requireAdminApi(req, { requireCsrf: false });
  if (!auth.ok) return auth.response;

  const res = await query(
    `SELECT * FROM announcements ORDER BY is_pinned DESC, created_at DESC LIMIT 100`
  );
  return NextResponse.json({ items: res.rows });
}

export async function POST(req: Request) {
  const auth = await requireAdminApi(req);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "無效的請求格式" }, { status: 400 });
  }

  const parsed = announcementSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "公告內容驗證失敗" },
      { status: 400 }
    );
  }

  const id = crypto.randomUUID();
  const d = parsed.data;
  const inserted = await query(
    `INSERT INTO announcements (
      id, title, content, level, is_pinned, is_published, created_by
    ) VALUES ($1, $2, $3, $4, $5, $6, $7)
    RETURNING *`,
    [
      id,
      d.title,
      d.content,
      d.level,
      d.is_pinned,
      d.is_published,
      auth.context.admin.email,
    ]
  );

  await recordAuditLog({
    actorEmail: auth.context.admin.email,
    actorId: auth.context.admin.id,
    action: "ANNOUNCEMENT_CREATED",
    targetType: "announcement",
    targetId: id,
    ipAddress: getClientIp(req),
    userAgent: getUserAgent(req),
    metadata: { title: d.title, level: d.level },
  });

  return NextResponse.json({ item: inserted.rows[0] }, { status: 201 });
}
