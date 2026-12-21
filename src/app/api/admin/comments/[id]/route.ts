import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { query } from "@/lib/db";
import { getClientIp, getUserAgent } from "@/lib/request";
import { adminCommentPatchSchema } from "@/lib/validation";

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

  const parsed = adminCommentPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "無效的留言狀態" }, { status: 400 });
  }

  const updated = await query(
    `UPDATE post_comments SET status = $2 WHERE id = $1 RETURNING *`,
    [id, parsed.data.status]
  );

  if (updated.rows.length === 0) {
    return NextResponse.json({ error: "找不到該筆留言" }, { status: 404 });
  }

  await recordAuditLog({
    actorEmail: auth.context.admin.email,
    actorId: auth.context.admin.id,
    action: "COMMENT_STATUS_UPDATED",
    targetType: "post_comment",
    targetId: id,
    ipAddress: getClientIp(req),
    userAgent: getUserAgent(req),
    metadata: { status: parsed.data.status },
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
    `DELETE FROM post_comments WHERE id = $1 RETURNING id`,
    [id]
  );
  if (del.rows.length === 0) {
    return NextResponse.json({ error: "找不到該筆留言" }, { status: 404 });
  }

  await recordAuditLog({
    actorEmail: auth.context.admin.email,
    actorId: auth.context.admin.id,
    action: "COMMENT_DELETED",
    targetType: "post_comment",
    targetId: id,
    ipAddress: getClientIp(req),
    userAgent: getUserAgent(req),
  });

  return NextResponse.json({ ok: true });
}
