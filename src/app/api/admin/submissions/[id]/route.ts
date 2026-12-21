import { NextResponse } from "next/server";
import { recordAuditLog } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { query } from "@/lib/db";
import { getClientIp, getUserAgent } from "@/lib/request";
import { adminSubmissionUpdateSchema } from "@/lib/validation";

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

  const parsed = adminSubmissionUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "欄位驗證失敗" },
      { status: 400 }
    );
  }

  const existing = await query<{
    id: string;
    tracking_code: string;
    status: string;
    nickname: string;
    category: string;
    content: string;
    admin_reply: string | null;
    moderation_note: string | null;
    block_reason: string | null;
    image_url: string | null;
    card_number: number | null;
    published_at: string | null;
  }>(`SELECT * FROM submissions WHERE id = $1 LIMIT 1`, [id]);

  const current = existing.rows[0];
  if (!current) {
    return NextResponse.json({ error: "找不到該筆投稿" }, { status: 404 });
  }

  const data = parsed.data;
  let nextStatus = data.status ?? current.status;
  let nextPublishedAt = current.published_at ? new Date(current.published_at) : null;
  let auditAction = "SUBMISSION_EDITED";

  if (data.action === "approve" || data.action === "queue") {
    nextStatus = "queued";
    auditAction = "SUBMISSION_APPROVED";
  } else if (data.action === "publish") {
    nextStatus = "published";
    nextPublishedAt = nextPublishedAt ?? new Date();
    auditAction = "SUBMISSION_PUBLISHED";
  } else if (data.action === "reject") {
    nextStatus = "failed";
    auditAction = "SUBMISSION_REJECTED";
  } else if (data.action === "block") {
    nextStatus = "blocked";
    auditAction = "SUBMISSION_BLOCKED";
  } else if (data.action === "mark_duplicate") {
    nextStatus = "duplicate";
    auditAction = "SUBMISSION_MARKED_DUPLICATE";
  } else if (nextStatus === "published" && !nextPublishedAt) {
    nextPublishedAt = new Date();
  }

  const updated = await query(
    `UPDATE submissions
     SET nickname = $2,
         category = $3,
         content = $4,
         admin_reply = $5,
         moderation_note = $6,
         block_reason = $7,
         image_url = $8,
         card_number = $9,
         status = $10,
         published_at = $11,
         reviewed_by = $12,
         reviewed_at = NOW(),
         updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [
      id,
      data.nickname ?? current.nickname,
      data.category ?? current.category,
      data.content ?? current.content,
      data.adminReply !== undefined ? data.adminReply : current.admin_reply,
      data.moderationNote !== undefined
        ? data.moderationNote
        : current.moderation_note,
      data.blockReason !== undefined ? data.blockReason : current.block_reason,
      data.imageUrl !== undefined ? data.imageUrl : current.image_url,
      data.cardNumber !== undefined ? data.cardNumber : current.card_number,
      nextStatus,
      nextPublishedAt,
      auth.context.admin.email,
    ]
  );

  await recordAuditLog({
    actorEmail: auth.context.admin.email,
    actorId: auth.context.admin.id,
    action: auditAction,
    targetType: "submission",
    targetId: id,
    ipAddress: getClientIp(req),
    userAgent: getUserAgent(req),
    metadata: {
      trackingCode: current.tracking_code,
      previousStatus: current.status,
      nextStatus,
    },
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
  const deleted = await query<{ id: string; tracking_code: string }>(
    `DELETE FROM submissions WHERE id = $1 RETURNING id, tracking_code`,
    [id]
  );

  if (deleted.rows.length === 0) {
    return NextResponse.json({ error: "找不到該筆投稿" }, { status: 404 });
  }

  await recordAuditLog({
    actorEmail: auth.context.admin.email,
    actorId: auth.context.admin.id,
    action: "SUBMISSION_DELETED",
    targetType: "submission",
    targetId: id,
    ipAddress: getClientIp(req),
    userAgent: getUserAgent(req),
    metadata: { trackingCode: deleted.rows[0].tracking_code },
  });

  return NextResponse.json({ ok: true });
}
