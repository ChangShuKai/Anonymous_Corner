import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { query } from "@/lib/db";
import { getClientIp, getUserAgent } from "@/lib/request";
import { announcementSchema } from "@/lib/validation";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "無效的請求格式" }, { status: 400 });
  }

  const parsed = announcementSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "公告更新欄位錯誤" },
      { status: 400 }
    );
  }

  const existing = await query<{
    id: string;
    title: string;
    content: string;
    level: string;
    is_pinned: boolean;
    is_published: boolean;
  }>(`SELECT * FROM announcements WHERE id = $1 LIMIT 1`, [id]);

  const cur = existing.rows[0];
  if (!cur) {
    return NextResponse.json({ error: "找不到該公告" }, { status: 404 });
  }

  const d = parsed.data;
  const updated = await query(
    `UPDATE announcements
     SET title = $2, content = $3, level = $4, is_pinned = $5,
         is_published = $6, updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [
      id,
      d.title ?? cur.title,
      d.content ?? cur.content,
      d.level ?? cur.level,
      d.is_pinned ?? cur.is_pinned,
      d.is_published ?? cur.is_published,
    ]
  );

  await recordAuditLog({
    actorEmail: auth.context.admin.email,
    actorId: auth.context.admin.id,
    action: "ANNOUNCEMENT_UPDATED",
    targetType: "announcement",
    targetId: id,
    ipAddress: getClientIp(req),
    userAgent: getUserAgent(req),
  });

  return NextResponse.json({ item: updated.rows[0] });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const del = await query(
    `DELETE FROM announcements WHERE id = $1 RETURNING id`,
    [id]
  );
  if (del.rows.length === 0) {
    return NextResponse.json({ error: "找不到該公告" }, { status: 404 });
  }

  await recordAuditLog({
    actorEmail: auth.context.admin.email,
    actorId: auth.context.admin.id,
    action: "ANNOUNCEMENT_DELETED",
    targetType: "announcement",
    targetId: id,
    ipAddress: getClientIp(req),
    userAgent: getUserAgent(req),
  });

  return NextResponse.json({ ok: true });
}
